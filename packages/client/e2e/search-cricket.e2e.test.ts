import { expect, test } from 'vitest';
import { isRejected } from '../src/core/errors';
import type { CricketMatchFacts } from '../src/index';
import { describeLive, live, strictPublicClient } from './setup';

// The search and the cricket match facts of the public client against the real mainnet
// backend, read-only and with no credentials, on a client with strict responses. Only GETs.

describeLive('Live search and cricket facts on mainnet (strict)', () => {
  const client = strictPublicClient();

  test('listSearchResults answers in every section, and the list ends', async () => {
    const page = await live('listSearchResults', () =>
      client.listSearchResults({ query: 'bitcoin', pageSize: 5 }).firstPage(),
    );
    for (const result of page.items) {
      expect(['event', 'market', 'conviction', 'profile']).toContain(
        result.kind,
      );
    }
    const only = await live('listSearchResults (markets)', () =>
      client
        .listSearchResults({
          query: 'bitcoin',
          sections: ['markets'],
          pageSize: 3,
        })
        .firstPage(),
    );
    for (const result of only.items) {
      expect(['event', 'market']).toContain(result.kind);
    }
  });

  test('fetchCricketMatchFacts reads a listed match, and is a 404 for anything else', async () => {
    const events = await live('listEvents (cricket)', () =>
      client.listEvents({ search: 'cricket', pageSize: 20 }).firstPage(),
    );
    let facts: CricketMatchFacts | undefined;
    for (const event of events.items) {
      try {
        facts = await live('fetchCricketMatchFacts', () =>
          client.fetchCricketMatchFacts({ eventId: event.id }),
        );
        break;
      } catch (error) {
        // An event with no facts yet, or one that is not a match, is a 404.
        if (!isRejected(error, 404)) {
          throw error;
        }
      }
    }
    if (facts === undefined) {
      // No cricket match with facts is listed now.
      return;
    }
    expect(facts.teams.home.name.length).toBeGreaterThan(0);
    expect(facts.teams.away.name.length).toBeGreaterThan(0);
    expect(Array.isArray(facts.innings)).toBe(true);
  });

  test('an event that is no cricket match is a 404 rejection', async () => {
    const events = await live('listEvents', () =>
      client.listEvents({ pageSize: 1 }).firstPage(),
    );
    const [event] = events.items;
    if (event === undefined) {
      return;
    }
    const failure = await client
      .fetchCricketMatchFacts({ eventId: event.id })
      .then(
        () => undefined,
        (error: unknown) => error,
      );
    // The busiest event may itself be cricket; only a rejection must be a 404.
    if (failure !== undefined) {
      expect(isRejected(failure, 404)).toBe(true);
    }
  });
});
