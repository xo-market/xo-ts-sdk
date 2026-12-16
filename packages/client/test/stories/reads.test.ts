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
  fetchSharedStory,
  fetchStoryBoosts,
  fetchStoryFixtureMarkets,
  fetchStoryFixturePrices,
  fetchStoryLimits,
  fetchStoryQuote,
  fetchStoryQuotePreview,
  fetchStorySearchResults,
  listMyStories,
  listStoryFixtures,
  listStoryPacks,
  listStoryWins,
} from '../../src/actions/stories';
import {
  AuthRequiredError,
  RequestRejectedError,
  UnexpectedResponseError,
  UserInputError,
} from '../../src/core/errors';
import type { Paginated } from '../../src/core/paginated';
import { actionRig } from '../helpers/actionRig';
import { API_KEY, caught } from '../helpers/dataRig';
import type { DataRequest } from '../helpers/mockBackendData';
import { wireStyleKeys } from '../helpers/modelKeys';
import {
  PREVIEW_LEGS,
  QUOTED_QUOTE_ID,
  STORY_CONDITION_ID,
  STORY_FIXTURE_ID,
  STORY_QUOTE_ID,
  STORY_SHARE_ID,
  STORY_WIN_ID,
  storyFixturePricesAnswer,
  storyFixturesAnswer,
} from '../helpers/storiesFixtures';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

type Rig = ReturnType<typeof actionRig>;

/** A strict rig whose client holds a backend key, as a signed-in client does. */
const signedIn = (): Rig => actionRig(server, { session: true });

/** The one request the fake saw. */
function only(r: Rig): DataRequest {
  expect(r.backend.requests).toHaveLength(1);
  const [request] = r.backend.requests;
  if (request === undefined) throw new Error('no request');
  return request;
}

/** Every item of a list, page after page. */
async function all<T>(list: Paginated<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const page of list) items.push(...page.items);
  return items;
}

/** Answers `body` on the next request instead of the fake's own answer. */
function answer(r: Rig, body: unknown): void {
  r.backend.override = () => Response.json(body);
}

// ---------------------------------------------------------------------------
// Public reads: sent without credentials, even by a signed-in client
// ---------------------------------------------------------------------------

describe('listStoryFixtures', () => {
  test('one public GET, read strictly, as one page of fixtures', async () => {
    const r = signedIn();
    const page = await listStoryFixtures(r.ctx).firstPage();
    const request = only(r);
    expect(request.method).toBe('GET');
    expect(request.path).toBe('/api/stories/fixtures');
    expect(request.search).toBe('');
    expect(request.authorization).toBeNull();
    expect(page.hasMore).toBe(false);
    expect(page.items).toHaveLength(3);
    expect(page.items[0]).toEqual({
      fixtureId: '20261216274950E3',
      sport: 'soccer',
      league: 'spain_-_copa_del_rey',
      leagueName: 'Spain - Copa del Rey',
      home: {
        id: 'E154E6582748',
        name: 'CD Castellón',
        shortName: 'CAS',
        logo: 'https://cdn.opticodds.com/team-logos/soccer/5282.png',
      },
      away: {
        id: '8C6652F95640',
        name: 'Albacete Balompié',
        shortName: 'ALB',
        logo: 'https://cdn.opticodds.com/team-logos/soccer/5279.png',
      },
      kickoffAt: '2026-12-16T18:00:00.000Z',
      closesAt: '2026-12-16T17:55:00.000Z',
    });
    expect(wireStyleKeys(page.items)).toEqual([]);
  });

  test('an empty short name (cricket teams have none) reads as null', async () => {
    const r = actionRig(server);
    const items = await all(listStoryFixtures(r.ctx));
    const cricket = items.find((item) => item.sport === 'cricket');
    expect(cricket?.home).toEqual({
      id: 'EE714CA68A52A9FE',
      name: 'South Africa',
      shortName: null,
      logo: 'https://cdn.opticodds.com/team-logos/cricket/19517.png',
    });
  });

  test('a fixture without team details takes the names it is listed with', async () => {
    const r = actionRig(server);
    const body = storyFixturesAnswer();
    const [first] = body.fixtures;
    if (first === undefined) throw new Error('no fixture');
    const { home: _home, away: _away, leagueName: _name, ...bare } = first;
    answer(r, { ...body, fixtures: [bare] });
    const [item] = await all(listStoryFixtures(r.ctx));
    expect(item?.home).toEqual({
      id: null,
      name: 'CD Castellón',
      shortName: null,
      logo: null,
    });
    expect(item?.leagueName).toBeNull();
  });

  test('a field the service never sent fails a strict read and passes a lenient one', async () => {
    const body = storyFixturesAnswer();
    const withExtra = {
      ...body,
      fixtures: body.fixtures.map((f) => ({ ...f, surprise: 1 })),
    };
    const strict = actionRig(server);
    answer(strict, withExtra);
    expect(
      await caught(() => listStoryFixtures(strict.ctx).firstPage()),
    ).toBeInstanceOf(UnexpectedResponseError);
    server.resetHandlers();
    const lenient = actionRig(server, { strict: false });
    answer(lenient, withExtra);
    expect(await all(listStoryFixtures(lenient.ctx))).toHaveLength(3);
  });
});

describe('fetchStoryLimits', () => {
  test('reads the limits the fixtures route gives', async () => {
    const r = actionRig(server);
    const limits = await fetchStoryLimits(r.ctx);
    expect(only(r).path).toBe('/api/stories/fixtures');
    expect(limits).toEqual({
      minStake: '1.000000',
      maxStake: '100.000000',
      minLegs: 2,
      maxLegs: 10,
      minOdds: '1',
      maxOdds: '200',
      maxPayout: '10000.000000',
      closeLeadMinutes: 5,
      windowDays: 30,
      sameMatchSports: ['soccer', 'basketball', 'american_football'],
    });
  });
});

describe('fetchStoryFixtureMarkets', () => {
  test('one public GET of the fixture, its markets and players', async () => {
    const r = signedIn();
    const markets = await fetchStoryFixtureMarkets(r.ctx, {
      fixtureId: STORY_FIXTURE_ID,
    });
    const request = only(r);
    expect(request.path).toBe(
      `/api/stories/fixtures/${STORY_FIXTURE_ID}/markets`,
    );
    expect(request.authorization).toBeNull();
    expect(markets.fixtureId).toBe(STORY_FIXTURE_ID);
    expect(markets.leagueName).toBe('England - Premier League');
    expect(markets.home?.name).toBe('Arsenal');
    expect(markets.markets).toHaveLength(6);
    expect(markets.markets[0]).toEqual({
      key: 'full:prop:shots:player:C29055CB2569:over:0.5',
      label: 'at least 1 shots on target (Noussair Mazraoui)',
      market: 'prop',
      period: 'full',
      line: 0.5,
      odds: '6.93',
      available: true,
      unavailableReason: null,
      combinesOnSameMatch: true,
      player: {
        playerId: 'C29055CB2569',
        name: 'Noussair Mazraoui',
        shortName: 'Mazraoui',
        side: 'away',
        image: 'https://cdn.opticodds.com/player-logos/soccer/382486.png',
      },
    });
    const corners = markets.markets.find((m) => m.key.includes('corners'));
    expect(corners?.combinesOnSameMatch).toBe(false);
    expect(corners?.player).toBeNull();
    const result = markets.markets.find((m) => m.market === 'result');
    expect(result?.line).toBeNull();
    expect(markets.players.length).toBeGreaterThan(0);
    expect(wireStyleKeys(markets)).toEqual([]);
  });

  test('an unknown fixture is a 404', async () => {
    const r = actionRig(server);
    const error = await caught(() =>
      fetchStoryFixtureMarkets(r.ctx, { fixtureId: 'nope' }),
    );
    expect(error).toBeInstanceOf(RequestRejectedError);
    expect((error as RequestRejectedError).status).toBe(404);
    // The service's own code, as sent.
    expect((error as RequestRejectedError).code).toBe('NOT_FOUND');
  });

  test('a fixture id the service would refuse is refused before any request', async () => {
    const r = actionRig(server);
    for (const fixtureId of ['', 'a/b', 'x'.repeat(101), 'a:b']) {
      expect(
        await caught(() => fetchStoryFixtureMarkets(r.ctx, { fixtureId })),
      ).toBeInstanceOf(UserInputError);
    }
    expect(r.backend.requests).toEqual([]);
  });
});

describe('fetchStoryFixturePrices', () => {
  test('one public GET; winner, total and spread per fixture', async () => {
    const r = signedIn();
    const prices = await fetchStoryFixturePrices(r.ctx);
    const request = only(r);
    expect(request.path).toBe('/api/stories/fixtures/prices');
    expect(request.authorization).toBeNull();
    expect(prices.pricedAt).toBe('2026-12-16T17:41:58.284Z');
    expect(prices.truncated).toBe(true);
    const [soccer, basketball, noWinner] = prices.fixtures;
    expect(soccer?.winner.map((p) => p.selection)).toEqual([
      'home',
      'draw',
      'away',
    ]);
    expect(soccer?.winner[0]).toEqual({
      selection: 'home',
      key: 'full:result:home',
      label: 'CD Castellón win',
      odds: '1.725',
      available: true,
      unavailableReason: null,
    });
    expect(soccer?.total?.line).toBe(2.5);
    expect(soccer?.spread).toBeNull();
    expect(basketball?.spread?.line).toBe(-9.5);
    expect(basketball?.spread?.home.key).toBe('full:spread:home:-9.5');
    expect(noWinner?.winner).toEqual([]);
    expect(wireStyleKeys(prices)).toEqual([]);
  });

  test("a fixture with phase 'live' parses: in-game prices pass through", async () => {
    const r = actionRig(server);
    const body = storyFixturePricesAnswer();
    answer(r, {
      ...body,
      fixtures: body.fixtures.map((f) => ({ ...f, phase: 'live' })),
    });
    const prices = await fetchStoryFixturePrices(r.ctx);
    expect(prices.fixtures.map((f) => f.phase)).toEqual([
      'live',
      'live',
      'live',
    ]);
  });

  test('a price the service marks unavailable keeps its reason', async () => {
    const r = actionRig(server);
    const body = storyFixturePricesAnswer();
    const [first, ...rest] = body.fixtures;
    if (first === undefined) throw new Error('no fixture');
    const [home, ...others] = first.result;
    if (home === undefined) throw new Error('no price');
    answer(r, {
      ...body,
      fixtures: [
        {
          ...first,
          result: [
            { ...home, available: false, unavailableReason: 'SETTLED' },
            ...others,
          ],
        },
        ...rest,
      ],
    });
    const prices = await fetchStoryFixturePrices(r.ctx);
    expect(prices.fixtures[0]?.winner[0]?.unavailableReason).toBe('SETTLED');
  });
});

describe('fetchStorySearchResults', () => {
  test('one public GET with the trimmed text; fixtures, players and coins', async () => {
    const r = signedIn();
    const results = await fetchStorySearchResults(r.ctx, {
      query: '  haaland ',
    });
    const request = only(r);
    expect(request.path).toBe('/api/stories/search');
    expect(request.query).toEqual({ q: 'haaland' });
    expect(request.authorization).toBeNull();
    expect(results.fixtures).toHaveLength(2);
    expect(results.fixtures[0]?.closesAt).toBeNull();
    expect(results.fixtures[0]?.fixtureId).toBe('202612172DC83F18');
    expect(results.players[0]).toEqual({
      fixtureId: '202612172DC83F18',
      name: 'Markus Haaland',
    });
    expect(results.coins).toEqual([]);
    expect(wireStyleKeys(results)).toEqual([]);
  });

  test('a text the service would refuse is refused before any request', async () => {
    const r = actionRig(server);
    for (const query of ['a', '   b  ', 'x'.repeat(65)]) {
      expect(
        await caught(() => fetchStorySearchResults(r.ctx, { query })),
      ).toBeInstanceOf(UserInputError);
    }
    expect(r.backend.requests).toEqual([]);
  });
});

describe('listStoryPacks', () => {
  test('one public GET, as one page of packs', async () => {
    const r = signedIn();
    const page = await listStoryPacks(r.ctx).firstPage();
    const request = only(r);
    expect(request.path).toBe('/api/stories/packs');
    expect(request.authorization).toBeNull();
    expect(page.hasMore).toBe(false);
    expect(page.items).toHaveLength(2);
    const [pack] = page.items;
    expect(pack).toMatchObject({
      packId: '2860b0e1-251a-4ca4-b7d5-09e7a8ca5a98',
      name: 'The Anfield Advent',
      capacity: 5,
      seatsLeft: 1,
      soldOutAt: null,
      stake: '10.000000',
      baseOdds: '5.2910',
      odds: '8.0000',
      boost: '0.512',
      payout: '80.000000',
    });
    expect(pack?.picks[0]).toEqual({
      fixtureId: '202612162F7D7C70',
      key: 'full:result:home',
      label: 'Liverpool win',
      fixtureName: 'Liverpool v AFC Bournemouth',
      sport: 'soccer',
      kickoffAt: '2026-12-16T20:00:00.000Z',
      home: {
        id: null,
        name: 'Liverpool',
        shortName: 'LIV',
        logo: 'https://cdn.opticodds.com/team-logos/soccer/4245.png',
      },
      away: {
        id: null,
        name: 'AFC Bournemouth',
        shortName: 'BOU',
        logo: 'https://cdn.opticodds.com/team-logos/soccer/3859.png',
      },
      playerSide: null,
      playerImage: null,
    });
    expect(wireStyleKeys(page.items)).toEqual([]);
  });
});

describe('listStoryWins', () => {
  test('public GETs with the sort, period and page size; pages until hasMore is false', async () => {
    const r = signedIn();
    const wins = await all(
      listStoryWins(r.ctx, { sort: 'payout', period: 'all', pageSize: 3 }),
    );
    expect(r.backend.requests.map((q) => q.query)).toEqual([
      { sort: 'payout', period: 'all', page: '1', pageSize: '3' },
      { sort: 'payout', period: 'all', page: '2', pageSize: '3' },
    ]);
    for (const request of r.backend.requests) {
      expect(request.path).toBe('/api/stories/wins');
      expect(request.authorization).toBeNull();
    }
    expect(wins).toHaveLength(3);
    const [first] = wins;
    expect(first).toMatchObject({
      storyId: STORY_WIN_ID,
      user: {
        username: 'storyfan',
        profileImage: 'https://images.example.com/avatars/storyfan.jpg',
      },
      odds: '45.454545',
      stake: '4.000000',
      payout: '181.810000',
      wonAt: '2026-12-09T21:00:00.000Z',
    });
    expect(first?.legs[0]).toEqual({
      label: 'Real Madrid CF win',
      fixtureName: 'Arsenal v Real Madrid CF',
      sport: 'soccer',
      home: {
        id: null,
        name: 'Arsenal',
        shortName: 'ARS',
        logo: 'https://cdn.opticodds.com/team-logos/soccer/3790.png',
      },
      away: {
        id: null,
        name: 'Real Madrid CF',
        shortName: 'RMA',
        logo: 'https://cdn.opticodds.com/team-logos/soccer/5548.png',
      },
      asset: null,
      result: 'won',
      score: { home: 2, away: 4 },
    });
    expect(wireStyleKeys(wins)).toEqual([]);
  });

  test('without a request, nothing but the page is sent', async () => {
    const r = actionRig(server);
    await listStoryWins(r.ctx).firstPage();
    expect(only(r).query).toEqual({ page: '1' });
  });

  test('a request the service would refuse is refused at once', () => {
    const r = actionRig(server);
    for (const request of [
      { sort: 'biggest' },
      { period: 'month' },
      { pageSize: 51 },
      { pageSize: 0 },
      { page: 2 },
    ]) {
      expect(() => listStoryWins(r.ctx, request as never)).toThrow(
        UserInputError,
      );
    }
    expect(r.backend.requests).toEqual([]);
  });
});

describe('fetchSharedStory', () => {
  test('one public GET of the share id; legs with scores and the live score', async () => {
    const r = signedIn();
    const story = await fetchSharedStory(r.ctx, { shareId: STORY_SHARE_ID });
    const request = only(r);
    expect(request.path).toBe(`/api/stories/shared/${STORY_SHARE_ID}`);
    expect(request.authorization).toBeNull();
    expect(story).toMatchObject({
      shareId: STORY_SHARE_ID,
      status: 'live',
      proposed: false,
      packName: 'The Anfield Advent',
      baseOdds: '5.2910',
      boost: '0.512000',
      odds: '8.0000',
      stake: '10.000000',
      payout: '80.000000',
      resolvedAt: null,
    });
    const [won, playing] = story.legs;
    expect(won).toMatchObject({
      fixtureId: '202612162F7D7C70',
      key: 'full:result:home',
      period: 'full',
      odds: '1.43',
      result: 'won',
      score: { home: 2, away: 0 },
      live: null,
    });
    expect(playing?.live).toEqual({
      home: 1,
      away: 0,
      minute: 63,
      period: '2nd half',
    });
    expect(playing?.score).toBeNull();
    expect(wireStyleKeys(story)).toEqual([]);
  });

  test('an unknown share id is a 404; a malformed one is refused before any request', async () => {
    const r = actionRig(server);
    const error = await caught(() =>
      fetchSharedStory(r.ctx, { shareId: 'zzzzzzzzzz' }),
    );
    expect((error as RequestRejectedError).status).toBe(404);
    // The service's own code, as sent.
    expect((error as RequestRejectedError).code).toBe('NOT_FOUND');
    expect(
      await caught(() => fetchSharedStory(r.ctx, { shareId: 'short' })),
    ).toBeInstanceOf(UserInputError);
    expect(r.backend.requests).toHaveLength(1);
  });
});

describe('fetchStoryQuotePreview', () => {
  test('one public GET; legs as fixtureId:key items joined with commas, the stake as text', async () => {
    const r = signedIn();
    const preview = await fetchStoryQuotePreview(r.ctx, {
      legs: PREVIEW_LEGS,
      stake: 5,
    });
    const request = only(r);
    expect(request.path).toBe('/api/stories/quotes/preview');
    expect(request.query).toEqual({
      legs: '2026121668E8BF2E:full:result:home,2026121669F0BE8A:full:result:home',
      stake: '5',
    });
    expect(request.authorization).toBeNull();
    expect(preview).toEqual({
      odds: '2.5380',
      baseOdds: '2.5380',
      boost: '0',
      capped: false,
      price: '0.394',
      shares: '12.690000',
      payout: '12.690000',
      debit: '4.999860',
      legs: [
        {
          fixtureId: '2026121668E8BF2E',
          key: 'full:result:home',
          label: 'Panathinaikos win',
          odds: '1.217',
        },
        {
          fixtureId: '2026121669F0BE8A',
          key: 'full:result:home',
          label: 'Crystal Palace win',
          odds: '2.09',
        },
      ],
      warnings: [],
      pricedAt: '2026-12-16T17:42:57.822Z',
    });
  });

  test('without a stake: the odds only, and no stake is sent', async () => {
    const r = actionRig(server);
    const preview = await fetchStoryQuotePreview(r.ctx, { legs: PREVIEW_LEGS });
    expect(Object.keys(only(r).query)).toEqual(['legs']);
    expect(preview.price).toBeNull();
    expect(preview.payout).toBeNull();
    expect(preview.debit).toBeNull();
    expect(preview.shares).toBeNull();
  });

  test('a stake string is sent as written', async () => {
    const r = actionRig(server);
    await fetchStoryQuotePreview(r.ctx, { legs: PREVIEW_LEGS, stake: '2.50' });
    expect(only(r).query.stake).toBe('2.50');
  });

  test('a stake with zeros past the cents (as the service writes money) is sent to the cent', async () => {
    const r = actionRig(server);
    await fetchStoryQuotePreview(r.ctx, {
      legs: PREVIEW_LEGS,
      stake: '1.000000',
    });
    await fetchStoryQuotePreview(r.ctx, {
      legs: PREVIEW_LEGS,
      stake: '2.500000',
    });
    expect(r.backend.requests.map((request) => request.query.stake)).toEqual([
      '1.00',
      '2.50',
    ]);
  });

  test('a stake with a sub-cent part other than zero is refused: 1.005000', async () => {
    const r = actionRig(server);
    const error = (await caught(() =>
      fetchStoryQuotePreview(r.ctx, { legs: PREVIEW_LEGS, stake: '1.005000' }),
    )) as UserInputError;
    expect(error).toBeInstanceOf(UserInputError);
    expect(error.code).toBe('invalid_input');
    expect(r.backend.requests).toEqual([]);
  });

  test('legs or a stake the service would refuse are refused before any request', async () => {
    const r = actionRig(server);
    for (const request of [
      { legs: [] },
      { legs: [{ fixtureId: 'a,b', key: 'full:result:home' }] },
      { legs: [{ fixtureId: 'fx', key: 'a,b' }] },
      { legs: [{ fixtureId: 'fx', key: '' }] },
      { legs: [{ fixtureId: 'fx', key: 'k', extra: 1 }] },
      { legs: PREVIEW_LEGS, stake: '1.005' },
      { legs: PREVIEW_LEGS, stake: 0 },
      { legs: PREVIEW_LEGS, stake: '-1' },
      { legs: PREVIEW_LEGS, stake: 'ten' },
    ]) {
      expect(
        await caught(() => fetchStoryQuotePreview(r.ctx, request as never)),
        JSON.stringify(request),
      ).toBeInstanceOf(UserInputError);
    }
    expect(r.backend.requests).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Signed-in reads: sent with the backend key
// ---------------------------------------------------------------------------

describe('listMyStories', () => {
  test('GETs with the key and the filter; pages by page number until the total is reached', async () => {
    const r = signedIn();
    const pages = [];
    for await (const page of listMyStories(r.ctx, {
      status: 'all',
      pageSize: 1,
    })) {
      pages.push(page);
    }
    expect(r.backend.requests.map((q) => q.query)).toEqual([
      { status: 'all', page: '1', pageSize: '1' },
      { status: 'all', page: '2', pageSize: '1' },
    ]);
    for (const request of r.backend.requests) {
      expect(request.path).toBe('/api/stories/mine');
      expect(request.authorization).toBe(`Bearer ${API_KEY}`);
    }
    expect(pages.map((p) => p.hasMore)).toEqual([true, false]);
    const [live, lost] = pages.flatMap((p) => p.items);
    expect(live).toMatchObject({
      quoteId: STORY_QUOTE_ID,
      packId: null,
      packName: null,
      conditionId: STORY_CONDITION_ID,
      status: 'live',
      stake: '5.000000',
      debit: '4.999860',
      payout: '12.690000',
      odds: '2.5380',
      baseOdds: null,
      boost: null,
      closedAt: null,
      tokenIds: {
        yes: '81726354537281928374655463728190283746556473829100',
        no: '81726354537281928374655463728190283746556473829101',
      },
      market: {
        status: 'ACTIVE',
        winningOutcome: null,
        resolution: null,
        refundPayout: null,
      },
      position: {
        yesShares: '12.690000',
        costBasis: '4.999860',
        avgPrice: '0.394000',
        status: 'ACTIVE',
      },
      claim: { claimable: false, claimed: false },
      pnl: { realised: null, unrealised: '5.001750' },
    });
    expect(live?.legs[1]?.home).toEqual({
      id: null,
      name: 'Crystal Palace',
      shortName: null,
      logo: null,
    });
    expect(lost).toMatchObject({
      status: 'lost',
      baseOdds: '3.2000',
      boost: '0.050000',
      market: { winningOutcome: 'no', resolution: 'no' },
      position: null,
      pnl: { realised: '-1.999980', unrealised: null },
    });
    expect(lost?.legs[1]).toMatchObject({
      result: 'void',
      home: null,
      away: null,
      score: null,
    });
    expect(wireStyleKeys([live, lost])).toEqual([]);
  });

  test('without a request, nothing but the page is sent', async () => {
    const r = signedIn();
    const page = await listMyStories(r.ctx).firstPage();
    expect(only(r).query).toEqual({ page: '1' });
    expect(page.items).toHaveLength(2);
    expect(page.hasMore).toBe(false);
  });

  test('a request the service would refuse is refused at once', () => {
    const r = signedIn();
    for (const request of [
      { status: 'won' },
      { pageSize: 201 },
      { pageSize: 0 },
      { page: 1 },
    ]) {
      expect(() => listMyStories(r.ctx, request as never)).toThrow(
        UserInputError,
      );
    }
    expect(r.backend.requests).toEqual([]);
  });

  test('a session that cannot get a key is refused before any request', async () => {
    const r = actionRig(server, { session: 'none' });
    expect(await caught(() => listMyStories(r.ctx).firstPage())).toBeInstanceOf(
      AuthRequiredError,
    );
    expect(r.backend.requests).toEqual([]);
  });
});

describe('fetchStoryBoosts', () => {
  test('one GET with the key; the boosts left and the curve', async () => {
    const r = signedIn();
    const boosts = await fetchStoryBoosts(r.ctx);
    const request = only(r);
    expect(request.path).toBe('/api/stories/boosts');
    expect(request.authorization).toBe(`Bearer ${API_KEY}`);
    expect(boosts).toEqual({
      enabled: true,
      perDay: 3,
      usedToday: 1,
      left: 2,
      budgetExhausted: false,
      resetsAt: '2026-12-17T00:00:00.000Z',
      curve: {
        startsAtOdds: '3',
        flatFromOdds: '30',
        boostAtStart: '0.05',
        boostAtFlat: '0.25',
        maxBoost: '0.25',
        maxBoostAtOdds: '30',
        endsAtOdds: null,
        fullStake: '10.000000',
        stakeCurve: '25.000000',
      },
    });
  });

  test('a service without the curve: curve is null', async () => {
    const r = signedIn();
    r.backend.override = () =>
      Response.json({
        enabled: false,
        perDay: 0,
        usedToday: 0,
        left: 0,
        budgetExhausted: false,
        resetsAt: '2026-12-17T00:00:00.000Z',
      });
    expect((await fetchStoryBoosts(r.ctx)).curve).toBeNull();
  });
});

describe('fetchStoryQuote', () => {
  test('a quote not accepted yet: its state, price and expiry, no story', async () => {
    const r = signedIn();
    const quote = await fetchStoryQuote(r.ctx, { quoteId: QUOTED_QUOTE_ID });
    const request = only(r);
    expect(request.path).toBe(`/api/stories/quotes/${QUOTED_QUOTE_ID}`);
    expect(request.authorization).toBe(`Bearer ${API_KEY}`);
    expect(quote).toEqual({
      quoteId: QUOTED_QUOTE_ID,
      packId: null,
      state: 'QUOTED',
      story: null,
      stake: '5.000000',
      debit: '4.999860',
      payout: '12.690000',
      price: '0.394',
      expiresAt: '2026-12-16T17:51:02.000Z',
      expired: false,
      legs: [
        { fixtureId: '2026121668E8BF2E', key: 'full:result:home' },
        { fixtureId: '2026121669F0BE8A', key: 'full:result:home' },
      ],
    });
  });

  test('an accepted quote: its state and the story', async () => {
    const r = signedIn();
    const quote = await fetchStoryQuote(r.ctx, { quoteId: STORY_QUOTE_ID });
    expect(quote.state).toBe('ACTIVE');
    if (quote.story === null) throw new Error('expected a story');
    expect(quote.failureReason).toBeNull();
    expect(quote.story).toMatchObject({
      quoteId: STORY_QUOTE_ID,
      status: 'live',
      conditionId: STORY_CONDITION_ID,
      odds: '2.5380',
    });
    expect(wireStyleKeys(quote)).toEqual([]);
  });

  test('the id is checked before any request; an upper-case id is sent in lower case', async () => {
    const r = signedIn();
    expect(
      await caught(() => fetchStoryQuote(r.ctx, { quoteId: '0x1234' })),
    ).toBeInstanceOf(UserInputError);
    expect(r.backend.requests).toEqual([]);
    await fetchStoryQuote(r.ctx, {
      quoteId: QUOTED_QUOTE_ID.toUpperCase().replace('0X', '0x'),
    });
    expect(only(r).path).toBe(`/api/stories/quotes/${QUOTED_QUOTE_ID}`);
  });

  test('an unknown quote is a 404', async () => {
    const r = signedIn();
    const error = await caught(() =>
      fetchStoryQuote(r.ctx, { quoteId: `0x${'00'.repeat(32)}` }),
    );
    expect((error as RequestRejectedError).status).toBe(404);
    // The service's own code, as sent.
    expect((error as RequestRejectedError).code).toBe('NOT_FOUND');
  });
});
