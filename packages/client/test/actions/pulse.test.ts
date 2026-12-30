import { setupServer } from 'msw/node';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
  vi,
} from 'vitest';
import {
  fetchPulseBoard,
  fetchPulsePrices,
  fetchPulseRound,
  fetchPulseSeries,
  type ListPulseRoundsRequest,
  listPulseRounds,
} from '../../src/actions/pulse';
import { UserInputError } from '../../src/core/errors';
import { actionRig } from '../helpers/actionRig';
import { caught } from '../helpers/dataRig';
import {
  conditionIdOf,
  PULSE_FEED,
  PULSE_IDLE_SERIES_SLUG,
  PULSE_ROUND_COUNT,
  PULSE_SERIES_SLUG,
  pulseRoundSlugOf,
} from '../helpers/mockBackendData';
import { rejectedWith } from '../helpers/rejections';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

type Rig = ReturnType<typeof actionRig>;

const queries = (r: Rig) => r.backend.requests.map((request) => request.query);

/** The slugs of the rounds from the newest to the oldest, by index. */
const slugs = (...indexes: number[]) => indexes.map(pulseRoundSlugOf);

const CALL = { retries: 0, timeout: 33 };
const CALLED = { timeoutMs: 33, retries: 0 };

describe('fetchPulseBoard', () => {
  test('reads every series with its live and previous rounds, with no credentials', async () => {
    const r = actionRig(server);
    const board = await fetchPulseBoard(r.ctx);
    expect(r.backend.requests).toMatchObject([
      { method: 'GET', path: '/api/pulse/board', authorization: null },
    ]);
    expect(board).toMatchObject([
      {
        slug: PULSE_SERIES_SLUG,
        asset: 'BTC',
        window: '5m',
        windowSeconds: 300,
        categoryId: '24',
        liveRound: { slug: pulseRoundSlugOf(5), status: 'active' },
        previousRound: { slug: pulseRoundSlugOf(4), status: 'resolved' },
      },
      { slug: PULSE_IDLE_SERIES_SLUG, liveRound: null, previousRound: null },
    ]);
  });

  test('the options reach the request', async () => {
    const r = actionRig(server);
    const spy = vi.spyOn(r.transport, 'request');
    await fetchPulseBoard(r.ctx, CALL);
    expect(spy.mock.calls[0]?.[0].call).toEqual(CALLED);
  });
});

describe('fetchPulseSeries', () => {
  test('reads one series with its past, live and next rounds', async () => {
    const r = actionRig(server);
    const series = await fetchPulseSeries(r.ctx, { slug: PULSE_SERIES_SLUG });
    expect(series).toMatchObject({
      name: 'BTC Up or Down 5m',
      status: 'active',
      feedId: PULSE_FEED,
      priceMethod: 'twap_60s',
    });
    expect(series.pastRounds.map((round) => round.slug)).toEqual(
      slugs(4, 3, 2, 1, 0),
    );
    expect(series.liveRound?.outcomes).toEqual({
      up: { tokenId: '1005' },
      down: { tokenId: '2005' },
    });
    // A round that does not trade yet has a name and its times only.
    expect(series.upcomingRounds).toMatchObject([
      {
        slug: pulseRoundSlugOf(6),
        status: 'scheduled',
        conditionId: null,
        outcomes: null,
        openingPrice: null,
      },
    ]);
  });

  test('a series that does not exist is a 404', async () => {
    const r = actionRig(server);
    expect(
      await caught(() => fetchPulseSeries(r.ctx, { slug: 'doge-updown-5m' })),
    ).toSatisfy(rejectedWith(404));
  });

  test('the options reach the request', async () => {
    const r = actionRig(server);
    const spy = vi.spyOn(r.transport, 'request');
    await fetchPulseSeries(r.ctx, { slug: PULSE_SERIES_SLUG }, CALL);
    expect(spy.mock.calls[0]?.[0].call).toEqual(CALLED);
  });
});

describe('fetchPulseRound', () => {
  test('reads one round with its series', async () => {
    const r = actionRig(server);
    const round = await fetchPulseRound(r.ctx, { slug: pulseRoundSlugOf(0) });
    expect(round).toMatchObject({
      slug: pulseRoundSlugOf(0),
      seriesSlug: PULSE_SERIES_SLUG,
      conditionId: conditionIdOf(100),
      status: 'resolved',
      winningOutcome: 'up',
      series: { slug: PULSE_SERIES_SLUG, asset: 'BTC', window: '5m' },
    });
  });

  test('a round that does not exist is a 404', async () => {
    const r = actionRig(server);
    expect(
      await caught(() => fetchPulseRound(r.ctx, { slug: 'btc-updown-5m-1' })),
    ).toSatisfy(rejectedWith(404));
  });

  test('the options reach the request', async () => {
    const r = actionRig(server);
    const spy = vi.spyOn(r.transport, 'request');
    await fetchPulseRound(r.ctx, { slug: pulseRoundSlugOf(0) }, CALL);
    expect(spy.mock.calls[0]?.[0].call).toEqual(CALLED);
  });
});

describe.each([
  ['fetchPulseSeries', fetchPulseSeries],
  ['fetchPulseRound', fetchPulseRound],
] as const)('%s', (label, run) => {
  test.each([
    ['no request', undefined],
    ['an empty slug', { slug: '' }],
    ['a slug that is a path', { slug: '..' }],
    ['an unknown key', { slug: 'btc-updown-5m', id: 7 }],
  ])('%s is invalid_input, and nothing is sent', async (_name, request) => {
    const r = actionRig(server);
    const error = await caught(() => run(r.ctx, request as never));
    expect(error).toBeInstanceOf(UserInputError);
    expect((error as UserInputError).code).toBe('invalid_input');
    expect((error as UserInputError).message).toMatch(`${label}: `);
    expect(r.backend.requests).toEqual([]);
  });
});

describe('listPulseRounds', () => {
  async function walk(r: Rig, request: Partial<ListPulseRoundsRequest>) {
    const pages: string[][] = [];
    for await (const page of listPulseRounds(r.ctx, {
      seriesSlug: PULSE_SERIES_SLUG,
      ...request,
    })) {
      pages.push(page.items.map((round) => round.slug));
      if (pages.length >= 20) break; // a runaway walk fails the assertions
    }
    return pages;
  }

  test('lists the rounds newest first, each with its series', async () => {
    const r = actionRig(server);
    const page = await listPulseRounds(r.ctx, {
      seriesSlug: PULSE_SERIES_SLUG,
    }).firstPage();
    expect(page.items.map((round) => round.slug)).toEqual(
      slugs(6, 5, 4, 3, 2, 1, 0),
    );
    expect(page.hasMore).toBe(false);
    expect(
      page.items.every((round) => round.seriesSlug === PULSE_SERIES_SLUG),
    ).toBe(true);
    // The clock of the rig is 2026-10-18T00:00Z: the default range begins a day before.
    expect(queries(r)).toEqual([
      {
        series: PULSE_SERIES_SLUG,
        from: '2026-10-17T00:00:00.000Z',
        limit: '50',
      },
    ]);
  });

  test('a page starts where the last one ended, and every round comes once', async () => {
    const r = actionRig(server);
    expect(await walk(r, { pageSize: 3 })).toEqual([
      slugs(6, 5, 4),
      slugs(3, 2, 1),
      slugs(0),
    ]);
    // The start of the range is the same for every page.
    expect(new Set(queries(r).map((query) => query.from))).toEqual(
      new Set(['2026-10-17T00:00:00.000Z']),
    );
    expect(queries(r).map((query) => query.to)).toEqual([
      undefined,
      '2026-10-17T23:55:00.000Z',
      '2026-10-17T23:40:00.000Z',
    ]);
  });

  test('a full page whose last round starts the range is the last page', async () => {
    const r = actionRig(server);
    // The service refuses an empty range, so asking for one more page would be an error.
    expect(
      await walk(r, {
        pageSize: PULSE_ROUND_COUNT,
        startAfter: new Date('2026-10-17T23:35:00.000Z'),
      }),
    ).toEqual([slugs(6, 5, 4, 3, 2, 1, 0)]);
    expect(r.backend.requests).toHaveLength(1);
  });

  test('a series with no round in the range is one empty page', async () => {
    const r = actionRig(server);
    expect(
      await walk(r, { startBefore: new Date('2026-10-01T00:00:00.000Z') }),
    ).toEqual([[]]);
    // Without a start, the range is the day before its end.
    expect(queries(r)[0]).toMatchObject({
      from: '2026-09-30T00:00:00.000Z',
      to: '2026-10-01T00:00:00.000Z',
    });
  });

  test('an end in the future does not move the default start', async () => {
    const r = actionRig(server);
    await walk(r, { startBefore: new Date('2026-10-18T12:00:00.000Z') });
    expect(queries(r)[0]?.from).toBe('2026-10-17T00:00:00.000Z');
  });

  test.each([
    [
      'with an end',
      {
        startAfter: new Date('2026-08-01T00:00:00.000Z'),
        startBefore: new Date('2026-09-01T00:00:00.000Z'),
      },
    ],
    ['without an end', { startAfter: new Date('2026-09-18T00:00:00.000Z') }],
  ])('a range of exactly 31 days is sent, %s', async (_name, range) => {
    const r = actionRig(server);
    await listPulseRounds(r.ctx, {
      seriesSlug: PULSE_SERIES_SLUG,
      ...range,
    }).firstPage();
    expect(queries(r)[0]?.from).toBe(range.startAfter.toISOString());
  });

  test('from(nextCursor) resumes with the range the walk began with', async () => {
    const r = actionRig(server);
    const list = listPulseRounds(r.ctx, {
      seriesSlug: PULSE_SERIES_SLUG,
      pageSize: 3,
    });
    const first = await list.firstPage();
    // Two hours later: the default range has moved, the range of the walk has not.
    vi.spyOn(r.ctx.clock, 'nowSec').mockReturnValue(
      Date.parse('2026-10-18T02:00:00.000Z') / 1000,
    );
    const second = await list.from(first.nextCursor).firstPage();
    expect(second.items.map((round) => round.slug)).toEqual(slugs(3, 2, 1));
    expect(queries(r).at(-1)).toMatchObject({
      from: '2026-10-17T00:00:00.000Z',
      to: '2026-10-17T23:55:00.000Z',
    });
  });

  test.each([
    ['one status', 'resolved', 'resolved'],
    ['several', ['resolved', 'active'], 'resolved,active'],
  ] as const)(
    '%s and a time range are the filters',
    async (_name, status, sent) => {
      const r = actionRig(server);
      const page = await listPulseRounds(r.ctx, {
        seriesSlug: PULSE_SERIES_SLUG,
        status,
        startAfter: new Date('2026-10-17T23:50:00.000Z'),
        startBefore: new Date('2026-10-18T01:00:00.000Z'),
      }).firstPage();
      expect(queries(r)[0]).toMatchObject({
        status: sent,
        from: '2026-10-17T23:50:00.000Z',
        to: '2026-10-18T01:00:00.000Z',
      });
      expect(page.items.map((round) => round.slug)).toEqual(
        status === 'resolved' ? slugs(4, 3) : slugs(5, 4, 3),
      );
    },
  );

  test.each([
    ['no request', undefined],
    ['no series', {}],
    ['an unknown key', { seriesSlug: 'x', marketConfigId: 3 }],
    ['a status that is not one', { seriesSlug: 'x', status: 'live' }],
    ['a list with no status', { seriesSlug: 'x', status: [] }],
    ['a time that is not a Date', { seriesSlug: 'x', startAfter: 'today' }],
    ['a pageSize of 201', { seriesSlug: 'x', pageSize: 201 }],
    [
      'a range that is empty',
      {
        seriesSlug: 'x',
        startAfter: new Date(1000),
        startBefore: new Date(1000),
      },
    ],
    [
      'a range over 31 days',
      {
        seriesSlug: 'x',
        startAfter: new Date('2026-08-01T00:00:00.000Z'),
        startBefore: new Date('2026-09-01T00:00:00.001Z'),
      },
    ],
    [
      // The clock of the rig is 2026-10-18T00:00Z, and the range ends a day later.
      'a start over 30 days ago without an end',
      { seriesSlug: 'x', startAfter: new Date('2026-09-17T23:59:59.999Z') },
    ],
  ])('%s is invalid_input at once', (_name, request) => {
    const r = actionRig(server);
    expect(() => listPulseRounds(r.ctx, request as never)).toThrow(
      expect.objectContaining({
        code: 'invalid_input',
        message: expect.stringMatching(/^listPulseRounds: /),
      }),
    );
    expect(r.backend.requests).toEqual([]);
  });

  test.each(['x', '2026-10-17T00:00:00.000Z', 'x/y', '2026/10/17'])(
    'a cursor that is not a range (%s) is invalid_cursor',
    async (value) => {
      const r = actionRig(server);
      const cursor = Buffer.from(
        JSON.stringify({ v: 1, list: 'pulseRounds', kind: 'cursor', value }),
      ).toString('base64url');
      const error = await caught(() =>
        listPulseRounds(r.ctx, { seriesSlug: PULSE_SERIES_SLUG })
          .from(cursor)
          .firstPage(),
      );
      expect((error as UserInputError).code).toBe('invalid_cursor');
      expect(r.backend.requests).toEqual([]);
    },
  );

  test('a series that does not exist is a 404', async () => {
    const r = actionRig(server);
    expect(
      await caught(() =>
        listPulseRounds(r.ctx, { seriesSlug: 'doge-updown-5m' }).firstPage(),
      ),
    ).toSatisfy(rejectedWith(404));
  });

  test('the options reach every page request', async () => {
    const r = actionRig(server);
    const spy = vi.spyOn(r.transport, 'request');
    for await (const _page of listPulseRounds(
      r.ctx,
      { seriesSlug: PULSE_SERIES_SLUG, pageSize: 3 },
      CALL,
    )) {
      // read them all
    }
    expect(spy).toHaveBeenCalledTimes(3);
    for (const [request] of spy.mock.calls) {
      expect(request.call).toEqual(CALLED);
    }
  });
});

describe('fetchPulsePrices', () => {
  test('reads the prices of each feed, in the order asked for', async () => {
    const r = actionRig(server);
    const prices = await fetchPulsePrices(r.ctx, {
      feedIds: ['crypto.none.usd', PULSE_FEED],
      method: 'twap_60s',
      startAfter: new Date('2026-10-17T23:59:00.000Z'),
    });
    expect(queries(r)).toEqual([
      {
        feedIds: `crypto.none.usd,${PULSE_FEED}`,
        method: 'twap_60s',
        from: '2026-10-17T23:59:00.000Z',
      },
    ]);
    expect(prices).toEqual([
      { feedId: 'crypto.none.usd', method: 'twap_60s', points: null },
      {
        feedId: PULSE_FEED,
        method: 'twap_60s',
        points: [
          {
            timestamp: Date.parse('2026-10-18T00:00:00.000Z'),
            price: '49634.451367690740432896',
          },
          {
            timestamp: Date.parse('2026-10-18T00:00:01.000Z'),
            price: '49635.5',
          },
        ],
      },
    ]);
  });

  test('sends only the feeds when nothing else is given', async () => {
    const r = actionRig(server);
    const [prices] = await fetchPulsePrices(r.ctx, { feedIds: [PULSE_FEED] });
    expect(queries(r)).toEqual([{ feedIds: PULSE_FEED }]);
    expect(prices?.method).toBe('spot');
  });

  test.each([
    ['no request', undefined],
    ['no feed', { feedIds: [] }],
    ['21 feeds', { feedIds: Array(21).fill(PULSE_FEED) }],
    ['two feeds in one id', { feedIds: ['a,b'] }],
    ['an empty id', { feedIds: [''] }],
    ['an unknown key', { feedIds: [PULSE_FEED], from: new Date() }],
    ['an unknown price method', { feedIds: [PULSE_FEED], method: 'twap60' }],
  ])('%s is invalid_input, and nothing is sent', async (_name, request) => {
    const r = actionRig(server);
    const error = await caught(() => fetchPulsePrices(r.ctx, request as never));
    expect((error as UserInputError).code).toBe('invalid_input');
    expect((error as UserInputError).message).toMatch(/^fetchPulsePrices: /);
    expect(r.backend.requests).toEqual([]);
  });

  test('the options reach the request', async () => {
    const r = actionRig(server);
    const spy = vi.spyOn(r.transport, 'request');
    await fetchPulsePrices(r.ctx, { feedIds: [PULSE_FEED] }, CALL);
    expect(spy.mock.calls[0]?.[0].call).toEqual(CALLED);
  });
});
