import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { FundsClient } from '../../src/bridge/funds';
import type { Transport, TransportRequest } from '../../src/core/transport';
import { fundsRig, INTENT, SENT_TX, TRADER } from '../helpers/fundsRig';
import { executionFixture } from '../helpers/mockUnifold';
import { TEST_UNIFOLD_URL, testEnvWithBridge } from '../helpers/testEnv';

// The checks the whole-branch review asked for: what a client moving real money relies on.

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const BASE = `${TEST_UNIFOLD_URL}/v1/public`;
const BASE_USDC = 'evm:8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const SOL_USDC = 'solana:mainnet:EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const RECIPIENT = '0x4444444444444444444444444444444444444444';
const SOL_RECIPIENT = 'BrFfNDPcwqLTGoECokFRbK8TRL2Au3Gn3m52Nf7vQgjD';

const intentCreated = (calls: Array<{ path: string; body: unknown }>) =>
  calls.some(
    (c) =>
      c.path.endsWith('/deposit_addresses') &&
      (c.body as { action_type?: string }).action_type === 'withdraw',
  );

describe("the bridge's reads that are POSTs", () => {
  test('are retried as reads', async () => {
    const requests: TransportRequest[] = [];
    const transport = {
      async request(o: TransportRequest): Promise<unknown> {
        requests.push(o);
        if (o.path.endsWith('/direct_executions/query')) {
          return { data: [], total_count: 0, has_more: false };
        }
        if (o.path.endsWith('/transfers/withdrawals')) {
          return { data: [], user_id: 'user_1' };
        }
        throw new Error('stop');
      },
    } as unknown as Transport;
    const funds = new FundsClient({
      env: testEnvWithBridge,
      transport,
      strict: false,
      trader: async () => TRADER,
      externalUserId: async () => 'u',
      usdcBalance: async () => 0n,
      sendUsdc: async () => {
        throw new Error('not needed');
      },
    });
    await funds.listTransfers();
    const reads = requests.filter((r) => r.method === 'POST');
    expect(reads.length).toBeGreaterThan(1);
    for (const r of reads) expect(r.retry, r.path).toBe('read');
  });
});

describe('withdraw refuses before any intent', () => {
  test('an EVM address for a non-EVM asset', async () => {
    const { funds, sends, calls } = fundsRig(server);
    const error = await funds
      .withdraw({ asset: SOL_USDC, amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'invalid_input',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
    expect(intentCreated(calls)).toBe(false);
  });

  test("when the bridge does not list XO's USDC as a withdrawal source", async () => {
    const { funds, sends, calls } = fundsRig(server);
    server.use(
      http.get(`${BASE}/tokens/supported_deposit_tokens`, () =>
        HttpResponse.json({ data: [] }),
      ),
    );
    const error = await funds
      .withdraw({ asset: BASE_USDC, amount: '5', recipient: RECIPIENT })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'bridge_not_available',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
    expect(intentCreated(calls)).toBe(false);
  });
});

describe("the withdrawal address's echo", () => {
  const solanaIntent = (recipient: string) => [
    {
      id: 'w',
      chain_type: 'ethereum',
      address: INTENT,
      destination_chain_type: 'solana',
      destination_chain_id: 'mainnet',
      destination_token_address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      recipient_address: recipient,
      action_type: 'withdraw',
    },
  ];

  test('a Solana recipient echoed in another case is another address: refused', async () => {
    const { funds, sends } = fundsRig(server, {
      withdrawWallets: solanaIntent(SOL_RECIPIENT.toLowerCase()),
    });
    await expect(
      funds.withdraw({
        asset: SOL_USDC,
        amount: '5',
        recipient: SOL_RECIPIENT,
      }),
    ).rejects.toMatchObject({
      code: 'unexpected_response',
      mayHaveLanded: false,
    });
    expect(sends).toEqual([]);
  });

  test('a Solana recipient echoed exactly goes through', async () => {
    const { funds, sends } = fundsRig(server, {
      withdrawWallets: solanaIntent(SOL_RECIPIENT),
    });
    await funds.withdraw({
      asset: SOL_USDC,
      amount: '5',
      recipient: SOL_RECIPIENT,
    });
    expect(sends).toHaveLength(1);
  });

  test('an intent for another chain type, or not a withdrawal, is refused', async () => {
    for (const wrong of [
      { destination_chain_type: 'ethereum' },
      { action_type: 'deposit' },
    ]) {
      const [intent] = solanaIntent(SOL_RECIPIENT);
      const { funds, sends } = fundsRig(server, {
        withdrawWallets: [{ ...intent, ...wrong }],
      });
      await expect(
        funds.withdraw({
          asset: SOL_USDC,
          amount: '5',
          recipient: SOL_RECIPIENT,
        }),
        JSON.stringify(wrong),
      ).rejects.toMatchObject({ code: 'unexpected_response' });
      expect(sends).toEqual([]);
    }
  });
});

describe('deposit addresses', () => {
  test('one that lands on another chain or token is refused', async () => {
    for (const wrong of [
      { destination_chain_id: '8453' },
      {
        destination_token_address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
      },
    ]) {
      const { funds } = fundsRig(server);
      server.use(
        http.post(`${BASE}/deposit_addresses`, () =>
          HttpResponse.json({
            data: [
              {
                id: 'w',
                chain_type: 'ethereum',
                address: '0x9999999999999999999999999999999999999999',
                destination_chain_type: 'ethereum',
                destination_chain_id: String(testEnvWithBridge.chainId),
                destination_token_address:
                  testEnvWithBridge.contracts.usdc.toLowerCase(),
                recipient_address: TRADER.toLowerCase(),
                ...wrong,
              },
            ],
          }),
        ),
      );
      await expect(
        funds.fetchDepositAddresses(),
        JSON.stringify(wrong),
      ).rejects.toMatchObject({ code: 'unexpected_response' });
    }
  });
});

describe('a withdrawal looked up by its XO transaction', () => {
  test("is found among the bridge's withdraw executions too", async () => {
    const { funds, state } = fundsRig(server);
    state.withdrawExecutions.push({
      ...executionFixture({ status: 'succeeded' }),
      transaction_hash: SENT_TX,
      source_chain_id: String(testEnvWithBridge.chainId),
      destination_chain_id: '8453',
    });
    const transfer = await funds.fetchTransfer({ transferId: SENT_TX });
    expect(transfer).toMatchObject({
      transferId: SENT_TX,
      direction: 'withdraw',
      status: 'COMPLETE',
    });
  });
});
