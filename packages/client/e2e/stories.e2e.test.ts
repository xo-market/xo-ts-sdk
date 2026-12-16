import { beforeAll, expect, test } from 'vitest';
import { isRejected } from '../src/core/errors';
import type { StoryFixture, StoryFixtureMarkets } from '../src/index';
import { describeLive, live, strictPublicClient } from './setup';

// The Stories reads of the public client against the real mainnet backend, read-only and with
// no credentials, on a client with strict responses: a field the backend adds, drops or types
// differently fails the call. Fixtures come from the open list; nothing is quoted or placed.
// Only GETs are made.

const ODDS = /^\d+(\.\d+)?$/;

describeLive('Live Stories reads on mainnet (strict)', () => {
  const client = strictPublicClient();

  let fixtures: StoryFixture[];
  let detail: StoryFixtureMarkets;

  beforeAll(async () => {
    const page = await live('listStoryFixtures (setup)', () =>
      client.listStoryFixtures().firstPage(),
    );
    fixtures = page.items;
  });

  test('listStoryFixtures and fetchStoryLimits', async () => {
    for (const fixture of fixtures) {
      expect(fixture.fixtureId.length).toBeGreaterThan(0);
      expect(fixture.home.name.length).toBeGreaterThan(0);
      expect(Number.isNaN(Date.parse(fixture.kickoffAt))).toBe(false);
    }
    const limits = await live('fetchStoryLimits', () =>
      client.fetchStoryLimits(),
    );
    expect(limits.minStake).toMatch(ODDS);
    expect(Number(limits.maxStake)).toBeGreaterThan(Number(limits.minStake));
    expect(limits.maxLegs).toBeGreaterThanOrEqual(limits.minLegs);
  });

  test('fetchStoryFixtureMarkets and fetchStoryFixturePrices', async () => {
    if (fixtures.length === 0) {
      return;
    }
    const first = fixtures[0] as StoryFixture;
    detail = await live('fetchStoryFixtureMarkets', () =>
      client.fetchStoryFixtureMarkets({ fixtureId: first.fixtureId }),
    );
    expect(detail.fixtureId).toBe(first.fixtureId);
    for (const market of detail.markets) {
      expect(market.key.length).toBeGreaterThan(0);
      expect(typeof market.available).toBe('boolean');
      if (market.odds !== null) {
        expect(market.odds).toMatch(ODDS);
      }
    }
    const prices = await live('fetchStoryFixturePrices', () =>
      client.fetchStoryFixturePrices(),
    );
    expect(Array.isArray(prices.fixtures)).toBe(true);
    expect(typeof prices.truncated).toBe('boolean');
  });

  test('fetchStorySearchResults finds an open fixture by a team name', async () => {
    if (fixtures.length === 0) {
      return;
    }
    const first = fixtures[0] as StoryFixture;
    const query = first.home.name.slice(0, 8).trim();
    if (query.length < 2) {
      return;
    }
    const results = await live('fetchStorySearchResults', () =>
      client.fetchStorySearchResults({ query }),
    );
    expect(results.fixtures.map((f) => f.fixtureId)).toContain(first.fixtureId);
  });

  test('listStoryPacks and listStoryWins', async () => {
    const packs = await live('listStoryPacks', () =>
      client.listStoryPacks().firstPage(),
    );
    for (const pack of packs.items) {
      expect(pack.packId.length).toBeGreaterThan(0);
      expect(pack.odds).toMatch(ODDS);
      expect(pack.seatsLeft).toBeLessThanOrEqual(pack.capacity);
    }
    for (const sort of ['multiplier', 'payout', 'latest'] as const) {
      const wins = await live(`listStoryWins (${sort})`, () =>
        client.listStoryWins({ sort, pageSize: 5 }).firstPage(),
      );
      for (const win of wins.items) {
        expect(win.payout).toMatch(ODDS);
        expect(win.legs.length).toBeGreaterThan(0);
      }
    }
  });

  test('fetchStoryQuotePreview prices two picks, without a quote', async () => {
    const withPick = fixtures
      .slice(0, 8)
      .map((fixture) => fixture.fixtureId)
      .filter((id) => id !== undefined);
    const legs: Array<{ fixtureId: string; key: string }> = [];
    for (const fixtureId of withPick) {
      const markets = await live('fetchStoryFixtureMarkets (preview)', () =>
        client.fetchStoryFixtureMarkets({ fixtureId }),
      );
      const pick = markets.markets.find(
        (market) => market.available && !market.combinesOnSameMatch,
      );
      if (pick !== undefined) {
        legs.push({ fixtureId, key: pick.key });
      }
      if (legs.length === 2) {
        break;
      }
    }
    if (legs.length < 2) {
      return;
    }
    const preview = await live('fetchStoryQuotePreview', () =>
      client.fetchStoryQuotePreview({ legs, stake: '5' }),
    );
    expect(preview.odds).toMatch(ODDS);
    expect(Array.isArray(preview.warnings)).toBe(true);
  });

  test('an unknown share id and an unknown fixture are 404 rejections', async () => {
    for (const run of [
      () => client.fetchSharedStory({ shareId: 'Zz9Zz9Zz9Z' }),
      () => client.fetchStoryFixtureMarkets({ fixtureId: 'NOSUCHFIXTURE00' }),
    ]) {
      const failure = await live('unknown story id', async () =>
        run().then(
          () => undefined,
          (error: unknown) => error,
        ),
      );
      expect(isRejected(failure, 404)).toBe(true);
    }
  });
});
