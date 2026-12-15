import { HttpResponse, http } from 'msw';
import type { SetupServer } from 'msw/node';
import type { Address, Hex } from 'viem';
import type { TxResult } from '../../src/account/chain';
import { FundsClient, type SentUsdc } from '../../src/bridge/funds';
import { Transport } from '../../src/core/transport';
import { depositTokensFixture, destinationTokensFixture } from './mockUnifold';
import { TEST_UNIFOLD_URL, testEnvWithBridge } from './testEnv';

export const TRADER = '0x2222222222222222222222222222222222222222' as Address;
export const EXTERNAL_ID = 'did:privy:test-user';
export const INTENT = '0x5555555555555555555555555555555555555555';
export const SENT_TX = `0x${'cd'.repeat(32)}` as Hex;
/** The block time of SENT_TX, in seconds: 2026-12-16T00:00:00Z. */
export const SENT_AT = Date.parse('2026-12-16T00:00:00Z') / 1000;
/** The XO block SENT_TX was mined in. */
export const SENT_BLOCK = 100n;
const USDC_E_XO = '0x80c12230ce677e6f304027a14780edd2a829ab0c';

export type UnifoldCall = {
  method: string;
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
          chain_id: String(testEnvWithBridge.chainId),
          minimum_deposit_amount_usd: minimum,
        })),
      },
    ],
  };
}

/**
 * A Unifold that answers from memory, a trading wallet with `balance` micro-USDC, and a send
 * that records what it was asked to send.
 */
export function fundsRig(
  server: SetupServer,
  o: {
    balance?: bigint;
    withdrawWallets?: Array<Record<string, unknown>>;
    verify?: { valid: boolean; failure_code?: string };
    send?: (to: Address, amount: string) => Promise<TxResult>;
    minimum?: number;
    /**
     * What `SENT_TX` moved on XO; `null`: not mined yet. Default: 3 USDC to INTENT at SENT_AT,
     * in block SENT_BLOCK.
     */
    sent?: SentUsdc | 'reverted' | null;
  } = {},
) {
  const calls: UnifoldCall[] = [];
  const sends: Array<{ to: Address; amount: string }> = [];
  const state = {
    executions: [] as Array<Record<string, unknown>>,
    withdrawExecutions: [] as Array<Record<string, unknown>>,
    withdrawals: [] as Array<Record<string, unknown>>,
    /** The XO block of a bridge sweep, by tx hash (lower case). Default 105. */
    blocks: {} as Record<string, bigint>,
    /** Every sweep whose block was read on chain, in order. */
    blockReads: [] as string[],
    /** USDC transfers into INTENT on XO; SENT_TX's own is there by default. */
    sendsTo: [
      { blockNumber: SENT_BLOCK, logIndex: 0, amount: 3_000_000n },
    ] as Array<{
      blockNumber: bigint;
      logIndex: number;
      amount: bigint;
    }>,
  };
  const record = async (request: Request) => {
    const url = new URL(request.url);
    const body = request.method === 'GET' ? undefined : await request.json();
    calls.push({
      method: request.method,
      path: url.pathname,
      body,
      query: url.searchParams,
    });
    return { url, body: body as Record<string, unknown> | undefined };
  };
  const base = `${TEST_UNIFOLD_URL}/v1/public`;
  server.use(
    http.get(`${base}/tokens/supported_deposit_tokens`, async ({ request }) => {
      const { url } = await record(request);
      return HttpResponse.json(
        url.searchParams.get('action_type') === 'withdraw'
          ? sourceTokensFixture(o.minimum)
          : depositTokensFixture(),
      );
    }),
    http.get(
      `${base}/tokens/supported_destination_tokens`,
      async ({ request }) => {
        await record(request);
        return HttpResponse.json(destinationTokensFixture());
      },
    ),
    http.post(`${base}/addresses/verify`, async ({ request }) => {
      await record(request);
      return HttpResponse.json(o.verify ?? { valid: true });
    }),
    http.post(`${base}/deposit_addresses`, async ({ request }) => {
      const { body } = await record(request);
      const echo = (value: unknown) =>
        body?.destination_chain_type === 'ethereum'
          ? String(value).toLowerCase()
          : String(value);
      const wallet = (chainType: string, address: string, id: string) => ({
        id,
        chain_type: chainType,
        address_type: 'default',
        address,
        destination_chain_type: body?.destination_chain_type,
        destination_chain_id: body?.destination_chain_id,
        // Live Unifold lower-cases EVM addresses only; base58 keeps its case.
        destination_token_address: echo(body?.destination_token_address),
        recipient_address: echo(body?.recipient_address),
        is_primary: chainType === 'ethereum',
        is_transit_wallet: false,
        action_type: body?.action_type ?? 'deposit',
      });
      const data =
        body?.action_type === 'withdraw'
          ? (o.withdrawWallets ?? [wallet('ethereum', INTENT, 'wallet_w')])
          : [
              wallet(
                'ethereum',
                '0xd9d195c4fc1ef4352d3d51476d34f4d20b255217',
                'wallet_e',
              ),
              wallet(
                'solana',
                'BrFfNDPcwqLTGoECokFRbK8TRL2Au3Gn3m52Nf7vQgjD',
                'wallet_s',
              ),
              wallet(
                'bitcoin',
                'bc1qexampleexampleexampleexampleexample0',
                'wallet_b',
              ),
            ];
      return HttpResponse.json({
        user_id: 'user_1',
        external_user_id: body?.external_user_id,
        data,
      });
    }),
    http.post(`${base}/direct_executions/query`, async ({ request }) => {
      const { body } = await record(request);
      const rows =
        body?.action_type === 'withdraw'
          ? state.withdrawExecutions
          : state.executions;
      return HttpResponse.json({
        data: rows,
        total_count: rows.length,
        has_more: false,
      });
    }),
    http.post(`${base}/transfers/withdrawals`, async ({ request }) => {
      await record(request);
      return HttpResponse.json({ data: state.withdrawals, user_id: 'user_1' });
    }),
  );
  const transport = new Transport({
    env: testEnvWithBridge,
    version: '9.9.9',
    maxRetries: 0,
  });
  const funds = new FundsClient({
    env: testEnvWithBridge,
    transport,
    strict: true,
    trader: async () => TRADER,
    externalUserId: async () => EXTERNAL_ID,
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
