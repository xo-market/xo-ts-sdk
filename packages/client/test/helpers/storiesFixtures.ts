import { HttpResponse, http } from 'msw';
import type { SetupServer } from 'msw/node';
import type {
  SharedStoryWire,
  StoryBoostsWire,
  StoryFixtureMarketsWire,
  StoryFixturePricesWire,
  StoryFixturesWire,
  StoryListWire,
  StoryPacksWire,
  StoryQuoteCreatedWire,
  StoryQuotePreviewWire,
  StoryQuoteWire,
  StorySearchWire,
  StoryWinsPageWire,
  StoryWire,
} from '../../src/stories/wire';
import { BASE, type BackendData, routing } from './mockBackendData';

// A fake of the backend's Stories routes, for the msw tests. The public ones answer anyone; the
// signed-in ones (`/stories/mine`, `/stories/boosts`, `/stories/quotes/:id`) need a key the
// fake accepts. Errors come out as the Stories service writes them: `{ error: { code, message } }`.
//
// The public answers are live mainnet answers (16 December 2026), cut down where a list was
// long. Their match data is kept as served: fixture, market, team, player, condition and pack
// ids and the logo URLs. Per-user ids are synthetic: no story, share or quote id, username,
// picture, wallet, stake or time of a real user is in this file. A shared story was not found on mainnet, and the signed-in answers
// need an account, so those are built from the service's presenters (its user story, shared
// story, boosts and quote answers, joined with the backend's on-chain view of a story).

/** The id of the first story of the fake wins feed: synthetic, like every per-user id here. */
export const STORY_WIN_ID = '00000000-0000-4000-8000-0000000000b1';

/** The fixture whose markets the fake lists (Arsenal v Manchester United). */
export const STORY_FIXTURE_ID = '202612192C381E1A';
/** The share id the fake knows. */
export const STORY_SHARE_ID = 'aZ3kQ9xT0b';
/** The quote the fake holds a placed story for. */
export const STORY_QUOTE_ID = `0x${'5c'.repeat(32)}`;
/** A quote the fake holds as quoted, not accepted yet. */
export const QUOTED_QUOTE_ID = `0x${'7e'.repeat(32)}`;
/** The market of the placed story. */
export const STORY_CONDITION_ID = `0x${'3b'.repeat(32)}`;
/** The first featured pack of the packs answer: XO's own product data, as served. */
export const STORY_PACK_ID = '2860b0e1-251a-4ca4-b7d5-09e7a8ca5a98';
/** The legs the live preview priced. */
export const PREVIEW_LEGS = [
  { fixtureId: '2026121668E8BF2E', key: 'full:result:home' },
  { fixtureId: '2026121669F0BE8A', key: 'full:result:home' },
];

/** GET /stories/fixtures: three of the 323 fixtures listed (a soccer, a basketball and a cricket one), with the limits as sent. */
export function storyFixturesAnswer(): StoryFixturesWire {
  return {
    closeLeadMinutes: 5,
    windowDays: 30,
    limits: {
      minStake: '1.000000',
      maxStake: '100.000000',
      minConditions: 2,
      maxConditions: 10,
      minOdds: '1',
      maxOdds: '200',
      maxReturn: '10000.000000',
    },
    sameGameSports: ['soccer', 'basketball', 'american_football'],
    fixtures: [
      {
        id: '20261216274950E3',
        league: 'spain_-_copa_del_rey',
        sport: 'soccer',
        homeTeam: 'CD Castellón',
        awayTeam: 'Albacete Balompié',
        kickoffAt: '2026-12-16T18:00:00.000Z',
        closesAt: '2026-12-16T17:55:00.000Z',
        home: {
          id: 'E154E6582748',
          name: 'CD Castellón',
          shortName: 'CAS',
          logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5282.png',
        },
        away: {
          id: '8C6652F95640',
          name: 'Albacete Balompié',
          shortName: 'ALB',
          logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5279.png',
        },
        leagueName: 'Spain - Copa del Rey',
      },
      {
        id: '2026121668E8BF2E',
        league: 'euroleague',
        sport: 'basketball',
        homeTeam: 'Panathinaikos',
        awayTeam: 'Crvena Zvezda',
        kickoffAt: '2026-12-16T19:15:00.000Z',
        closesAt: '2026-12-16T19:10:00.000Z',
        home: {
          id: '6F9DFC0F5264',
          name: 'Panathinaikos',
          shortName: 'PAN',
          logoUrl: 'https://cdn.opticodds.com/team-logos/basketball/14222.png',
        },
        away: {
          id: '1D7A1BDC4455',
          name: 'Crvena Zvezda',
          shortName: 'CZV',
          logoUrl: 'https://cdn.opticodds.com/team-logos/basketball/14216.png',
        },
        leagueName: 'Euroleague',
      },
      {
        id: '2026121743FFF8DD',
        league: 'international_-_test_matches',
        sport: 'cricket',
        homeTeam: 'South Africa',
        awayTeam: 'England',
        kickoffAt: '2026-12-17T08:00:00.000Z',
        closesAt: '2026-12-17T07:55:00.000Z',
        home: {
          id: 'EE714CA68A52A9FE',
          name: 'South Africa',
          shortName: '',
          logoUrl: 'https://cdn.opticodds.com/team-logos/cricket/19517.png',
        },
        away: {
          id: '8F688DCCD7F50A34',
          name: 'England',
          shortName: '',
          logoUrl: 'https://cdn.opticodds.com/team-logos/cricket/19513.png',
        },
        leagueName: 'International - Test Matches · 1st Test',
      },
    ],
  };
}

/** GET /stories/fixtures/prices: three of the 289 fixtures priced (winner and total; winner, total and spread; a fixture with no winner prices). */
export function storyFixturePricesAnswer(): StoryFixturePricesWire {
  return {
    fixtures: [
      {
        fixtureId: '20261216274950E3',
        phase: 'pre',
        result: [
          {
            selection: 'home',
            key: 'full:result:home',
            label: 'CD Castellón win',
            price: '1.725',
            available: true,
          },
          {
            selection: 'draw',
            key: 'full:result:draw',
            label: 'A draw',
            price: '3.96',
            available: true,
          },
          {
            selection: 'away',
            key: 'full:result:away',
            label: 'Albacete Balompié win',
            price: '4.34',
            available: true,
          },
        ],
        total: {
          line: 2.5,
          over: {
            key: 'full:goals:match:over:2.5',
            label: '3+ total goals',
            price: '1.578',
            available: true,
          },
          under: {
            key: 'full:goals:match:under:2.5',
            label: '0–2 total goals',
            price: '2.32',
            available: true,
          },
        },
      },
      {
        fixtureId: '2026121668E8BF2E',
        phase: 'pre',
        result: [
          {
            selection: 'home',
            key: 'full:result:home',
            label: 'Panathinaikos win',
            price: '1.217',
            available: true,
          },
          {
            selection: 'away',
            key: 'full:result:away',
            label: 'Crvena Zvezda win',
            price: '4.22',
            available: true,
          },
        ],
        total: {
          line: 169.5,
          over: {
            key: 'full:points:match:over:169.5',
            label: '170+ total points',
            price: '1.952',
            available: true,
          },
          under: {
            key: 'full:points:match:under:169.5',
            label: '0–169 total points',
            price: '1.901',
            available: true,
          },
        },
        spread: {
          line: -9.5,
          home: {
            key: 'full:spread:home:-9.5',
            label: 'Panathinaikos -9.5',
            price: '1.917',
            available: true,
          },
          away: {
            key: 'full:spread:away:9.5',
            label: 'Crvena Zvezda +9.5',
            price: '1.885',
            available: true,
          },
        },
      },
      {
        fixtureId: '2026121762558CEC',
        phase: 'pre',
        result: [],
        total: {
          line: 148.5,
          over: {
            key: 'full:points:match:over:148.5',
            label: '149+ total points',
            price: '1.952',
            available: true,
          },
          under: {
            key: 'full:points:match:under:148.5',
            label: '0–148 total points',
            price: '1.87',
            available: true,
          },
        },
      },
    ],
    pricedAt: '2026-12-16T17:41:58.284Z',
    truncated: true,
  };
}

/** GET /stories/fixtures/:id/markets for Arsenal v Manchester United: one condition of each kind (6 of 429), and the players they name. */
export function storyFixtureMarketsAnswer(): StoryFixtureMarketsWire {
  return {
    fixtureId: '202612192C381E1A',
    home: {
      id: '48B92509529C',
      name: 'Arsenal',
      shortName: 'ARS',
      logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3790.png',
    },
    away: {
      id: 'AF8DDBC0795A',
      name: 'Manchester United',
      shortName: 'MUN',
      logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3792.png',
    },
    league: 'England - Premier League',
    conditions: [
      {
        key: 'full:prop:shots:player:C29055CB2569:over:0.5',
        condition: {
          market: 'prop',
          metric: 'shots',
          period: 'full',
          scope: 'player',
          direction: 'over',
          line: 0.5,
          playerId: 'C29055CB2569',
        },
        label: 'at least 1 shots on target (Noussair Mazraoui)',
        indicativePrice: '6.93',
        player: {
          id: 'C29055CB2569',
          name: 'Noussair Mazraoui',
          shortName: 'Mazraoui',
          teamSide: 'away',
          imageUrl: 'https://cdn.opticodds.com/player-logos/soccer/382486.png',
        },
        available: true,
      },
      {
        key: 'full:prop:corners:match::over:12.5',
        condition: {
          market: 'prop',
          metric: 'corners',
          period: 'full',
          scope: 'match',
          direction: 'over',
          line: 12.5,
        },
        label: 'at least 13 corners',
        indicativePrice: '3.55',
        sameGameCombinable: false,
        available: true,
      },
      {
        key: 'full:scorer:300E79598FC3',
        condition: {
          market: 'scorer',
          period: 'full',
          playerId: '300E79598FC3',
        },
        label: 'José Diogo Dalot Teixeira scores',
        indicativePrice: '21.54',
        player: {
          id: '300E79598FC3',
          name: 'José Diogo Dalot Teixeira',
          shortName: 'Dalot Teixeira',
          teamSide: 'away',
          imageUrl: 'https://cdn.opticodds.com/player-logos/soccer/390834.png',
        },
        available: true,
      },
      {
        key: 'full:goals:home:under:5.5',
        condition: {
          market: 'goals',
          period: 'full',
          scope: 'home',
          direction: 'under',
          line: 5.5,
        },
        label: '0–5 Arsenal goals',
        indicativePrice: '1.013',
        available: true,
      },
      {
        key: 'first:result:away',
        condition: {
          market: 'result',
          period: 'first',
          selection: 'away',
        },
        label: 'Manchester United lead at half-time',
        indicativePrice: '6.07',
        available: true,
      },
      {
        key: 'full:btts:no',
        condition: {
          market: 'btts',
          period: 'full',
          selection: 'no',
        },
        label: 'At least one team does not score',
        indicativePrice: '2.08',
        available: true,
      },
    ],
    players: [
      {
        id: 'C29055CB2569',
        name: 'Noussair Mazraoui',
        shortName: 'Mazraoui',
        teamSide: 'away',
        imageUrl: 'https://cdn.opticodds.com/player-logos/soccer/382486.png',
      },
      {
        id: '300E79598FC3',
        name: 'José Diogo Dalot Teixeira',
        shortName: 'Dalot Teixeira',
        teamSide: 'away',
        imageUrl: 'https://cdn.opticodds.com/player-logos/soccer/390834.png',
      },
    ],
  };
}

/** GET /stories/search?q=haaland: the first two fixtures, and the players on them. */
export function storySearchAnswer(): StorySearchWire {
  return {
    fixtures: [
      {
        fixtureId: '202612172DC83F18',
        sport: 'soccer',
        league: 'uefa_-_europa_conference_league',
        leagueName: 'UEFA - Europa Conference League',
        home: {
          id: 'CB9CF2418928',
          name: 'KAA Gent',
          shortName: 'GNT',
          logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3009.png',
        },
        away: {
          id: '93F734EE23F9',
          name: 'SK Brann',
          shortName: 'BRA',
          logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/6037.png',
        },
        kickoffAt: '2026-12-17T20:00:00.000Z',
      },
      {
        fixtureId: '20261219EFA063C3',
        sport: 'soccer',
        league: 'england_-_premier_league',
        leagueName: 'England - Premier League',
        home: {
          id: 'E69E55FFCF65',
          name: 'Manchester City',
          shortName: 'MCI',
          logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3791.png',
        },
        away: {
          id: '8CCE04981270F895',
          name: 'Hull City',
          shortName: 'HUL',
          logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3768.png',
        },
        kickoffAt: '2026-12-19T15:00:00.000Z',
      },
    ],
    coins: [],
    players: [
      {
        fixtureId: '202612172DC83F18',
        name: 'Markus Haaland',
      },
      {
        fixtureId: '20261219EFA063C3',
        name: 'Erling Haaland',
      },
    ],
  };
}

/** GET /stories/packs: the whole answer. */
export function storyPacksAnswer(): StoryPacksWire {
  return {
    packs: [
      {
        id: STORY_PACK_ID,
        name: 'The Anfield Advent',
        picks: [
          {
            key: 'full:result:home',
            away: {
              name: 'AFC Bournemouth',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3859.png',
              shortName: 'BOU',
            },
            home: {
              name: 'Liverpool',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4245.png',
              shortName: 'LIV',
            },
            label: 'Liverpool win',
            category: 'soccer',
            fixtureId: '202612162F7D7C70',
            kickoffAt: '2026-12-16T20:00:00.000Z',
            fixtureName: 'Liverpool v AFC Bournemouth',
          },
          {
            key: 'full:result:away',
            away: {
              name: 'Liverpool',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4245.png',
              shortName: 'LIV',
            },
            home: {
              name: 'Hull City',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3768.png',
              shortName: 'HUL',
            },
            label: 'Liverpool win',
            category: 'soccer',
            fixtureId: '2026122637FF6C37',
            kickoffAt: '2026-12-26T17:30:00.000Z',
            fixtureName: 'Hull City v Liverpool',
          },
          {
            key: 'full:result:home',
            away: {
              name: 'Tottenham Hotspur',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4473.png',
              shortName: 'TOT',
            },
            home: {
              name: 'Liverpool',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4245.png',
              shortName: 'LIV',
            },
            label: 'Liverpool win',
            category: 'soccer',
            fixtureId: '202612192BACDD88',
            kickoffAt: '2026-12-19T17:30:00.000Z',
            fixtureName: 'Liverpool v Tottenham Hotspur',
          },
        ],
        startsAt: '2026-12-15T09:30:00.000Z',
        endsAt: '2026-12-16T19:55:00.000Z',
        capacity: 5,
        seatsLeft: 1,
        soldOutAt: null,
        firstKickoffAt: '2026-12-16T20:00:00.000Z',
        stake: '10.000000',
        baseOdds: '5.2910',
        oddsShown: '8.0000',
        boost: '0.512',
        payout: '80.000000',
        pricedAt: '2026-12-16T17:42:06.192Z',
      },
      {
        id: 'c627ce2a-782e-4316-af17-496f6e9bedbc',
        name: 'Goals Galore',
        picks: [
          {
            key: 'full:goals:match:over:2.5',
            away: {
              name: 'AFC Bournemouth',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3859.png',
              shortName: 'BOU',
            },
            home: {
              name: 'Liverpool',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4245.png',
              shortName: 'LIV',
            },
            label: '3+ total goals',
            category: 'soccer',
            fixtureId: '202612162F7D7C70',
            kickoffAt: '2026-12-16T20:00:00.000Z',
            fixtureName: 'Liverpool v AFC Bournemouth',
          },
          {
            key: 'full:btts:yes',
            away: {
              name: 'ACF Fiorentina',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5483.png',
              shortName: 'FIO',
            },
            home: {
              name: 'SSC Napoli',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5495.png',
              shortName: 'NAP',
            },
            label: 'Both teams score',
            category: 'soccer',
            fixtureId: '202612167B6BD3B4',
            kickoffAt: '2026-12-16T20:00:00.000Z',
            fixtureName: 'SSC Napoli v ACF Fiorentina',
          },
          {
            key: 'full:goals:match:over:2.5',
            away: {
              name: 'Club Atlético de Madrid',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5539.png',
              shortName: 'ATM',
            },
            home: {
              name: 'Arosa SC',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/6301.png',
              shortName: 'ARO',
            },
            label: '3+ total goals',
            category: 'soccer',
            fixtureId: '2026121663D03C46',
            kickoffAt: '2026-12-16T20:00:00.000Z',
            fixtureName: 'Arosa SC v Club Atlético de Madrid',
          },
        ],
        startsAt: '2026-12-15T09:30:00.000Z',
        endsAt: '2026-12-16T19:55:00.000Z',
        capacity: 10,
        seatsLeft: 3,
        soldOutAt: null,
        firstKickoffAt: '2026-12-16T20:00:00.000Z',
        stake: '10.000000',
        baseOdds: '2.9850',
        oddsShown: '5.0000',
        boost: '0.675',
        payout: '50.000000',
        pricedAt: '2026-12-16T17:42:06.207Z',
      },
    ],
  };
}

/**
 * GET /stories/wins?pageSize=3: the shape of the first two rows. Each row is a real person's
 * story, so everything tied to them is synthetic: the story ids, the usernames and pictures,
 * the stakes, payouts and times. The legs (public match data) are as served.
 */
export function storyWinsAnswer(): StoryWinsPageWire {
  return {
    items: [
      {
        storyId: STORY_WIN_ID,
        user: {
          username: 'storyfan',
          avatarUrl: 'https://images.example.com/avatars/storyfan.jpg',
        },
        odds: '45.454545',
        stake: '4.000000',
        payout: '181.810000',
        wonAt: '2026-12-09T21:00:00.000Z',
        legs: [
          {
            label: 'Real Madrid CF win',
            fixtureName: 'Arsenal v Real Madrid CF',
            category: 'soccer',
            result: 'won',
            home: {
              name: 'Arsenal',
              shortName: 'ARS',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3790.png',
            },
            away: {
              name: 'Real Madrid CF',
              shortName: 'RMA',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5548.png',
            },
            score: {
              home: 2,
              away: 4,
            },
          },
          {
            label: 'FC Porto win',
            fixtureName: 'Liverpool v FC Porto',
            category: 'soccer',
            result: 'won',
            home: {
              name: 'Liverpool',
              shortName: 'LIV',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4245.png',
            },
            away: {
              name: 'FC Porto',
              shortName: 'POR',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4965.png',
            },
            score: {
              home: 1,
              away: 2,
            },
          },
          {
            label: 'BV Borussia 09 Dortmund win',
            fixtureName: 'BV Borussia 09 Dortmund v FC Internazionale Milano',
            category: 'soccer',
            result: 'won',
            home: {
              name: 'BV Borussia 09 Dortmund',
              shortName: 'BVB',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5428.png',
            },
            away: {
              name: 'FC Internazionale Milano',
              shortName: 'INT',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5491.png',
            },
            score: {
              home: 2,
              away: 1,
            },
          },
        ],
      },
      {
        storyId: '00000000-0000-4000-8000-0000000000b2',
        user: {
          username: 'parlaypro',
          avatarUrl: 'https://images.example.com/avatars/parlaypro.jpg',
        },
        odds: '45.454545',
        stake: '6.000000',
        payout: '272.720000',
        wonAt: '2026-12-09T20:30:00.000Z',
        legs: [
          {
            label: 'Real Madrid CF win',
            fixtureName: 'Arsenal v Real Madrid CF',
            category: 'soccer',
            result: 'won',
            home: {
              name: 'Arsenal',
              shortName: 'ARS',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3790.png',
            },
            away: {
              name: 'Real Madrid CF',
              shortName: 'RMA',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5548.png',
            },
            score: {
              home: 2,
              away: 4,
            },
          },
          {
            label: 'FC Porto win',
            fixtureName: 'Liverpool v FC Porto',
            category: 'soccer',
            result: 'won',
            home: {
              name: 'Liverpool',
              shortName: 'LIV',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4245.png',
            },
            away: {
              name: 'FC Porto',
              shortName: 'POR',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4965.png',
            },
            score: {
              home: 1,
              away: 2,
            },
          },
          {
            label: 'BV Borussia 09 Dortmund win',
            fixtureName: 'BV Borussia 09 Dortmund v FC Internazionale Milano',
            category: 'soccer',
            result: 'won',
            home: {
              name: 'BV Borussia 09 Dortmund',
              shortName: 'BVB',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5428.png',
            },
            away: {
              name: 'FC Internazionale Milano',
              shortName: 'INT',
              logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/5491.png',
            },
            score: {
              home: 2,
              away: 1,
            },
          },
        ],
      },
    ],
    page: 1,
    pageSize: 3,
    hasMore: true,
  };
}

/** GET /stories/quotes/preview with two legs and `stake=5`: the whole answer. */
export function storyQuotePreviewAnswer(): StoryQuotePreviewWire {
  return {
    indicative: true,
    oddsShown: '2.5380',
    baseOdds: '2.5380',
    capped: false,
    boost: '0',
    legs: [
      {
        fixtureId: '2026121668E8BF2E',
        conditionKey: 'full:result:home',
        odds: '1.217',
        label: 'Panathinaikos win',
      },
      {
        fixtureId: '2026121669F0BE8A',
        conditionKey: 'full:result:home',
        odds: '2.09',
        label: 'Crystal Palace win',
      },
    ],
    warnings: [],
    pricedAt: '2026-12-16T17:42:57.822Z',
    price: '0.394',
    shares: '12.690000',
    payout: '12.690000',
    debit: '4.999860',
  };
}

/** GET /stories/quotes/preview with the same two legs and no stake: the whole answer. */
export function storyQuotePreviewOddsAnswer(): StoryQuotePreviewWire {
  return {
    indicative: true,
    oddsShown: '2.5380',
    baseOdds: '2.5380',
    capped: false,
    boost: '0',
    legs: [
      {
        fixtureId: '2026121668E8BF2E',
        conditionKey: 'full:result:home',
        odds: '1.217',
        label: 'Panathinaikos win',
      },
      {
        fixtureId: '2026121669F0BE8A',
        conditionKey: 'full:result:home',
        odds: '2.09',
        label: 'Crystal Palace win',
      },
    ],
    warnings: [],
    pricedAt: '2026-12-16T17:42:57.822Z',
  };
}

const LIVERPOOL = {
  name: 'Liverpool',
  shortName: 'LIV',
  logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4245.png',
};
const BOURNEMOUTH = {
  name: 'AFC Bournemouth',
  shortName: 'BOU',
  logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/3859.png',
};
const TOTTENHAM = {
  name: 'Tottenham Hotspur',
  shortName: 'TOT',
  logoUrl: 'https://cdn.opticodds.com/team-logos/soccer/4473.png',
};

/** A pack story with a leg won and a leg in play, as the shared-story allowlist leaves it. */
export function sharedStoryAnswer(): SharedStoryWire {
  return {
    shareId: STORY_SHARE_ID,
    status: 'live',
    proposed: false,
    packName: 'The Anfield Advent',
    baseOdds: '5.2910',
    boost: '0.512000',
    oddsShown: '8.0000',
    stake: '10.000000',
    payout: '80.000000',
    createdAt: '2026-12-16T10:04:11.000Z',
    resolvedAt: null,
    legs: [
      {
        conditionKey: 'full:result:home',
        fixtureId: '202612162F7D7C70',
        label: 'Liverpool win',
        period: 'full',
        kickoffAt: '2026-12-16T20:00:00.000Z',
        legOdds: '1.43',
        result: 'won',
        category: 'soccer',
        home: LIVERPOOL,
        away: BOURNEMOUTH,
        score: { home: 2, away: 0 },
      },
      {
        conditionKey: 'full:result:home',
        fixtureId: '202612192BACDD88',
        label: 'Liverpool win',
        period: 'full',
        kickoffAt: '2026-12-19T17:30:00.000Z',
        legOdds: '1.62',
        result: 'pending',
        category: 'soccer',
        home: LIVERPOOL,
        away: TOTTENHAM,
        live: { home: 1, away: 0, minute: 63, period: '2nd half' },
      },
    ],
  };
}

/** The user story of the placed quote, joined with its on-chain view: in play. */
export function liveStory(): StoryWire {
  return {
    quoteId: STORY_QUOTE_ID,
    conditionId: STORY_CONDITION_ID,
    status: 'live',
    proposed: false,
    legs: [
      {
        conditionKey: 'full:result:home',
        fixtureId: '2026121668E8BF2E',
        label: 'Panathinaikos win',
        period: 'full',
        kickoffAt: '2026-12-16T19:15:00.000Z',
        legOdds: '1.217',
        result: 'pending',
        category: 'basketball',
        home: {
          name: 'Panathinaikos',
          shortName: 'PAN',
          logoUrl: 'https://cdn.opticodds.com/team-logos/basketball/14222.png',
        },
        away: {
          name: 'Crvena Zvezda',
          shortName: 'CZV',
          logoUrl: 'https://cdn.opticodds.com/team-logos/basketball/14216.png',
        },
      },
      {
        conditionKey: 'full:result:home',
        fixtureId: '2026121669F0BE8A',
        label: 'Crystal Palace win',
        period: 'full',
        kickoffAt: '2026-12-17T20:00:00.000Z',
        legOdds: '2.09',
        result: 'pending',
        category: 'soccer',
        home: { name: 'Crystal Palace' },
        away: { name: 'Aston Villa' },
      },
    ],
    stake: '5.000000',
    debit: '4.999860',
    payout: '12.690000',
    oddsShown: '2.5380',
    createdAt: '2026-12-16T17:50:02.000Z',
    resolvedAt: null,
    closedAt: null,
    refundAmount: '4.999860',
    claimable: false,
    tokenIds: {
      yes: '81726354537281928374655463728190283746556473829100',
      no: '81726354537281928374655463728190283746556473829101',
    },
    collateral: `0x${'0f'.repeat(20)}`,
    market: {
      status: 'ACTIVE',
      winningOutcome: null,
      resolvedAt: null,
      closedAt: null,
      title: 'Panathinaikos win + Crystal Palace win',
      resolution: null,
      refundPayout: null,
    },
    position: {
      yesShares: '12.690000',
      costBasis: '4.999860',
      avgPrice: '0.394000',
      status: 'ACTIVE',
    },
    claim: {
      claimable: false,
      claimed: false,
      claimedAmount: null,
      claimedAt: null,
      txHash: null,
    },
    pnl: { realised: null, unrealised: '5.001750' },
    indexedAt: '2026-12-16T17:50:40.000Z',
  };
}

/** A boosted story that lost and closed, with its losing-story points credited. */
export function lostStory(): StoryWire {
  return {
    quoteId: `0x${'9d'.repeat(32)}`,
    baseOdds: '3.2000',
    boost: '0.050000',
    conditionId: `0x${'4a'.repeat(32)}`,
    status: 'lost',
    proposed: false,
    legs: [
      {
        conditionKey: 'full:goals:match:over:2.5',
        fixtureId: '202612162F7D7C70',
        label: '3+ total goals',
        period: 'full',
        kickoffAt: '2026-12-16T20:00:00.000Z',
        legOdds: '1.58',
        result: 'lost',
        category: 'soccer',
        home: LIVERPOOL,
        away: BOURNEMOUTH,
        score: { home: 1, away: 0 },
      },
      {
        conditionKey: 'full:btts:yes',
        fixtureId: '202612167B6BD3B4',
        label: 'Both teams score',
        period: 'full',
        kickoffAt: '2026-12-16T20:00:00.000Z',
        legOdds: '2.10',
        result: 'void',
        category: 'soccer',
      },
    ],
    stake: '2.000000',
    debit: '1.999980',
    payout: '6.720000',
    oddsShown: '3.3600',
    createdAt: '2026-12-16T12:00:00.000Z',
    resolvedAt: '2026-12-16T22:10:00.000Z',
    closedAt: '2026-12-16T22:40:00.000Z',
    refundAmount: '1.999980',
    claimable: false,
    tokenIds: { yes: '4411', no: '4412' },
    collateral: `0x${'0f'.repeat(20)}`,
    market: {
      status: 'CLOSED',
      winningOutcome: 1,
      resolvedAt: '2026-12-16T22:10:00.000Z',
      closedAt: '2026-12-16T22:40:00.000Z',
      title: '3+ total goals + Both teams score',
      resolution: 'no',
      refundPayout: null,
    },
    position: null,
    claim: {
      claimable: false,
      claimed: false,
      claimedAmount: null,
      claimedAt: null,
      txHash: null,
    },
    pnl: { realised: '-1.999980', unrealised: null },
    indexedAt: '2026-12-16T22:40:12.000Z',
    lossCp: {
      status: 'credited',
      amount: '4.00',
      awardedAt: '2026-12-16T22:41:00.000Z',
    },
  };
}

/** `GET /stories/mine`: a page of the stories above, with the losing-story points summary. */
export function storyListAnswer(): StoryListWire {
  return {
    items: [{ ...liveStory(), lossCp: null }, lostStory()],
    page: 1,
    pageSize: 50,
    total: 2,
    lossCpSummary: {
      enabled: true,
      multiplier: '2',
      minStakeUsd: '2',
      dailyCap: '200',
      remainingToday: '196.00',
      earnedTotal: '4.00',
    },
  };
}

/** `GET /stories/boosts`: two boosts left today, and the curve in force. */
export function storyBoostsAnswer(): StoryBoostsWire {
  return {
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
  };
}

/** `GET /stories/quotes/:id` of a quote not accepted yet. */
export function quotedAnswer(): StoryQuoteWire {
  return {
    quoteId: QUOTED_QUOTE_ID,
    state: 'QUOTED',
    quoteNonce: `0x${'12'.repeat(16)}`,
    stake: '5.000000',
    debit: '4.999860',
    payout: '12.690000',
    price: '0.394',
    priceTicks: 394,
    expiresAt: '2026-12-16T17:51:02.000Z',
    expired: false,
    legs: [
      {
        fixtureId: '2026121668E8BF2E',
        conditionKey: 'full:result:home',
        condition: { market: 'result', period: 'full', selection: 'home' },
      },
      {
        fixtureId: '2026121669F0BE8A',
        conditionKey: 'full:result:home',
        condition: { market: 'result', period: 'full', selection: 'home' },
      },
    ],
  };
}

/**
 * `GET /stories/quotes/:id` of the placed quote: the ledger's story fields, the user story and
 * the on-chain view, merged as the service and the backend merge them.
 */
export function placedAnswer(): StoryQuoteWire {
  const story = liveStory();
  return {
    quoteId: STORY_QUOTE_ID,
    state: 'ACTIVE',
    story: {
      ...story,
      state: 'ACTIVE',
      wallet: `0x${'a7'.repeat(20)}`,
      yesTokenId: story.tokenIds?.yes ?? '',
      noTokenId: story.tokenIds?.no ?? '',
      shares: '12.690000',
      priceTicks: 394,
      tradeIds: ['b3f1c0de-0000-4000-8000-00000000a001'],
      marketExpiresAt: '2026-12-18T00:00:00.000Z',
      failureReason: null,
      refund: false,
    },
  };
}

/**
 * `POST /stories/quotes` for the two preview legs and a 5 USD stake, as the service's quote
 * presenter writes it: the placed story's quote id, a synthetic wallet and nonce, and a quote
 * that is open for 10 s from `pricedAt`.
 */
export function storyQuoteCreatedAnswer(): StoryQuoteCreatedWire {
  return {
    quoteId: STORY_QUOTE_ID,
    quoteNonce: `0x${'12'.repeat(16)}`,
    wallet: `0x${'a7'.repeat(20)}`,
    stake: '5.000000',
    stakeBaseUnits: '5000000',
    debit: '4.999860',
    debitBaseUnits: '4999860',
    payout: '12.690000',
    payoutBaseUnits: '12690000',
    shares: '12.690000',
    sharesBaseUnits: '12690000',
    price: '0.394',
    priceTicks: 394,
    oddsShown: '2.5380',
    baseOdds: '2.5380',
    offeredOdds: '2.5380',
    capped: false,
    boost: '0',
    referenceOdds: '2.6100',
    userFeeRateBps: 0,
    pricedAt: '2026-10-18T00:00:00.000Z',
    expiresAt: '2026-10-18T00:00:10.000Z',
    legs: [
      {
        fixtureId: '2026121668E8BF2E',
        conditionKey: 'full:result:home',
        price: '1.217',
        sourceTimestamp: '2026-10-17T23:59:58.000Z',
      },
      {
        fixtureId: '2026121669F0BE8A',
        conditionKey: 'full:result:home',
        price: '2.09',
        sourceTimestamp: null,
      },
    ],
  };
}

/** Answers like the Stories service: `{ error: { code, message } }`. */
function storiesError(status: number, code: string, message: string) {
  return HttpResponse.json({ error: { code, message } }, { status });
}

const SEARCH_MIN = 2;
const SEARCH_MAX = 64;
const WIN_SORTS = ['multiplier', 'payout', 'latest'];
const WIN_PERIODS = ['today', 'week', 'all'];
const MINE_STATUSES = ['open', 'settled', 'all'];
const POSITIVE = /^[1-9]\d{0,5}$/;

/**
 * Installs the Stories routes. `/stories/wins` has two pages (the live rows, then one more);
 * `/stories/mine` pages the two built stories by `pageSize`. The writes answer the placed
 * quote: a quote, an accept that placed it (201), and its share id.
 */
export function installStoriesData(
  server: SetupServer,
  backend: BackendData,
): void {
  const { route } = routing(backend);
  const ok = (body: object) => HttpResponse.json(body as never);
  const keyed = (authorization: string | null): boolean => {
    const match = /^Bearer (.+)$/.exec(authorization ?? '');
    return match?.[1] !== undefined && backend.validKeys.has(match[1]);
  };
  const unauthorized = () =>
    HttpResponse.json(
      {
        statusCode: 401,
        error: 'authentication_required',
        message: 'Authentication required',
      },
      { status: 401 },
    );
  server.use(
    http.get(
      `${BASE}/stories/fixtures`,
      route(() => ok(storyFixturesAnswer())),
    ),
    http.get(
      `${BASE}/stories/fixtures/prices`,
      route(() => ok(storyFixturePricesAnswer())),
    ),
    http.get(
      `${BASE}/stories/fixtures/:id/markets`,
      route(({ params }) =>
        params.id === STORY_FIXTURE_ID
          ? ok(storyFixtureMarketsAnswer())
          : storiesError(404, 'NOT_FOUND', 'fixture not found'),
      ),
    ),
    http.get(
      `${BASE}/stories/search`,
      route(({ request }) => {
        const q = (request.query.q ?? '').trim().replace(/\s+/g, ' ');
        if (q.length < SEARCH_MIN || q.length > SEARCH_MAX) {
          return storiesError(
            400,
            'INVALID_REQUEST',
            'q must be 2–64 characters',
          );
        }
        return q.toLowerCase() === 'haaland'
          ? ok(storySearchAnswer())
          : { fixtures: [], coins: [], players: [] };
      }),
    ),
    http.get(
      `${BASE}/stories/packs`,
      route(() => ok(storyPacksAnswer())),
    ),
    http.get(
      `${BASE}/stories/wins`,
      route(({ request }) => {
        const {
          sort = 'multiplier',
          period = 'week',
          page = '1',
          pageSize = '20',
          ...rest
        } = request.query;
        if (
          Object.keys(rest).length > 0 ||
          !WIN_SORTS.includes(sort) ||
          !WIN_PERIODS.includes(period) ||
          !POSITIVE.test(pageSize) ||
          Number(pageSize) > 50 ||
          !POSITIVE.test(page)
        ) {
          return storiesError(400, 'INVALID_REQUEST', 'bad wins query');
        }
        if (Number(page) > 50) {
          return storiesError(400, 'INVALID_PAGE', 'page must be at most 50');
        }
        const first = storyWinsAnswer();
        if (page === '1') {
          return { ...first, pageSize: Number(pageSize) };
        }
        const [row] = first.items;
        return {
          items:
            page === '2' && row !== undefined
              ? [{ ...row, storyId: '00000000-0000-4000-8000-0000000000b3' }]
              : [],
          page: Number(page),
          pageSize: Number(pageSize),
          hasMore: false,
        };
      }),
    ),
    http.get(
      `${BASE}/stories/shared/:shareId`,
      route(({ params }) =>
        params.shareId === STORY_SHARE_ID
          ? ok(sharedStoryAnswer())
          : storiesError(404, 'NOT_FOUND', 'shared story not found'),
      ),
    ),
    http.get(
      `${BASE}/stories/quotes/preview`,
      route(({ request }) => {
        const { legs, stake, ...rest } = request.query;
        if (legs === undefined || Object.keys(rest).length > 0) {
          return storiesError(400, 'INVALID_REQUEST', 'legs is required');
        }
        const wanted = PREVIEW_LEGS.map((l) => `${l.fixtureId}:${l.key}`).join(
          ',',
        );
        if (legs !== wanted) {
          return storiesError(400, 'UNKNOWN_LEG', 'Unknown selection.');
        }
        return stake === undefined
          ? ok(storyQuotePreviewOddsAnswer())
          : ok(storyQuotePreviewAnswer());
      }),
    ),
    http.get(
      `${BASE}/stories/mine`,
      route(({ request }) => {
        if (!keyed(request.authorization)) return unauthorized();
        const {
          status = 'all',
          page = '1',
          pageSize = '50',
          ...rest
        } = request.query;
        if (
          Object.keys(rest).length > 0 ||
          !MINE_STATUSES.includes(status) ||
          !POSITIVE.test(page) ||
          !POSITIVE.test(pageSize) ||
          Number(pageSize) > 200
        ) {
          return storiesError(
            400,
            'INVALID_REQUEST',
            'page >= 1, 1 <= pageSize <= 200',
          );
        }
        const all = storyListAnswer();
        const size = Number(pageSize);
        const start = (Number(page) - 1) * size;
        return {
          ...all,
          items: all.items.slice(start, start + size),
          page: Number(page),
          pageSize: size,
        };
      }),
    ),
    http.get(
      `${BASE}/stories/boosts`,
      route(({ request }) =>
        keyed(request.authorization) ? ok(storyBoostsAnswer()) : unauthorized(),
      ),
    ),
    http.get(
      `${BASE}/stories/quotes/:id`,
      route(({ request, params }) => {
        if (!keyed(request.authorization)) return unauthorized();
        if (params.id === STORY_QUOTE_ID) return ok(placedAnswer());
        if (params.id === QUOTED_QUOTE_ID) return ok(quotedAnswer());
        return storiesError(404, 'NOT_FOUND', 'quote not found');
      }),
    ),
    http.post(
      `${BASE}/stories/quotes`,
      route(({ request }) =>
        keyed(request.authorization)
          ? ok(storyQuoteCreatedAnswer())
          : unauthorized(),
      ),
    ),
    http.post(
      `${BASE}/stories/packs/:id/quotes`,
      route(({ request, params }) =>
        keyed(request.authorization)
          ? ok({ ...storyQuoteCreatedAnswer(), packId: params.id })
          : unauthorized(),
      ),
    ),
    http.post(
      `${BASE}/stories/quotes/:id/accept`,
      route(({ request, params }) => {
        if (!keyed(request.authorization)) return unauthorized();
        // The service's own record of the story, not a user story.
        return HttpResponse.json(
          { state: 'ACTIVE', quoteId: params.id },
          { status: 201 },
        );
      }),
    ),
    http.post(
      `${BASE}/stories/quotes/:id/share`,
      route(({ request, params }) => {
        if (!keyed(request.authorization)) return unauthorized();
        return params.id === STORY_QUOTE_ID
          ? ok({ shareId: STORY_SHARE_ID })
          : storiesError(404, 'NOT_FOUND', 'story not found');
      }),
    ),
  );
}
