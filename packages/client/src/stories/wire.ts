// Internal: the Stories answers as the backend sends them, and their schemas. The backend relays
// the Stories service's answers and adds its own parts: the on-chain view of each story (market,
// position, claim, pnl), the losing-story points of `/stories/mine`, and the public wins feed,
// which it builds itself. Every object here is defined by one of the two services, so each is
// read strictly in the contract tests; the team and player objects are the service's own
// display objects, not the odds feed's. Amounts are USD decimal strings with 6 places; odds are
// decimal strings. map.ts turns these into the models of models/stories.ts.

import { z } from 'zod';
import {
  decimalString,
  defineSchema,
  type EnumFactory,
  type ObjFactory,
} from '../core/schema';
import type { DecimalString } from '../core/types';

const timestamp = z.string();
const text = z.string();

/** The sports the Stories service offers, and `crypto`, the category of a coin leg. */
export const STORY_SPORT_VALUES = [
  'soccer',
  'basketball',
  'cricket',
  'american_football',
  'tennis',
  'esports',
  'mma',
] as const;
const LEG_CATEGORY_VALUES = [...STORY_SPORT_VALUES, 'crypto'] as const;
/** Why a selection cannot be picked. */
export const UNAVAILABLE_REASON_VALUES = [
  'NOT_SETTLEABLE',
  'GRADER_UNRELIABLE',
  'VOIDED',
  'SETTLED',
] as const;
/** The result of one leg of a story. */
export const LEG_RESULT_VALUES = ['pending', 'won', 'lost', 'void'] as const;
/** The status of a story, as its owner sees it. */
export const STORY_STATUS_VALUES = [
  'pending',
  'live',
  'won',
  'lost',
  'refund_pending',
  'refunded',
  'failed',
  'cancelled',
] as const;
/** The ledger states of a quote and of the story made from it. */
export const STORY_STATE_VALUES = [
  'QUOTED',
  'PENDING',
  'CREATING',
  'CREATED',
  'APPROVED',
  'MATCHING',
  'ACTIVE',
  'CANCELLED',
  'FAILED',
  'PROPOSED',
  'RESOLVED',
  'REFUND_DUE',
  'CLOSED',
  'REFUNDED',
  'FILL_AFTER_FAILURE',
] as const;
/** The non-fatal notes of a price preview. */
export const PREVIEW_WARNING_VALUES = [
  'BELOW_MIN_CONDITIONS',
  'CAPPED',
  'BELOW_MIN_ODDS',
  'EXPOSURE_LIMIT',
] as const;

type Known<V extends readonly string[]> = V[number] | (string & {});

// ---------------------------------------------------------------------------
// Shared parts
// ---------------------------------------------------------------------------

/**
 * A team. On fixtures, search and markets it is the service's display team (`id`, `shortName`;
 * the short name is empty for some sports); on a story leg or a pack pick it is the team the
 * story captured, with only the name on older legs.
 */
export interface StoryTeamWire {
  id?: string;
  name: string;
  shortName?: string;
  logoUrl?: string;
}

/** A player named by a scorer or player-stat selection. */
export interface StoryPlayerWire {
  id: string;
  name: string;
  /** Sent although the service's own type leaves it out. */
  shortName?: string;
  teamSide: Known<readonly ['home', 'away']>;
  imageUrl?: string;
}

const teamSchema = (obj: ObjFactory) =>
  obj({
    id: text.optional(),
    name: text,
    shortName: text.optional(),
    logoUrl: text.optional(),
  });

const playerSchema = (obj: ObjFactory, enumOf: EnumFactory) =>
  obj({
    id: text,
    name: text,
    shortName: text.optional(),
    teamSide: enumOf(['home', 'away']),
    imageUrl: text.optional(),
  });

// The union of the service's condition shapes, each field optional: every shape names its market
// and period.
const conditionSchema = (obj: ObjFactory) =>
  obj({
    fixtureId: text.optional(),
    market: text,
    period: text,
    selection: text.optional(),
    scope: text.optional(),
    direction: text.optional(),
    line: z.number().optional(),
    playerId: text.optional(),
    metric: text.optional(),
    method: text.optional(),
  });

const scoreSchema = (obj: ObjFactory) =>
  obj({ home: z.number(), away: z.number() });

// ---------------------------------------------------------------------------
// Fixtures (`GET /stories/fixtures`)
// ---------------------------------------------------------------------------

/** An open fixture. */
export interface StoryFixtureWire {
  id: string;
  league: string;
  sport?: Known<typeof STORY_SPORT_VALUES>;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  closesAt: string;
  home?: StoryTeamWire;
  away?: StoryTeamWire;
  leagueName?: string;
}

/** The story limits in force. */
export interface StoryLimitsWire {
  minStake: DecimalString;
  maxStake: DecimalString;
  minConditions: number;
  maxConditions: number;
  minOdds: DecimalString;
  maxOdds: DecimalString;
  maxReturn: DecimalString;
}

/** `GET /stories/fixtures`. */
export interface StoryFixturesWire {
  fixtures: StoryFixtureWire[];
  closeLeadMinutes: number;
  windowDays: number;
  limits: StoryLimitsWire;
  sameGameSports: Known<typeof STORY_SPORT_VALUES>[];
}

const fixtureSchema = (obj: ObjFactory, enumOf: EnumFactory) =>
  obj({
    id: text,
    league: text,
    sport: enumOf(STORY_SPORT_VALUES).optional(),
    homeTeam: text,
    awayTeam: text,
    kickoffAt: timestamp,
    closesAt: timestamp,
    home: teamSchema(obj).optional(),
    away: teamSchema(obj).optional(),
    leagueName: text.optional(),
  });

export const StoryFixturesSchema = defineSchema<StoryFixturesWire>(
  (obj, enumOf) =>
    obj({
      fixtures: z.array(fixtureSchema(obj, enumOf)),
      closeLeadMinutes: z.number(),
      windowDays: z.number(),
      limits: obj({
        minStake: decimalString,
        maxStake: decimalString,
        minConditions: z.number(),
        maxConditions: z.number(),
        minOdds: decimalString,
        maxOdds: decimalString,
        maxReturn: decimalString,
      }),
      sameGameSports: z.array(enumOf(STORY_SPORT_VALUES)),
    }),
);

// ---------------------------------------------------------------------------
// Fixture prices (`GET /stories/fixtures/prices`)
// ---------------------------------------------------------------------------

/** One main price of a fixture. */
export interface StoryBoardPriceWire {
  key: string;
  label: string;
  price: DecimalString;
  available: boolean;
  unavailableReason?: Known<typeof UNAVAILABLE_REASON_VALUES>;
}

/** The main prices of one fixture. */
export interface StoryFixturePriceWire {
  fixtureId: string;
  /** `pre` before kick-off; `live` once in-game prices are offered. */
  phase: Known<readonly ['pre', 'live']>;
  result: (StoryBoardPriceWire & {
    selection: Known<readonly ['home', 'draw', 'away']>;
  })[];
  total?: {
    line: number;
    over: StoryBoardPriceWire;
    under: StoryBoardPriceWire;
  };
  spread?: {
    line: number;
    home: StoryBoardPriceWire;
    away: StoryBoardPriceWire;
  };
}

/** `GET /stories/fixtures/prices`. */
export interface StoryFixturePricesWire {
  fixtures: StoryFixturePriceWire[];
  pricedAt: string | null;
  truncated: boolean;
}

const boardPriceFields = (enumOf: EnumFactory) => ({
  key: text,
  label: text,
  price: decimalString,
  available: z.boolean(),
  unavailableReason: enumOf(UNAVAILABLE_REASON_VALUES).optional(),
});

export const StoryFixturePricesSchema = defineSchema<StoryFixturePricesWire>(
  (obj, enumOf) => {
    const price = obj(boardPriceFields(enumOf));
    return obj({
      fixtures: z.array(
        obj({
          fixtureId: text,
          phase: enumOf(['pre', 'live']),
          result: z.array(
            obj({
              ...boardPriceFields(enumOf),
              selection: enumOf(['home', 'draw', 'away']),
            }),
          ),
          total: obj({
            line: z.number(),
            over: price,
            under: price,
          }).optional(),
          spread: obj({
            line: z.number(),
            home: price,
            away: price,
          }).optional(),
        }),
      ),
      pricedAt: timestamp.nullable(),
      truncated: z.boolean(),
    });
  },
);

// ---------------------------------------------------------------------------
// Fixture markets (`GET /stories/fixtures/:id/markets`)
// ---------------------------------------------------------------------------

/**
 * A Stories condition: one of the service's market shapes, each with `market` and `period`
 * and the fields of its kind.
 */
export interface StoryConditionWire {
  fixtureId?: string;
  market: string;
  period: string;
  selection?: string;
  scope?: string;
  direction?: string;
  line?: number;
  playerId?: string;
  metric?: string;
  method?: string;
}

/** A selectable condition of a fixture. */
export interface StoryConditionRowWire {
  key: string;
  condition: StoryConditionWire;
  label: string;
  indicativePrice?: DecimalString;
  player?: StoryPlayerWire;
  sameGameCombinable?: boolean;
  available: boolean;
  unavailableReason?: Known<typeof UNAVAILABLE_REASON_VALUES>;
}

/** `GET /stories/fixtures/:id/markets`. */
export interface StoryFixtureMarketsWire {
  fixtureId: string;
  home?: StoryTeamWire;
  away?: StoryTeamWire;
  /** The league's display name. */
  league?: string;
  conditions: StoryConditionRowWire[];
  players: StoryPlayerWire[];
}

export const StoryFixtureMarketsSchema = defineSchema<StoryFixtureMarketsWire>(
  (obj, enumOf) => {
    const player = playerSchema(obj, enumOf);
    return obj({
      fixtureId: text,
      home: teamSchema(obj).optional(),
      away: teamSchema(obj).optional(),
      league: text.optional(),
      conditions: z.array(
        obj({
          key: text,
          condition: conditionSchema(obj),
          label: text,
          indicativePrice: decimalString.optional(),
          player: player.optional(),
          sameGameCombinable: z.boolean().optional(),
          available: z.boolean(),
          unavailableReason: enumOf(UNAVAILABLE_REASON_VALUES).optional(),
        }),
      ),
      players: z.array(player),
    });
  },
);

// ---------------------------------------------------------------------------
// Search (`GET /stories/search`)
// ---------------------------------------------------------------------------

/** A fixture that matched the search. */
export interface StorySearchFixtureWire {
  fixtureId: string;
  sport: Known<typeof STORY_SPORT_VALUES>;
  league: string;
  leagueName?: string;
  home: StoryTeamWire;
  away: StoryTeamWire;
  kickoffAt: string;
}

/** `GET /stories/search`. */
export interface StorySearchWire {
  fixtures: StorySearchFixtureWire[];
  coins: { asset: string }[];
  /** Absent from services that predate player search. */
  players?: { fixtureId: string; name: string }[];
}

export const StorySearchSchema = defineSchema<StorySearchWire>((obj, enumOf) =>
  obj({
    fixtures: z.array(
      obj({
        fixtureId: text,
        sport: enumOf(STORY_SPORT_VALUES),
        league: text,
        leagueName: text.optional(),
        home: teamSchema(obj),
        away: teamSchema(obj),
        kickoffAt: timestamp,
      }),
    ),
    coins: z.array(obj({ asset: text })),
    players: z.array(obj({ fixtureId: text, name: text })).optional(),
  }),
);

// ---------------------------------------------------------------------------
// Packs (`GET /stories/packs`)
// ---------------------------------------------------------------------------

/** A pick of a pack. */
export interface StoryPackPickWire {
  fixtureId: string;
  key: string;
  label?: string;
  fixtureName?: string;
  category?: Known<typeof STORY_SPORT_VALUES>;
  kickoffAt?: string;
  home?: StoryTeamWire;
  away?: StoryTeamWire;
  teamSide?: Known<readonly ['home', 'away']>;
  playerImageUrl?: string;
}

/** A pack on sale, or opening soon, or sold out before its end. */
export interface StoryPackWire {
  id: string;
  name: string;
  picks: StoryPackPickWire[];
  startsAt: string;
  endsAt: string;
  capacity: number;
  seatsLeft: number;
  soldOutAt: string | null;
  firstKickoffAt: string | null;
  stake: DecimalString;
  baseOdds: DecimalString;
  oddsShown: DecimalString;
  boost: DecimalString;
  payout: DecimalString;
  pricedAt: string;
}

/** `GET /stories/packs`. */
export interface StoryPacksWire {
  packs: StoryPackWire[];
}

export const StoryPacksSchema = defineSchema<StoryPacksWire>((obj, enumOf) =>
  obj({
    packs: z.array(
      obj({
        id: text,
        name: text,
        picks: z.array(
          obj({
            fixtureId: text,
            key: text,
            label: text.optional(),
            fixtureName: text.optional(),
            category: enumOf(STORY_SPORT_VALUES).optional(),
            kickoffAt: timestamp.optional(),
            home: teamSchema(obj).optional(),
            away: teamSchema(obj).optional(),
            teamSide: enumOf(['home', 'away']).optional(),
            playerImageUrl: text.optional(),
          }),
        ),
        startsAt: timestamp,
        endsAt: timestamp,
        capacity: z.number(),
        seatsLeft: z.number(),
        soldOutAt: timestamp.nullable(),
        firstKickoffAt: timestamp.nullable(),
        stake: decimalString,
        baseOdds: decimalString,
        oddsShown: decimalString,
        boost: decimalString,
        payout: decimalString,
        pricedAt: timestamp,
      }),
    ),
  }),
);

// ---------------------------------------------------------------------------
// Wins (`GET /stories/wins`)
// ---------------------------------------------------------------------------

/** A leg of a winning story. */
export interface StoryWinLegWire {
  label: string;
  fixtureName: string | null;
  category: Known<typeof LEG_CATEGORY_VALUES>;
  home?: StoryTeamWire;
  away?: StoryTeamWire;
  asset?: string;
  result: Known<typeof LEG_RESULT_VALUES>;
  score?: { home: number; away: number };
}

/** A winning story, by its owner's public name. */
export interface StoryWinWire {
  storyId: string;
  user: { username: string | null; avatarUrl: string | null };
  odds: DecimalString;
  stake: DecimalString;
  payout: DecimalString;
  wonAt: string;
  legs: StoryWinLegWire[];
}

/** `GET /stories/wins`. */
export interface StoryWinsPageWire {
  items: StoryWinWire[];
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export const StoryWinsPageSchema = defineSchema<StoryWinsPageWire>(
  (obj, enumOf) =>
    obj({
      items: z.array(
        obj({
          storyId: text,
          user: obj({
            username: text.nullable(),
            avatarUrl: text.nullable(),
          }),
          odds: decimalString,
          stake: decimalString,
          payout: decimalString,
          wonAt: timestamp,
          legs: z.array(
            obj({
              label: text,
              fixtureName: text.nullable(),
              category: enumOf(LEG_CATEGORY_VALUES),
              home: teamSchema(obj).optional(),
              away: teamSchema(obj).optional(),
              asset: text.optional(),
              result: enumOf(LEG_RESULT_VALUES),
              score: scoreSchema(obj).optional(),
            }),
          ),
        }),
      ),
      page: z.number(),
      pageSize: z.number(),
      hasMore: z.boolean(),
    }),
);

// ---------------------------------------------------------------------------
// Story legs, shared stories and the account's stories
// ---------------------------------------------------------------------------

/** A leg of a placed story. `live` only on a shared story, while its match is played. */
export interface StoryLegWire {
  conditionKey: string;
  fixtureId: string;
  label: string;
  period: Known<readonly ['full', 'first']>;
  kickoffAt: string;
  legOdds: DecimalString;
  result: Known<typeof LEG_RESULT_VALUES>;
  category: Known<typeof LEG_CATEGORY_VALUES>;
  home?: StoryTeamWire;
  away?: StoryTeamWire;
  score?: { home: number; away: number };
  live?: { home: number; away: number; minute: number | null; period: string };
}

const legSchema = (obj: ObjFactory, enumOf: EnumFactory) =>
  obj({
    conditionKey: text,
    fixtureId: text,
    label: text,
    period: enumOf(['full', 'first']),
    kickoffAt: timestamp,
    legOdds: decimalString,
    result: enumOf(LEG_RESULT_VALUES),
    category: enumOf(LEG_CATEGORY_VALUES),
    home: teamSchema(obj).optional(),
    away: teamSchema(obj).optional(),
    score: scoreSchema(obj).optional(),
    live: obj({
      home: z.number(),
      away: z.number(),
      minute: z.number().nullable(),
      period: text,
    }).optional(),
  });

/** `GET /stories/shared/:shareId`. */
export interface SharedStoryWire {
  shareId: string;
  status: Known<typeof STORY_STATUS_VALUES>;
  proposed: boolean;
  packName?: string;
  baseOdds?: DecimalString;
  boost?: DecimalString;
  oddsShown: DecimalString;
  stake: DecimalString;
  payout: DecimalString;
  createdAt: string;
  resolvedAt: string | null;
  legs: StoryLegWire[];
}

export const SharedStorySchema = defineSchema<SharedStoryWire>((obj, enumOf) =>
  obj({
    shareId: text,
    status: enumOf(STORY_STATUS_VALUES),
    proposed: z.boolean(),
    packName: text.optional(),
    baseOdds: decimalString.optional(),
    boost: decimalString.optional(),
    oddsShown: decimalString,
    stake: decimalString,
    payout: decimalString,
    createdAt: timestamp,
    resolvedAt: timestamp.nullable(),
    legs: z.array(legSchema(obj, enumOf)),
  }),
);

/** The losing-story points of one story. */
export interface StoryLossPointsWire {
  status: Known<readonly ['credited', 'pending', 'capped', 'ineligible']>;
  amount: DecimalString | null;
  awardedAt: string | null;
}

/** One of the account's stories, with the backend's on-chain view of it. */
export interface StoryWire {
  quoteId: string;
  packId?: string;
  packName?: string;
  baseOdds?: DecimalString;
  boost?: DecimalString;
  conditionId: string | null;
  status: Known<typeof STORY_STATUS_VALUES>;
  proposed: boolean;
  legs: StoryLegWire[];
  stake: DecimalString;
  debit: DecimalString;
  payout: DecimalString;
  oddsShown: DecimalString;
  createdAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  refundAmount: DecimalString;
  /** Kept for older clients; equals `claim.claimable`. */
  claimable: boolean;
  tokenIds: { yes: string; no: string } | null;
  collateral: string;
  market: {
    status: string;
    winningOutcome: number | null;
    resolvedAt: string | null;
    closedAt: string | null;
    title: string | null;
    resolution: Known<readonly ['yes', 'no', 'refund']> | null;
    refundPayout: { yes: DecimalString; no: DecimalString } | null;
  } | null;
  position: {
    yesShares: DecimalString;
    costBasis: DecimalString;
    avgPrice: DecimalString | null;
    status: string;
  } | null;
  claim: {
    claimable: boolean;
    claimed: boolean;
    claimedAmount: DecimalString | null;
    claimedAt: string | null;
    txHash: string | null;
  };
  pnl: { realised: DecimalString | null; unrealised: DecimalString | null };
  indexedAt: string | null;
  /** `/stories/mine` only; `null` when the points ledger could not be read. */
  lossCp?: StoryLossPointsWire | null;
}

const storyFields = (obj: ObjFactory, enumOf: EnumFactory) => ({
  quoteId: text,
  packId: text.optional(),
  packName: text.optional(),
  baseOdds: decimalString.optional(),
  boost: decimalString.optional(),
  conditionId: text.nullable(),
  status: enumOf(STORY_STATUS_VALUES),
  proposed: z.boolean(),
  legs: z.array(legSchema(obj, enumOf)),
  stake: decimalString,
  debit: decimalString,
  payout: decimalString,
  oddsShown: decimalString,
  createdAt: timestamp,
  resolvedAt: timestamp.nullable(),
  closedAt: timestamp.nullable(),
  refundAmount: decimalString,
  claimable: z.boolean(),
  tokenIds: obj({ yes: text, no: text }).nullable(),
  collateral: text,
  market: obj({
    status: text,
    winningOutcome: z.number().nullable(),
    resolvedAt: timestamp.nullable(),
    closedAt: timestamp.nullable(),
    title: text.nullable(),
    resolution: enumOf(['yes', 'no', 'refund']).nullable(),
    refundPayout: obj({ yes: decimalString, no: decimalString }).nullable(),
  }).nullable(),
  position: obj({
    yesShares: decimalString,
    costBasis: decimalString,
    avgPrice: decimalString.nullable(),
    status: text,
  }).nullable(),
  claim: obj({
    claimable: z.boolean(),
    claimed: z.boolean(),
    claimedAmount: decimalString.nullable(),
    claimedAt: timestamp.nullable(),
    txHash: text.nullable(),
  }),
  pnl: obj({
    realised: decimalString.nullable(),
    unrealised: decimalString.nullable(),
  }),
  indexedAt: timestamp.nullable(),
  lossCp: obj({
    status: enumOf(['credited', 'pending', 'capped', 'ineligible']),
    amount: decimalString.nullable(),
    awardedAt: timestamp.nullable(),
  })
    .nullable()
    .optional(),
});

/** The losing-story points rule and the account's totals, once per page of `/stories/mine`. */
export interface StoryLossPointsSummaryWire {
  enabled: boolean;
  multiplier: DecimalString;
  minStakeUsd: DecimalString;
  dailyCap: DecimalString;
  remainingToday: DecimalString;
  earnedTotal: DecimalString;
}

/** `GET /stories/mine`. */
export interface StoryListWire {
  items: StoryWire[];
  page: number;
  pageSize: number;
  total: number;
  lossCpSummary?: StoryLossPointsSummaryWire | null;
}

export const StoryListSchema = defineSchema<StoryListWire>((obj, enumOf) =>
  obj({
    items: z.array(obj(storyFields(obj, enumOf))),
    page: z.number(),
    pageSize: z.number(),
    total: z.number(),
    lossCpSummary: obj({
      enabled: z.boolean(),
      multiplier: decimalString,
      minStakeUsd: decimalString,
      dailyCap: decimalString,
      remainingToday: decimalString,
      earnedTotal: decimalString,
    })
      .nullable()
      .optional(),
  }),
);

// ---------------------------------------------------------------------------
// Boosts (`GET /stories/boosts`)
// ---------------------------------------------------------------------------

/** `GET /stories/boosts`. */
export interface StoryBoostsWire {
  enabled: boolean;
  perDay: number;
  usedToday: number;
  left: number;
  budgetExhausted: boolean;
  resetsAt: string;
  /** Absent from services that predate it. */
  curve?: {
    startsAtOdds: DecimalString;
    flatFromOdds: DecimalString;
    boostAtStart: DecimalString;
    boostAtFlat: DecimalString;
    maxBoost: DecimalString;
    maxBoostAtOdds: DecimalString;
    endsAtOdds: DecimalString | null;
    fullStake: DecimalString;
    stakeCurve: DecimalString;
  };
}

export const StoryBoostsSchema = defineSchema<StoryBoostsWire>((obj) =>
  obj({
    enabled: z.boolean(),
    perDay: z.number(),
    usedToday: z.number(),
    left: z.number(),
    budgetExhausted: z.boolean(),
    resetsAt: timestamp,
    curve: obj({
      startsAtOdds: decimalString,
      flatFromOdds: decimalString,
      boostAtStart: decimalString,
      boostAtFlat: decimalString,
      maxBoost: decimalString,
      maxBoostAtOdds: decimalString,
      endsAtOdds: decimalString.nullable(),
      fullStake: decimalString,
      stakeCurve: decimalString,
    }).optional(),
  }),
);

// ---------------------------------------------------------------------------
// Quote preview (`GET /stories/quotes/preview`)
// ---------------------------------------------------------------------------

/** `GET /stories/quotes/preview`. The amounts come only with a stake. */
export interface StoryQuotePreviewWire {
  indicative: true;
  oddsShown: DecimalString;
  baseOdds: DecimalString;
  capped: boolean;
  boost: DecimalString;
  price?: DecimalString;
  shares?: DecimalString;
  payout?: DecimalString;
  debit?: DecimalString;
  legs: {
    conditionKey: string;
    fixtureId: string;
    label: string;
    odds: DecimalString;
  }[];
  warnings: Known<typeof PREVIEW_WARNING_VALUES>[];
  pricedAt: string;
}

export const StoryQuotePreviewSchema = defineSchema<StoryQuotePreviewWire>(
  (obj, enumOf) =>
    obj({
      indicative: z.literal(true),
      oddsShown: decimalString,
      baseOdds: decimalString,
      capped: z.boolean(),
      boost: decimalString,
      price: decimalString.optional(),
      shares: decimalString.optional(),
      payout: decimalString.optional(),
      debit: decimalString.optional(),
      legs: z.array(
        obj({
          conditionKey: text,
          fixtureId: text,
          label: text,
          odds: decimalString,
        }),
      ),
      warnings: z.array(enumOf(PREVIEW_WARNING_VALUES)),
      pricedAt: timestamp,
    }),
);

// ---------------------------------------------------------------------------
// A quote (`GET /stories/quotes/:id`)
// ---------------------------------------------------------------------------

/** The ledger's own fields of a placed story, merged into its user story. */
export interface StoryLedgerFieldsWire {
  state: Known<typeof STORY_STATE_VALUES>;
  wallet: string;
  yesTokenId: string;
  noTokenId: string;
  shares: DecimalString;
  priceTicks: number;
  tradeIds: string[];
  marketExpiresAt: string;
  failureReason: string | null;
  refund: boolean;
  pendingReason?: string;
}

/**
 * `GET /stories/quotes/:id`: before the accept, the quote (`state: 'QUOTED'`, its price and
 * legs); after it, the story's state and the story.
 */
export interface StoryQuoteWire {
  quoteId: string;
  packId?: string;
  state: Known<typeof STORY_STATE_VALUES>;
  quoteNonce?: string;
  stake?: DecimalString;
  debit?: DecimalString | null;
  payout?: DecimalString | null;
  price?: DecimalString | null;
  priceTicks?: number | null;
  expiresAt?: string | null;
  expired?: boolean;
  legs?: {
    fixtureId: string;
    conditionKey: string;
    condition: StoryConditionWire;
  }[];
  story?: StoryWire & StoryLedgerFieldsWire;
}

export const StoryQuoteSchema = defineSchema<StoryQuoteWire>((obj, enumOf) =>
  obj({
    quoteId: text,
    packId: text.optional(),
    state: enumOf(STORY_STATE_VALUES),
    quoteNonce: text.optional(),
    stake: decimalString.optional(),
    debit: decimalString.nullable().optional(),
    payout: decimalString.nullable().optional(),
    price: decimalString.nullable().optional(),
    priceTicks: z.number().nullable().optional(),
    expiresAt: timestamp.nullable().optional(),
    expired: z.boolean().optional(),
    legs: z
      .array(
        obj({
          fixtureId: text,
          conditionKey: text,
          condition: conditionSchema(obj),
        }),
      )
      .optional(),
    story: obj({
      ...storyFields(obj, enumOf),
      state: enumOf(STORY_STATE_VALUES),
      wallet: text,
      yesTokenId: text,
      noTokenId: text,
      shares: decimalString,
      priceTicks: z.number(),
      tradeIds: z.array(text),
      marketExpiresAt: timestamp,
      failureReason: text.nullable(),
      refund: z.boolean(),
      pendingReason: text.optional(),
    }).optional(),
  }),
);

// ---------------------------------------------------------------------------
// A new quote (`POST /stories/quotes`, `POST /stories/packs/:id/quotes`)
// ---------------------------------------------------------------------------

/** A quote id: `0x` and 64 hex digits, lower case as the service writes it. */
const quoteIdText = z.string().regex(/^0x[0-9a-f]{64}$/);
/** A USDC amount in base units: digits only. */
const baseUnits = z.string().regex(/^[0-9]{1,30}$/);

/**
 * `POST /stories/quotes` and `POST /stories/packs/:id/quotes`: an offer open until `expiresAt`
 * (about 10 s), and the amounts of the buy order that takes it, in USDC base units.
 */
export interface StoryQuoteCreatedWire {
  quoteId: string;
  packId?: string;
  quoteNonce: string;
  wallet: string;
  stake: DecimalString;
  stakeBaseUnits: string;
  debit: DecimalString;
  debitBaseUnits: string;
  payout: DecimalString;
  payoutBaseUnits: string;
  shares: DecimalString;
  sharesBaseUnits: string;
  price: DecimalString;
  priceTicks: number;
  oddsShown: DecimalString;
  baseOdds: DecimalString;
  offeredOdds: DecimalString;
  capped: boolean;
  boost: DecimalString;
  referenceOdds: DecimalString;
  userFeeRateBps: number;
  pricedAt: string;
  expiresAt: string;
  legs: {
    fixtureId: string;
    conditionKey: string;
    price: DecimalString;
    sourceTimestamp: string | null;
  }[];
}

export const StoryQuoteCreatedSchema = defineSchema<StoryQuoteCreatedWire>(
  (obj) =>
    obj({
      quoteId: quoteIdText,
      packId: text.optional(),
      quoteNonce: text,
      wallet: text,
      stake: decimalString,
      stakeBaseUnits: baseUnits,
      debit: decimalString,
      debitBaseUnits: baseUnits,
      payout: decimalString,
      payoutBaseUnits: baseUnits,
      shares: decimalString,
      sharesBaseUnits: baseUnits,
      price: decimalString,
      priceTicks: z.number(),
      oddsShown: decimalString,
      baseOdds: decimalString,
      offeredOdds: decimalString,
      capped: z.boolean(),
      boost: decimalString,
      referenceOdds: decimalString,
      userFeeRateBps: z.number(),
      pricedAt: timestamp,
      expiresAt: timestamp,
      legs: z.array(
        obj({
          fixtureId: text,
          conditionKey: text,
          price: decimalString,
          sourceTimestamp: timestamp.nullable(),
        }),
      ),
    }),
);

/**
 * What a 409 `REQUOTE` of the accept carries in its envelope: the same quote, re-priced, or for
 * a pack whose boost changed, a new quote on a new nonce (a new quote id). Read loosely: only
 * the three fields the SDK returns are needed.
 */
export const RequoteBodySchema = z.object({
  error: z.object({
    code: z.literal('REQUOTE'),
    quote: z.object({
      quoteId: quoteIdText,
      price: decimalString,
      expiresAt: timestamp,
    }),
  }),
});

// ---------------------------------------------------------------------------
// Sharing (`POST /stories/quotes/:id/share`)
// ---------------------------------------------------------------------------

/** `POST /stories/quotes/:id/share`: the story's share id, the same on every call. */
export interface StoryShareWire {
  shareId: string;
}

export const StoryShareSchema = defineSchema<StoryShareWire>((obj) =>
  obj({ shareId: z.string().regex(/^[0-9A-Za-z]{10}$/) }),
);
