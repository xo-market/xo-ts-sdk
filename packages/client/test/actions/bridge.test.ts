import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { type Address, decodeFunctionData, getAddress } from 'viem';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';
import { ERC20_ABI } from '../../src/account/abis';
import { resetNonceTracking } from '../../src/account/internal';
import { resetProcessState, setClientSeams } from '../../src/clients/internal';
import type { SecureClient } from '../../src/clients/secure';
import type { XoError } from '../../src/core/errors';
import { fundsRig, INTENT } from '../helpers/fundsRig';
import { currentUserFixture } from '../helpers/mockAccountData';
import {
  OWNER,
  type RailChainStub,
  railChain,
  TX_HASH,
} from '../helpers/railChain';
import {
  type ChainState,
  chainReads,
  defaultChainState,
  onlyCall,
  signedInClient,
} from '../helpers/secureRig';
import { testEnvWithBridge } from '../helpers/testEnv';

// The deposit and withdrawal members of a signed-in client, end to end: the client's own
// trading wallet, Privy id, balance and sponsor-sent USDC transfer, against a Unifold fake.

const env = testEnvWithBridge;
const USDC = env.contracts.usdc;
const BASE_USDC = 'evm:8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const RECIPIENT: Address = getAddress(
  '0x00000000000000000000000000000000000000b0',
);
const PRIVY_ID = 'did:privy:cl0wner';
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const clients: SecureClient[] = [];
let chain: RailChainStub;
let state: ChainState;

beforeEach(() => {
  chain = railChain();
  state = defaultChainState(env);
  chainReads(chain, env, state);
  setClientSeams({ chain: chain.reader });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  await Promise.allSettled(clients.splice(0).map((c) => c.close()));
  server.resetHandlers();
  vi.restoreAllMocks();
  setClientSeams({});
  resetProcessState();
  resetNonceTracking();
});

async function rig(o: { privyId?: string | null } = {}) {
  const r = await signedInClient(server, { env });
  clients.push(r.client);
  const meReads: string[] = [];
  server.use(
    http.get(`${env.backendUrl}/api/users/me`, ({ request }) => {
      meReads.push(request.url);
      return HttpResponse.json({
        ...currentUserFixture(),
        walletPublicKey: OWNER,
        ...(o.privyId === undefined ? {} : { privyId: o.privyId }),
      });
    }),
  );
  const unifold = fundsRig(server);
  return { ...r, unifold, meReads };
}

async function caught(run: () => unknown): Promise<XoError> {
  try {
    await run();
  } catch (error) {
    return error as XoError;
  }
  throw new Error('expected the call to throw');
}

const userIdsSent = (calls: Array<{ body: unknown }>): unknown[] =>
  calls
    .map((c) => c.body as { external_user_id?: unknown } | undefined)
    .filter((b) => b?.external_user_id !== undefined)
    .map((b) => b?.external_user_id);

describe('the Unifold user', () => {
  test("is the account's Privy id, read once per client", async () => {
    const { client, unifold, meReads } = await rig({ privyId: PRIVY_ID });
    await client.fetchDepositAddresses();
    await client.listBridgeTransfers().firstPage();
    const ids = userIdsSent(unifold.calls);
    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids)).toEqual(new Set([PRIVY_ID]));
    expect(meReads).toHaveLength(1);
  });

  test('is the trading wallet when the account has no Privy id', async () => {
    const { client, unifold } = await rig({ privyId: null });
    await client.fetchDepositAddresses();
    expect(new Set(userIdsSent(unifold.calls))).toEqual(new Set([OWNER]));
  });
});

describe('deposits', () => {
  test('lists the deposit assets, without XO itself', async () => {
    const { client } = await rig({ privyId: PRIVY_ID });
    const page = await client.listDepositAssets().firstPage();
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.hasMore).toBe(false);
    expect(page.items.some((a) => a.chainId === String(env.chainId))).toBe(
      false,
    );
  });

  test("gives the trading wallet's deposit addresses, one per chain family", async () => {
    const { client } = await rig({ privyId: PRIVY_ID });
    const addresses = await client.fetchDepositAddresses();
    expect(addresses.map((a) => a.chainFamily).sort()).toEqual([
      'bitcoin',
      'evm',
      'solana',
    ]);
  });
});

describe('withdraw', () => {
  test("sends the amount of XO's USDC once, from the trading wallet to the bridge's address", async () => {
    const { client, sponsor } = await rig({ privyId: PRIVY_ID });
    const { transfer, transaction } = await client.withdraw({
      asset: BASE_USDC,
      amount: '25',
      recipient: RECIPIENT,
    });
    expect(sponsor.bodies).toHaveLength(1);
    const call = onlyCall(sponsor.bodies[0]);
    expect(call.to?.toLowerCase()).toBe(USDC.toLowerCase());
    expect(decodeFunctionData({ abi: ERC20_ABI, data: call.data })).toEqual({
      functionName: 'transfer',
      args: [getAddress(INTENT), 25_000_000n],
    });
    expect(transaction.transactionHash).toBe(TX_HASH);
    expect(transfer).toMatchObject({
      transferId: TX_HASH,
      direction: 'withdraw',
      status: 'PENDING',
    });
  });

  test("refuses more than the trading wallet's USDC, and sends nothing", async () => {
    const { client, sponsor } = await rig({ privyId: PRIVY_ID });
    const error = await caught(() =>
      client.withdraw({
        asset: BASE_USDC,
        amount: '1000.01',
        recipient: RECIPIENT,
      }),
    );
    expect(error.code).toBe('insufficient_balance');
    expect(error.mayHaveLanded).toBe(false);
    expect(sponsor.bodies).toHaveLength(0);
  });

  test("an account with two-factor withdrawals gets mfa_not_supported from the sponsor's refusal", async () => {
    const { client, sponsor } = await rig({ privyId: PRIVY_ID });
    sponsor.reply = () =>
      HttpResponse.json(
        { error: { code: 'mfa_required', message: 'mfa code required' } },
        { status: 403 },
      );
    const error = await caught(() =>
      client.withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT }),
    );
    expect(error.code).toBe('mfa_not_supported');
    expect(error.mayHaveLanded).toBe(false);
  });

  test('a closed client withdraws nothing', async () => {
    const { client, sponsor, unifold } = await rig({ privyId: PRIVY_ID });
    await client.close();
    const error = await caught(() =>
      client.withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT }),
    );
    expect(error.code).toBe('client_closed');
    expect(sponsor.bodies).toHaveLength(0);
    expect(unifold.calls).toHaveLength(0);
  });
});

describe('listBridgeHistory', () => {
  test("pages through XO's records of the account's finished transfers", async () => {
    const { client } = await rig({ privyId: PRIVY_ID });
    const items = [];
    for await (const page of client.listBridgeHistory()) {
      items.push(...page.items);
    }
    expect(items).toHaveLength(3);
    expect(items.map((i) => i.direction)).toEqual([
      'deposit',
      'withdraw',
      'deposit',
    ]);
    expect(items[0]).toMatchObject({ status: 'SUCCESS', amountUsd: '10.00' });
  });

  test('refuses an unknown filter before any request', async () => {
    const { client } = await rig({ privyId: PRIVY_ID });
    const error = await caught(() =>
      client.listBridgeHistory({ since: '2026-01-01' } as never),
    );
    expect(error.code).toBe('invalid_input');
  });
});
