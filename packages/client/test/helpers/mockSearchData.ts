import { http } from 'msw';
import type { SetupServer } from 'msw/node';
import {
  BASE,
  type BackendData,
  badRequest,
  notFound,
  routing,
} from './mockBackendData';

// A fake of the backend's search and cricket match facts routes, for the msw tests. Both are
// public (no guard). Written from the backend's behaviour:
//
// - `GET /search`: `q` is trimmed, one leading `@` dropped, then 2 to 100 characters; `types`
//   is a comma-separated subset of markets, convictions, profiles (all three by default);
//   `page` 1 to 1000, `take` 1 to 50 (12 by default). Each section pages on its own, with the
//   same page and take; a section left out of `types` comes back empty. Anything else is a 400.
// - `GET /v1/events/:eventId/cricket-match-facts`: a UUID or a 400; the snapshot under `data`,
//   or 404 `Cricket match facts not found` when there is none (any other event, known or not).
//
// The rows are live mainnet answers (16 December 2026). The played-match snapshot is built from
// the backend's payload type: no cricket match on mainnet had innings that day.

/** The search sections, in the order the backend answers them. */
const SECTIONS = ['markets', 'convictions', 'profiles'] as const;

/** An event row of the markets section, live (`q=india`). */
export function searchEventRow(): Record<string, unknown> {
  return {
    kind: 'event',
    event: {
      id: '5c726ffa-5c58-47fb-a65e-9e0732b0550e',
      slug: 'indiana-pacers-vs-golden-state-warriors-519888',
      title: 'Indiana Pacers vs. Golden State Warriors',
      imageUrl:
        'https://market-images-623756711122.s3.eu-west-1.amazonaws.com/4181d9b8-5797-48b5-8647-7ee99acc5ba2.png',
    },
    marketCount: 1,
    matchedLineCount: 1,
    matchedLines: [
      {
        id: '0xd7b4c198399dd2e7b31a973f96e28d4f19989b7a8cef171951d40856c857b45c',
        slug: 'indiana-pacers-vs-golden-state-warriors-6570',
        title: 'Indiana Pacers vs. Golden State Warriors',
        groupTitle: 'Indiana Pacers vs. Golden State Warriors',
        eventSortOrder: 0,
        subEventSlug: 'game-winner',
        status: 'ACTIVE',
      },
    ],
    totalVolumeInUSD: '0.00',
    status: 'ACTIVE',
  };
}

/** A standalone market row of the markets section, live (`q=bitcoin`): an AMM market. */
export function searchMarketRow(): Record<string, unknown> {
  return {
    kind: 'market',
    market: {
      id: '0x46776471EdbC5FA94018057D15784826319b9562',
      slug: 'will-bitcoin-to-cross-100000-usd-again-in-2026-9336',
      title: 'Will Bitcoin to cross $100,000 USD again in 2026?',
      status: 'ACTIVE',
      imageUrl:
        'https://storage.googleapis.com/market-image-mainnet/8ae1e86a-73d1-415c-b1f5-71669d753e40.png',
      totalVolumeInUSD: '30636.95',
    },
  };
}

/** The convictions section, live (`q=bitcoin`). */
export function searchConvictionRows(): Array<Record<string, unknown>> {
  return [
    {
      id: 'c3e94a12-d593-4626-ba19-08f79dd87604',
      slug: 'will-bitcoin-break-its-all-time-high-again-by-octo-8497',
      title: 'Will Bitcoin break its all-time high again by October 28, 2028?',
      imageUrl:
        'https://market-images-623756711122.s3.eu-west-1.amazonaws.com/compressed/870f5fd8-6dc4-4b8d-8cc7-10f2403c2b2d.webp',
      status: 'ACTIVE',
      totalVolumeInUSD: '265.25',
      creator: {
        username: 'AliHabbabeh',
        profilePictureUrl:
          'https://pbs.twimg.com/profile_images/1918928733274009600/Zxzwo-l-_normal.jpg',
      },
    },
    {
      id: '7eba856a-fa70-4e9f-b3c2-2ff2cf90cd89',
      slug: 'will-bitcoin-hit-100000-by-the-end-of-2026-5495',
      title: 'Will Bitcoin hit $100,000 by the end of 2026?',
      imageUrl:
        'https://storage.googleapis.com/market-image-mainnet/compressed/aaf69733-241d-4010-a449-780a5602de22.webp',
      status: 'ACTIVE',
      totalVolumeInUSD: '103.88',
      creator: null,
    },
  ];
}

/** The profiles section: two live rows (`q=bitcoin`) and three more, for paging. */
export function searchProfileRows(): Array<Record<string, unknown>> {
  return [
    {
      id: '3487',
      username: 'BitcoinXinc',
      name: null,
      profilePictureUrl:
        'https://pbs.twimg.com/profile_images/1291988131281899520/yn3UZqf3_normal.jpg',
    },
    {
      id: '9103',
      username: 'bitcoinking100',
      name: null,
      profilePictureUrl:
        'https://pbs.twimg.com/profile_images/1734681433350737920/MXwrn18v_normal.jpg',
    },
    {
      id: '9104',
      username: 'bitcoin_3',
      name: 'Three',
      profilePictureUrl: null,
    },
    { id: '9105', username: 'bitcoin_4', name: null, profilePictureUrl: null },
    { id: '9106', username: 'bitcoin_5', name: null, profilePictureUrl: null },
  ];
}

/** The search text the fake answers with rows; any other text matches nothing. */
export const SEARCH_QUERY = 'bitcoin';
/** A text of 5 characters or more that matches nothing: the markets section suggests instead. */
export const SUGGESTED_QUERY = 'bitcoinzz';

/** A live answer to `GET /search?q=bitcoin&take=2`, with the event row added to markets. */
export function searchAnswerFixture(): Record<string, unknown> {
  return {
    data: {
      markets: [searchEventRow(), searchMarketRow()],
      convictions: searchConvictionRows(),
      profiles: searchProfileRows().slice(0, 2),
    },
    meta: {
      markets: { page: 1, take: 2, hasNextPage: false, suggested: false },
      convictions: { page: 1, take: 2, hasNextPage: true, suggested: false },
      profiles: { page: 1, take: 2, hasNextPage: true, suggested: false },
    },
  };
}

/** A cricket match that has not started, live (Big Bash League). */
export const CRICKET_EVENT_ID = 'b60af58c-e6cf-415c-ad21-c8ad53c396b8';
/** A cricket match in play, with innings: built from the backend's payload type. */
export const CRICKET_PLAYED_EVENT_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

/** The live answer for {@link CRICKET_EVENT_ID}, `data` and all. */
export function cricketFactsFixture(): Record<string, unknown> {
  return {
    data: {
      seq: 1,
      note: null,
      toss: null,
      type: 'cricket_match_facts',
      round: '6th Match',
      teams: {
        away: {
          id: '53',
          name: 'Sydney Sixers',
          logoUrl: 'https://cdn.sportmonks.com/images/cricket/teams/21/53.png',
        },
        home: {
          id: '54',
          name: 'Sydney Thunder',
          logoUrl: 'https://cdn.sportmonks.com/images/cricket/teams/22/54.png',
        },
      },
      venue: null,
      format: 'ODI',
      season: '1836',
      status: 'NS',
      eventId: CRICKET_EVENT_ID,
      innings: [],
      lineups: { away: [], home: [] },
      version: 1,
      provider: 'sportmonks-cricket',
      schedule: { startingAt: '2026-12-19T08:15:00.000000Z' },
      fixtureId: 70802,
      updatedAt: '2026-12-16T07:31:31.819Z',
      competition: 'Big Bash League',
      playerImages: {},
      playerOfMatch: null,
    },
  };
}

/** A match in play for {@link CRICKET_PLAYED_EVENT_ID}, every field of the payload type set. */
export function cricketPlayedFixture(): Record<string, unknown> {
  return {
    data: {
      type: 'cricket_match_facts',
      version: 1,
      eventId: CRICKET_PLAYED_EVENT_ID,
      fixtureId: 100,
      provider: 'sportmonks-cricket',
      updatedAt: '2026-11-10T10:00:00.000Z',
      seq: 7,
      status: '1st Innings',
      note: null,
      format: 'ODI',
      competition: 'IPL',
      venue: 'Wankhede',
      toss: 'India won the toss and elected to batting',
      playerOfMatch: null,
      season: '20',
      round: null,
      schedule: { startingAt: '2026-11-10T08:00:00.000Z' },
      teams: {
        home: { id: '1', name: 'India', logoUrl: null },
        away: { id: '2', name: 'Australia', logoUrl: null },
      },
      lineups: { home: ['Rohit Sharma'], away: ['David Warner'] },
      innings: [
        {
          id: '11',
          label: 'India 1st innings',
          teamId: '1',
          batting: [
            {
              id: '501',
              name: 'Rohit Sharma',
              type: 'batting',
              status: 'not out',
              runs: '45',
              balls: '30',
              fours: '4',
              sixes: '2',
              overs: null,
              maidens: null,
              wickets: null,
              strikeRate: '150.00',
              economy: null,
            },
          ],
          bowling: [
            {
              id: '601',
              name: 'Pat Cummins',
              type: 'bowling',
              status: null,
              runs: '28',
              balls: null,
              fours: null,
              sixes: null,
              overs: '3.0',
              maidens: '0',
              wickets: '1',
              strikeRate: null,
              economy: '9.33',
            },
          ],
          wickets: [
            {
              id: '701',
              score: '62-1',
              over: '7.2',
              bowler: 'Pat Cummins',
              batter: 'Shubman Gill',
            },
          ],
          extras: {
            runs: '5',
            text: 'b 1, lb 2, w 2',
            total: '67',
            overs: '8.0',
          },
        },
      ],
      playerImages: { 'Rohit Sharma': 'https://example.com/rohit.png' },
    },
  };
}

/** The backend's `q` rule: trimmed, one leading `@` dropped, then 2 to 100 characters. */
function normalisedQuery(q: string): string {
  return q.trim().replace(/^@/, '').trim();
}

function wholeIn(value: string, min: number, max: number): boolean {
  const n = Number(value);
  return /^\d+$/.test(value) && n >= min && n <= max;
}

/** Installs the search and cricket handlers on `server`, recording into `backend`. */
export function installSearchData(
  server: SetupServer,
  backend: BackendData,
): void {
  const { route } = routing(backend);
  server.use(
    http.get(
      `${BASE}/search`,
      route(({ request }) => {
        const { q, types, page = '1', take = '12', ...rest } = request.query;
        const problems = Object.keys(rest).map(
          (key) => `property ${key} should not exist`,
        );
        const text = normalisedQuery(q ?? '');
        if (text.length < 2) problems.push('q must be at least 2 characters');
        if (text.length > 100)
          problems.push('q must be at most 100 characters');
        const asked =
          types === undefined
            ? [...SECTIONS]
            : types.split(',').map((part) => part.trim());
        if (
          asked.some((type) => !(SECTIONS as readonly string[]).includes(type))
        ) {
          problems.push(
            'types must be a comma-separated list of: markets, convictions, profiles',
          );
        }
        if (!wholeIn(page, 1, 1000))
          problems.push('page must not be greater than 1000');
        if (!wholeIn(take, 1, 50))
          problems.push('take must not be greater than 50');
        if (problems.length > 0) return badRequest(request.path, problems);
        const pageNumber = Number(page);
        const size = Number(take);
        const matches = text.toLowerCase() === SEARCH_QUERY;
        const suggest = text.toLowerCase() === SUGGESTED_QUERY;
        const rows: Record<(typeof SECTIONS)[number], unknown[]> = {
          markets: matches
            ? [searchEventRow(), searchMarketRow()]
            : suggest
              ? [searchMarketRow()]
              : [],
          convictions: matches ? searchConvictionRows() : [],
          profiles: matches ? searchProfileRows() : [],
        };
        const data: Record<string, unknown[]> = {};
        const meta: Record<string, unknown> = {};
        for (const section of SECTIONS) {
          const all = asked.includes(section) ? rows[section] : [];
          const suggested =
            suggest && section === 'markets' && asked.includes(section);
          data[section] = suggested
            ? pageNumber === 1
              ? all
              : []
            : all.slice((pageNumber - 1) * size, pageNumber * size);
          meta[section] = {
            page: pageNumber,
            take: size,
            hasNextPage: !suggested && pageNumber * size < all.length,
            suggested,
          };
        }
        return { data, meta };
      }),
    ),
    http.get(
      `${BASE}/v1/events/:eventId/cricket-match-facts`,
      route(({ request, params }) => {
        const eventId = params.eventId ?? '';
        if (
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            eventId,
          )
        ) {
          return badRequest(
            request.path,
            'Validation failed (uuid is expected)',
          );
        }
        if (eventId === CRICKET_EVENT_ID) return cricketFactsFixture();
        if (eventId === CRICKET_PLAYED_EVENT_ID) return cricketPlayedFixture();
        return notFound(request.path, 'Cricket match facts not found');
      }),
    ),
  );
}
