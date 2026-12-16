import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { FundsClient } from '../../src/bridge/funds';
import type { Transport, TransportRequest } from '../../src/core/transport';
import {
  destinationTokensFixture,
  executionFixture,
  withdrawalFixture,
} from '../helpers/bridgeFixtures';
import { fundsRig, INTENT, SENT_TX, TRADER } from '../helpers/fundsRig';
import { testEnv } from '../helpers/testEnv';

// The checks the whole-branch review asked for: what a client moving real money relies on.

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const BRIDGE = `${testEnv.backendUrl}/api/bridge`;
const BASE_USDC = 'evm:8453:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const SOL_USDC = 'solana:mainnet:EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const RECIPIENT = '0x4444444444444444444444444444444444444444';
const SOL_RECIPIENT = 'BrFfNDPcwqLTGoECokFRbK8TRL2Au3Gn3m52Nf7vQgjD';

const intentCreated = (calls: Array<{ path: string; body: unknown }>) =>
  calls.some((c) => c.path === '/api/bridge/withdraw-address');

describe("the bridge's reads", () => {
  test('are signed-in GETs to the backend, retried as reads', async () => {
    const requests: TransportRequest[] = [];
    const transport = {
      async request(o: TransportRequest): Promise<unknown> {
        requests.push(o);
        if (o.path === '/api/bridge/transfers') {
          return {
            executions: { data: [], total_count: 0, has_more: false },
            withdrawals:
              o.query?.action === 'withdraw'
                ? { data: [], user_id: 'user_1' }
                : null,
          };
        }
        throw new Error('stop');
      },
    } as unknown as Transport;
    const funds = new FundsClient({
      env: testEnv,
      transport,
      strict: false,
      trader: async () => TRADER,
      usdcBalance: async () => 0n,
      sendUsdc: async () => {
        throw new Error('not needed');
      },
      readSend: async () => undefined,
      blockOf: async () => undefined,
      sendsTo: async () => [],
    });
    await funds.listTransfers();
    expect(requests.length).toBe(2);
    for (const r of requests) {
      expect(r).toMatchObject({
        service: 'backend',
        method: 'GET',
        auth: 'backend',
      });
      // A GET's default is to retry as a read.
      expect(r.retry).toBeUndefined();
    }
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
      http.get(`${BRIDGE}/withdraw-assets`, () =>
        HttpResponse.json({
          sources: { data: [] },
          destinations: destinationTokensFixture(),
        }),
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
        http.get(`${BRIDGE}/deposit-addresses`, () =>
          HttpResponse.json({
            data: [
              {
                id: 'w',
                chain_type: 'ethereum',
                address: '0x9999999999999999999999999999999999999999',
                destination_chain_type: 'ethereum',
                destination_chain_id: String(testEnv.chainId),
                destination_token_address: testEnv.contracts.usdc.toLowerCase(),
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
      source_chain_id: String(testEnv.chainId),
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

// Live, 2026-12-16: the bridge records only its own sweep out of the withdraw address, never the
// XO transfer that funded it, and it reuses that address for every withdrawal to the same
// recipient and token. The SDK reads its own transfer on XO (address, amount, block time) and
// takes the earliest execution on that address, of that amount, created after it.
describe('a withdrawal the bridge records only by its own sweep', () => {
  const SWEEP = `0x${'5e'.repeat(32)}`;
  const BASE_TX = `0x${'ba'.repeat(32)}`;
  const sweep = (o: {
    id?: string;
    createdAt?: string;
    amount?: string;
    status?: string;
    hashes?: string[] | null;
    sweepTx?: string;
  }) => ({
    ...executionFixture({ status: o.status ?? 'succeeded' }),
    id: o.id ?? 'exec_w',
    transaction_hash: o.sweepTx ?? SWEEP,
    deposit_wallet_id: 'wallet_w',
    // Withdraw executions carry it live; deposit executions do not.
    action_type: 'withdraw',
    deposit_wallet: {
      chain_type: 'ethereum',
      address_type: 'default',
      address: INTENT,
    },
    source_chain_id: String(testEnv.chainId),
    destination_chain_id: '8453',
    source_amount_base_unit: o.amount ?? '3000000',
    created_at: o.createdAt ?? '2026-12-16T00:00:20.000Z',
    destination_transaction_hashes:
      o.hashes === undefined ? [BASE_TX] : o.hashes,
  });

  test('is found by its withdraw address, amount and time', async () => {
    const { funds, state } = fundsRig(server);
    state.withdrawExecutions.push(sweep({}));
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      transferId: SENT_TX,
      direction: 'withdraw',
      status: 'COMPLETE',
      source: { transactionHash: SENT_TX },
      destination: { transactionHash: BASE_TX },
    });
    expect(
      await funds.waitForTransfer(
        { transferId: SENT_TX },
        { timeoutMs: 1_000 },
      ),
    ).toMatchObject({ status: 'COMPLETE' });
  });

  test('one swept before the send, or of another amount, is not it', async () => {
    const { funds, state } = fundsRig(server);
    const OLD = `0x${'01'.repeat(32)}`;
    state.blocks[OLD] = 95n;
    state.withdrawExecutions.push(
      sweep({ id: 'old', sweepTx: OLD, createdAt: '2026-12-16T00:00:30.000Z' }),
      sweep({ id: 'other', amount: '5000000' }),
    );
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      transferId: SENT_TX,
      status: 'PENDING',
    });
  });

  test('of two swept after the send, the one mined first', async () => {
    const { funds, state } = fundsRig(server);
    const LATER = `0x${'0b'.repeat(32)}`;
    state.blocks[LATER] = 120n;
    state.withdrawExecutions.push(
      sweep({
        id: 'later',
        sweepTx: LATER,
        createdAt: '2026-12-16T00:05:00.000Z',
        status: 'pending',
        hashes: [],
      }),
      sweep({ id: 'first', createdAt: '2026-12-16T00:00:20.000Z' }),
    );
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      status: 'COMPLETE',
    });
  });

  test("the bridge's withdrawal row of that sweep wins over the execution", async () => {
    const { funds, state } = fundsRig(server);
    state.withdrawExecutions.push(sweep({ status: 'pending', hashes: [] }));
    state.withdrawals.push(
      withdrawalFixture({ sourceTx: SWEEP, status: 'succeeded' }),
    );
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      transferId: SENT_TX,
      status: 'COMPLETE',
      amountUsd: '25.00',
    });
  });

  test('in flight, with no delivery hashes yet (null), it reads PENDING', async () => {
    const { funds, state } = fundsRig(server);
    state.withdrawExecutions.push(sweep({ status: 'pending', hashes: null }));
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      status: 'PENDING',
      destination: { transactionHash: null },
    });
  });

  test('a swap in flight (no destination amounts yet, null) reads PENDING', async () => {
    // Live 2026-12-16, a withdrawal to native ETH on Base, before the swap settled.
    const { funds, state } = fundsRig(server);
    state.withdrawExecutions.push({
      ...sweep({ status: 'pending', hashes: [] }),
      destination_token_address: 'native',
      destination_amount_base_unit: null,
      destination_amount_usd: null,
    });
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      status: 'PENDING',
      receivedAmount: null,
    });
  });

  test('old executions on the address are never read on chain: only those inside the window', async () => {
    // A client that withdraws the same amount to the same recipient every day must not read a
    // year of sweeps on every poll.
    const { funds, state } = fundsRig(server);
    const OLD = `0x${'0d'.repeat(32)}`;
    state.withdrawExecutions.push(
      sweep({
        id: 'last-week',
        sweepTx: OLD,
        createdAt: '2026-12-09T00:00:00.000Z',
      }),
      sweep({}),
    );
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      status: 'COMPLETE',
    });
    expect(state.blockReads).not.toContain(OLD);
  });

  // Review of PR #22: two withdrawals of the same amount to the same recipient, close together.
  describe('two sends of the same amount to the same withdraw address', () => {
    const FIRST_SWEEP = `0x${'f1'.repeat(32)}`;
    const SECOND_SWEEP = `0x${'f2'.repeat(32)}`;
    const twoSends = (firstSweptAt: bigint) => {
      const rig = fundsRig(server);
      // An earlier send of 3 USDC to the same address, in block 90; SENT_TX is in block 100.
      rig.state.sendsTo.push({
        blockNumber: 90n,
        logIndex: 0,
        amount: 3_000_000n,
      });
      rig.state.blocks[FIRST_SWEEP] = firstSweptAt;
      rig.state.blocks[SECOND_SWEEP] = 110n;
      rig.state.withdrawExecutions.push(
        sweep({ id: 'first', sweepTx: FIRST_SWEEP }),
        sweep({
          id: 'second',
          sweepTx: SECOND_SWEEP,
          status: 'pending',
          hashes: [],
          createdAt: '2026-12-16T00:00:40.000Z',
        }),
      );
      return rig;
    };

    test("the later send never takes the earlier one's sweep, swept after it", async () => {
      const { funds } = twoSends(102n);
      expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
        transferId: SENT_TX,
        status: 'PENDING',
      });
    });

    test('nor when the earlier one was swept before it', async () => {
      const { funds } = twoSends(95n);
      expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
        status: 'PENDING',
      });
    });
  });

  test('a reverted send reads FAILED, not PENDING', async () => {
    const { funds } = fundsRig(server, { sent: 'reverted' });
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      transferId: SENT_TX,
      direction: 'withdraw',
      status: 'FAILED',
      failureReason: expect.stringContaining('reverted'),
    });
  });

  test('a send not mined yet reads PENDING', async () => {
    const { funds, state } = fundsRig(server, { sent: null });
    state.withdrawExecutions.push(sweep({}));
    expect(await funds.fetchTransfer({ transferId: SENT_TX })).toMatchObject({
      status: 'PENDING',
    });
  });

  describe('in the list', () => {
    test('is listed under the XO transaction that funded it, the id withdraw returned', async () => {
      const { funds, state } = fundsRig(server);
      state.withdrawExecutions.push(sweep({}));
      state.withdrawals.push(
        withdrawalFixture({ sourceTx: SWEEP, status: 'succeeded' }),
      );
      const [listed] = await funds.listTransfers({ direction: 'withdraw' });
      expect(listed).toMatchObject({
        transferId: SENT_TX,
        source: { transactionHash: SENT_TX },
      });
      const fetched = await funds.fetchTransfer({ transferId: SENT_TX });
      expect(listed?.transferId).toBe(fetched.transferId);
    });

    test('two sends of the same amount pair with the two sweeps in chain order', async () => {
      const { funds, state } = fundsRig(server);
      const SECOND_SEND = `0x${'c2'.repeat(32)}` as const;
      const SECOND_SWEEP = `0x${'5f'.repeat(32)}`;
      state.sendsTo.push({
        blockNumber: 110n,
        logIndex: 0,
        amount: 3_000_000n,
        transactionHash: SECOND_SEND,
      });
      state.blocks[SECOND_SWEEP] = 115n;
      state.withdrawExecutions.push(
        sweep({ id: 'second', sweepTx: SECOND_SWEEP }),
        sweep({ id: 'first' }),
      );
      state.withdrawals.push(
        withdrawalFixture({ sourceTx: SECOND_SWEEP }),
        withdrawalFixture({ sourceTx: SWEEP }),
      );
      const listed = await funds.listTransfers({ direction: 'withdraw' });
      expect(listed.map((t) => t.transferId).sort()).toEqual(
        [SENT_TX, SECOND_SEND].sort(),
      );
      const bySource = Object.fromEntries(
        listed.map((t) => [t.transferId, t.source.transactionHash]),
      );
      expect(bySource).toEqual({
        [SENT_TX]: SENT_TX,
        [SECOND_SEND]: SECOND_SEND,
      });
    });

    test('a sweep mined before the send is not paired with it', async () => {
      const { funds, state } = fundsRig(server);
      state.blocks[SWEEP] = 95n;
      state.withdrawExecutions.push(sweep({}));
      state.withdrawals.push(withdrawalFixture({ sourceTx: SWEEP }));
      const [listed] = await funds.listTransfers({ direction: 'withdraw' });
      expect(listed?.transferId).toBe(SWEEP);
    });

    test('a sweep no send on XO funded keeps the bridge id', async () => {
      const { funds, state } = fundsRig(server);
      state.sendsTo.length = 0;
      state.withdrawExecutions.push(sweep({}));
      state.withdrawals.push(withdrawalFixture({ sourceTx: SWEEP }));
      const [listed] = await funds.listTransfers({ direction: 'withdraw' });
      expect(listed?.transferId).toBe(SWEEP);
    });
  });
});
