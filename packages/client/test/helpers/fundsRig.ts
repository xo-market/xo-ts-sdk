import { HttpResponse, http } from 'msw';
import type { SetupServer } from 'msw/node';
import type { Address, Hex } from 'viem';
import type { TxResult } from '../../src/account/chain';
import { FundsClient, type SentUsdc } from '../../src/bridge/funds';
import { Transport } from '../../src/core/transport';
import {
  depositTokensFixture,
  destinationTokensFixture,
} from './bridgeFixtures';
import { testEnv } from './testEnv';

export const TRADER = '0x2222222222222222222222222222222222222222' as Address;
/** The session's backend bearer in the tests. */
const SESSION = 'xo_sk_data_test_session';
export const INTENT = '0x5555555555555555555555555555555555555555';
export const SENT_TX = `0x${'cd'.repeat(32)}` as Hex;
/** The block time of SENT_TX, in seconds: 2026-12-16T00:00:00Z. */
export const SENT_AT = Date.parse('2026-12-16T00:00:00Z') / 1000;
/** The XO block SENT_TX was mined in. */
export const SENT_BLOCK = 100n;
const USDC_E_XO = '0x80c12230ce677e6f304027a14780edd2a829ab0c';

export type BridgeCall = {
  method: string;
  /** The `authorization` header the request carried, if any. */
  authorization: string | null;
  path: string;
  body: unknown;
  query: URLSearchParams;
};

/** XO's USDC.e as a withdrawal source, with its minimum. */
export function sourceTokensFixture(minimum = 1): Record<string, unknown> {
  const raw = depositTokensFixture() as {
    data: Array<{ chains: Array<Record<string, unknown>> }>;
  };
  const usdcE = raw.data[1];
  if (usdcE === undefined) throw new Error('fixture');
  return {
    data: [
      {
        ...usdcE,
        chains: usdcE.chains.map((c) => ({
          ...c,
          chain_id: String(testEnv.chainId),
          minimum_deposit_amount_usd: minimum,
        })),
      },
    ],
  };
}

/**
 * The backend's `/api/bridge` routes answering from memory, a trading wallet with `balance`
 * micro-USDC, and a send that records what it was asked to send. A bridge request without the
 * session's bearer is refused 401, so a test sees any route the SDK calls unauthenticated.
 */
export function fundsRig(
  server: SetupServer,
  o: {
    balance?: bigint;
    withdrawWallets?: Array<Record<string, unknown>>;
    /** The recipient check the backend runs on `POST withdraw-address`. Default: valid. */
    verify?: { valid: boolean };
    send?: (to: Address, amount: string) => Promise<TxResult>;
    minimum?: number;
    /**
     * What `SENT_TX` moved on XO; `null`: not mined yet. Default: 3 USDC to INTENT at SENT_AT,
     * in block SENT_BLOCK.
     */
    sent?: SentUsdc | 'reverted' | null;
    /** The trading wallet the backend's deposit addresses deliver to. Default TRADER. */
    trader?: string;
    /** The transport's retries of a failed read. Default 0. */
    maxRetries?: number;
  } = {},
) {
  const calls: BridgeCall[] = [];
  const sends: Array<{ to: Address; amount: string }> = [];
  const state = {
    executions: [] as Array<Record<string, unknown>>,
    withdrawExecutions: [] as Array<Record<string, unknown>>,
    withdrawals: [] as Array<Record<string, unknown>>,
    /** The bridge has no record of the account: the backend answers null lists. */
    unknownUser: false,
    /** The XO block of a bridge sweep, by tx hash (lower case). Default 105. */
    blocks: {} as Record<string, bigint>,
    /** Every sweep whose block was read on chain, in order. */
    blockReads: [] as string[],
    /** USDC transfers into INTENT on XO; SENT_TX's own is there by default. */
    sendsTo: [
      {
        blockNumber: SENT_BLOCK,
        logIndex: 0,
        amount: 3_000_000n,
        transactionHash: SENT_TX as Hex | undefined,
      },
    ] as Array<{
      blockNumber: bigint;
      logIndex: number;
      amount: bigint;
      transactionHash?: Hex;
    }>,
  };
  const record = async (request: Request) => {
    const url = new URL(request.url);
    const body = request.method === 'GET' ? undefined : await request.json();
    calls.push({
      method: request.method,
      authorization: request.headers.get('authorization'),
      path: url.pathname,
      body,
      query: url.searchParams,
    });
    return { url, body: body as Record<string, unknown> | undefined };
  };
  // Any bearer passes here: which one a client sends is the client tests' concern.
  const signedIn = (request: Request) =>
    request.headers.get('authorization')?.startsWith('Bearer ') === true;
  const unauthorized = () =>
    HttpResponse.json(
      { statusCode: 401, message: 'Unauthorized' },
      { status: 401 },
    );
  const base = `${testEnv.backendUrl}/api/bridge`;
  const xoUsdc = USDC_E_XO;
  const wallet = (
    chainType: string,
    address: string,
    id: string,
    dest: {
      chainType: string;
      chainId: string;
      token: string;
      recipient: string;
      action: string;
    },
  ) => ({
    id,
    chain_type: chainType,
    address_type: 'default',
    address,
    destination_chain_type: dest.chainType,
    destination_chain_id: dest.chainId,
    // Live, the bridge lower-cases EVM addresses only; base58 keeps its case.
    destination_token_address:
      dest.chainType === 'ethereum' ? dest.token.toLowerCase() : dest.token,
    recipient_address:
      dest.chainType === 'ethereum'
        ? dest.recipient.toLowerCase()
        : dest.recipient,
    is_primary: chainType === 'ethereum',
    is_transit_wallet: false,
    action_type: dest.action,
  });
  server.use(
    http.get(`${base}/deposit-assets`, async ({ request }) => {
      await record(request);
      return HttpResponse.json(depositTokensFixture());
    }),
    http.get(`${base}/withdraw-assets`, async ({ request }) => {
      await record(request);
      return HttpResponse.json({
        sources: sourceTokensFixture(o.minimum),
        destinations: destinationTokensFixture(),
      });
    }),
    http.get(`${base}/deposit-addresses`, async ({ request }) => {
      await record(request);
      if (!signedIn(request)) return unauthorized();
      const dest = {
        chainType: 'ethereum',
        chainId: String(testEnv.chainId),
        token: xoUsdc,
        recipient: o.trader ?? TRADER,
        action: 'deposit',
      };
      return HttpResponse.json({
        user_id: 'user_1',
        data: [
          wallet(
            'ethereum',
            '0xd9d195c4fc1ef4352d3d51476d34f4d20b255217',
            'wallet_e',
            dest,
          ),
          wallet(
            'solana',
            'BrFfNDPcwqLTGoECokFRbK8TRL2Au3Gn3m52Nf7vQgjD',
            'wallet_s',
            dest,
          ),
          wallet(
            'bitcoin',
            'bc1qexampleexampleexampleexampleexample0',
            'wallet_b',
            dest,
          ),
        ],
      });
    }),
    http.post(`${base}/withdraw-address`, async ({ request }) => {
      const { body } = await record(request);
      if (!signedIn(request)) return unauthorized();
      if (o.verify !== undefined && !o.verify.valid) {
        return HttpResponse.json(
          {
            statusCode: 400,
            error: 'recipient_invalid',
            message: 'The bridge cannot deliver that token to that recipient',
          },
          { status: 400 },
        );
      }
      return HttpResponse.json({
        user_id: 'user_1',
        data: o.withdrawWallets ?? [
          wallet('ethereum', INTENT, 'wallet_w', {
            chainType: String(body?.chainType),
            chainId: String(body?.chainId),
            token: String(body?.tokenAddress),
            recipient: String(body?.recipient),
            action: 'withdraw',
          }),
        ],
      });
    }),
    http.get(`${base}/transfers`, async ({ request }) => {
      const { url } = await record(request);
      if (!signedIn(request)) return unauthorized();
      const withdraw = url.searchParams.get('action') === 'withdraw';
      const rows = withdraw ? state.withdrawExecutions : state.executions;
      return HttpResponse.json({
        executions: state.unknownUser
          ? null
          : { data: rows, total_count: rows.length, has_more: false },
        withdrawals:
          withdraw && !state.unknownUser
            ? { data: state.withdrawals, user_id: 'user_1' }
            : null,
      });
    }),
  );
  const transport = new Transport({
    env: testEnv,
    version: '9.9.9',
    maxRetries: o.maxRetries ?? 0,
  });
  transport.setAuth({
    headers: async () => ({ authorization: `Bearer ${SESSION}` }),
    onUnauthorized: async () => false,
  });
  const funds = new FundsClient({
    env: testEnv,
    transport,
    strict: true,
    trader: async () => TRADER,
    usdcBalance: async () => o.balance ?? 100_000_000n,
    sendUsdc:
      o.send ??
      (async (to, amount) => {
        sends.push({ to, amount });
        return { txHash: SENT_TX, status: 'success', blockNumber: 1n };
      }),
    readSend: async (txHash) => {
      if (txHash.toLowerCase() !== SENT_TX || o.sent === null) {
        return undefined;
      }
      return (
        o.sent ?? {
          to: INTENT as Address,
          amount: 3_000_000n,
          timestamp: SENT_AT,
          blockNumber: SENT_BLOCK,
          logIndex: 0,
        }
      );
    },
    blockOf: async (txHash) => {
      state.blockReads.push(txHash.toLowerCase());
      return state.blocks[txHash.toLowerCase()] ?? 105n;
    },
    sendsTo: async (to, fromBlock, toBlock) =>
      state.sendsTo.filter(
        (s) =>
          to.toLowerCase() === INTENT &&
          s.blockNumber >= fromBlock &&
          s.blockNumber <= toBlock,
      ),
    pollMs: 5,
  });
  return { funds, calls, sends, state, usdcE: USDC_E_XO };
}
