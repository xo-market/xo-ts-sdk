import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { TimeoutError } from '../../src/core/errors';
import { executionFixture, withdrawalFixture } from '../helpers/bridgeFixtures';
import { fundsRig, SENT_TX } from '../helpers/fundsRig';
import { testEnv } from '../helpers/testEnv';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('fetchBridgeTransfer', () => {
  test('a fresh tx hash with no row yet reads PENDING, then COMPLETE once the row appears', async () => {
    const { funds, state } = fundsRig(server);
    const first = await funds.fetchTransfer({ transferId: SENT_TX });
    expect(first).toMatchObject({
      transferId: SENT_TX,
      direction: 'withdraw',
      status: 'PENDING',
    });
    state.withdrawals.push(
      withdrawalFixture({ sourceTx: SENT_TX, status: 'succeeded' }),
    );
    expect((await funds.fetchTransfer({ transferId: SENT_TX })).status).toBe(
      'COMPLETE',
    );
  });

  test('a tx hash matches in any case', async () => {
    const { funds, state } = fundsRig(server);
    state.withdrawals.push(
      withdrawalFixture({ sourceTx: SENT_TX, status: 'succeeded' }),
    );
    const upper = `0x${SENT_TX.slice(2).toUpperCase()}`;
    expect((await funds.fetchTransfer({ transferId: upper })).status).toBe(
      'COMPLETE',
    );
  });

  test('a deposit id is found among the executions; an unknown one is not_found', async () => {
    const { funds, state } = fundsRig(server);
    state.executions.push(executionFixture({ status: 'succeeded' }));
    expect(await funds.fetchTransfer({ transferId: 'exec_1' })).toMatchObject({
      direction: 'deposit',
      status: 'COMPLETE',
    });
    await expect(
      funds.fetchTransfer({ transferId: 'exec_404' }),
    ).rejects.toMatchObject({
      code: 'not_found',
    });
  });

  test('reads go to the backend as GETs that name no user: the credential decides who', async () => {
    const { funds, calls } = fundsRig(server);
    await funds.listTransfers();
    await funds.fetchDepositAddresses();
    expect(calls.every((c) => c.method === 'GET' && c.body === undefined)).toBe(
      true,
    );
    expect(
      calls
        .filter((c) => c.path === '/api/bridge/transfers')
        .map((c) => c.query.get('action'))
        .sort(),
    ).toEqual(['deposit', 'withdraw']);
  });
});

describe('listBridgeTransfers', () => {
  test('merges deposits and withdrawals newest first, and filters by direction', async () => {
    const { funds, state } = fundsRig(server);
    state.executions.push({
      ...executionFixture(),
      created_at: '2026-12-15T09:00:00.000Z',
    });
    state.withdrawals.push({
      ...withdrawalFixture(),
      created_at: '2026-12-15T11:00:00.000Z',
    });
    const all = await funds.listTransfers();
    expect(all.map((t) => t.direction)).toEqual(['withdraw', 'deposit']);
    expect(
      (await funds.listTransfers({ direction: 'deposit' })).map(
        (t) => t.direction,
      ),
    ).toEqual(['deposit']);
  });
});

describe('waitForBridgeTransfer', () => {
  test('DELAYED does not end the wait; REFUNDED does', async () => {
    const { funds, state } = fundsRig(server);
    const row = withdrawalFixture({ sourceTx: SENT_TX, status: 'delayed' });
    state.withdrawals.push(row);
    setTimeout(() => {
      row.status = 'refunded';
    }, 30);
    const done = await funds.waitForTransfer(
      { transferId: SENT_TX },
      { timeoutMs: 2_000 },
    );
    expect(done.status).toBe('REFUNDED');
  });

  test('FAILED ends the wait', async () => {
    const { funds, state } = fundsRig(server);
    state.withdrawals.push(
      withdrawalFixture({
        sourceTx: SENT_TX,
        status: 'failed',
        failureReason: 'no route',
      }),
    );
    const done = await funds.waitForTransfer(
      { transferId: SENT_TX },
      { timeoutMs: 2_000 },
    );
    expect(done).toMatchObject({ status: 'FAILED', failureReason: 'no route' });
  });

  test('a timeout is a TimeoutError that names the last status, and sends nothing', async () => {
    const { funds, sends } = fundsRig(server);
    const error = await funds
      .waitForTransfer({ transferId: SENT_TX }, { timeoutMs: 40 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TimeoutError);
    expect(error).toMatchObject({ code: 'bridge_wait_timeout' });
    expect((error as Error).message).toContain('PENDING');
    expect(sends).toEqual([]);
  });

  test('an aborted signal ends the wait with its reason', async () => {
    const { funds } = fundsRig(server);
    const controller = new AbortController();
    setTimeout(() => controller.abort(new Error('stop')), 20);
    await expect(
      funds.waitForTransfer(
        { transferId: SENT_TX },
        { timeoutMs: 2_000, signal: controller.signal },
      ),
    ).rejects.toThrow('stop');
  });

  test('a bad timeout is refused', async () => {
    const { funds } = fundsRig(server);
    await expect(
      funds.waitForTransfer({ transferId: SENT_TX }, { timeoutMs: -1 }),
    ).rejects.toMatchObject({ code: 'invalid_input' });
  });
});

describe('an account the bridge has never seen', () => {
  // Before an account's first deposit address the bridge has no record of it: the backend
  // answers null lists. That is no transfers, not an error.
  test('has no transfers, and a fresh withdrawal hash reads PENDING', async () => {
    const { funds, state } = fundsRig(server);
    state.unknownUser = true;
    expect(await funds.listTransfers()).toEqual([]);
    expect((await funds.fetchTransfer({ transferId: SENT_TX })).status).toBe(
      'PENDING',
    );
  });

  test('a 404 from the backend is still an error', async () => {
    const { funds } = fundsRig(server);
    server.use(
      http.get(`${testEnv.backendUrl}/api/bridge/transfers`, () =>
        HttpResponse.json({ message: 'Cannot GET' }, { status: 404 }),
      ),
    );
    await expect(
      funds.listTransfers({ direction: 'withdraw' }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
