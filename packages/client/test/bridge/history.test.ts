import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { toBridgeHistoryItem } from '../../src/models/funds';
import { API_KEY, dataRig } from '../helpers/dataRig';
import { testEnv } from '../helpers/testEnv';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const HASH = `0x${'7e'.repeat(32)}`;
const row = (o: Record<string, unknown> = {}) => ({
  activityType: 'deposit',
  status: 'SUCCESS',
  amountUsd: '12.34',
  transactionHash: 'pay_1',
  originChainId: 8453,
  onchainTransactionHash: HASH,
  date: '2026-12-15T10:00:00.000Z',
  cpEarned: '10.00',
  ...o,
});

describe('bridge history', () => {
  test('pages GET /api/users/me/bridge-activities with the session key, dates passed through', async () => {
    const { client } = dataRig(server, { session: true });
    const seen: Array<{ url: URL; auth: string | null }> = [];
    server.use(
      http.get(
        `${testEnv.backendUrl}/api/users/me/bridge-activities`,
        ({ request }) => {
          const url = new URL(request.url);
          seen.push({ url, auth: request.headers.get('authorization') });
          const page = Number(url.searchParams.get('page'));
          return HttpResponse.json({
            data: [row({ transactionHash: `pay_${page}` })],
            meta: {
              page,
              take: 1,
              itemCount: 2,
              pageCount: 2,
              hasPreviousPage: page > 1,
              hasNextPage: page < 2,
            },
          });
        },
      ),
    );
    const rows = await client.account
      .bridgeActivities({ dateFrom: '2026-12-01', dateTo: '2026-12-31' })
      .toArray();
    expect(rows.map((r) => r.transactionHash)).toEqual(['pay_1', 'pay_2']);
    expect(seen[0]?.auth).toBe(`Bearer ${API_KEY}`);
    expect(seen[0]?.url.searchParams.get('dateFrom')).toBe('2026-12-01');
    expect(seen[0]?.url.searchParams.get('dateTo')).toBe('2026-12-31');
  });

  test('a row strictly parsed maps to the history model; the on-chain hash wins', async () => {
    const { client } = dataRig(server, {
      session: true,
      strict: true,
    } as never);
    server.use(
      http.get(`${testEnv.backendUrl}/api/users/me/bridge-activities`, () =>
        HttpResponse.json({
          data: [
            row(),
            row({
              activityType: 'withdrawal',
              onchainTransactionHash: null,
              cpEarned: null,
              status: 'FAILED',
            }),
          ],
          meta: {
            page: 1,
            take: 10,
            itemCount: 2,
            pageCount: 1,
            hasPreviousPage: false,
            hasNextPage: false,
          },
        }),
      ),
    );
    const rows = await client.account.bridgeActivities().toArray();
    expect(rows.map(toBridgeHistoryItem)).toEqual([
      {
        direction: 'deposit',
        status: 'SUCCESS',
        amountUsd: '12.34',
        transactionHash: HASH,
        completedAt: '2026-12-15T10:00:00.000Z',
        cpEarned: '10.00',
      },
      {
        direction: 'withdraw',
        status: 'FAILED',
        amountUsd: '12.34',
        transactionHash: 'pay_1',
        completedAt: '2026-12-15T10:00:00.000Z',
        cpEarned: null,
      },
    ]);
  });

  test('an unknown param is refused before anything is sent', () => {
    const { client } = dataRig(server, { session: true });
    expect(() =>
      client.account.bridgeActivities({ bogus: 1 } as never),
    ).toThrow();
  });
});
