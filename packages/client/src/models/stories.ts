import type { Address } from 'viem';
import type { ConditionId, DecimalString, TokenId } from '../core/types';

// The public model of Stories: a story is one bet on several picks ("legs") across matches,
// priced as one set of decimal odds. Fixtures are the matches open to picks, markets the picks
// of a fixture, packs the ready-made stories XO features, and wins the biggest won stories of
// all users. Amounts are USD decimal strings with 6 places, such as `'10.000000'`; odds are
// decimal odds as text, such as `'2.5380'`. Times are ISO 8601.

/**
 * A sport Stories offers: `soccer`, `basketball`, `cricket`, `american_football`, `tennis`,
 * `esports` or `mma`. A leg of a coin's price is `crypto`. A sport added later reads as its
 * own string.
 */
export type StorySport =
  | 'soccer'
  | 'basketball'
  | 'cricket'
  | 'american_football'
  | 'tennis'
  | 'esports'
  | 'mma'
  | 'crypto'
  | (string & {});

/**
 * A pick, by its match and its key: the `fixtureId` of a {@link StoryFixture} and the `key`
 * of one of its {@link StoryMarket}s or {@link StoryPrice}s.
 *
 * @example
 * const leg: StoryLeg = { fixtureId: '202612192C381E1A', key: 'full:result:home' };
 */
export type StoryLeg = { fixtureId: string; key: string };

/** A team of a match. */
export type StoryTeam = {
  /** The team's id in Stories. `null` on a team a story or pack captured. */
  id: string | null;
  /** The team's name. */
  name: string;
  /** The short name, such as `ARS`. `null` when there is none. */
  shortName: string | null;
  /** The team's logo. */
  logo: string | null;
};

/** A match open to picks. */
export type StoryFixture = {
  /** The match's id in Stories: the `fixtureId` of its legs. */
  fixtureId: string;
  /** The sport. */
  sport: StorySport;
  /** The league's id, such as `england_-_premier_league`. */
  league: string;
  /** The league's name, such as `England - Premier League`. */
  leagueName: string | null;
  /** The home team. */
  home: StoryTeam;
  /** The away team. */
  away: StoryTeam;
  /** When the match starts. */
  kickoffAt: string;
  /**
   * When picks on this match close: a few minutes before kick-off. `null` in search results,
   * which do not say.
   */
  closesAt: string | null;
};

/** What a story must keep to, as XO sets it now. Placing a story checks them again. */
export type StoryLimits = {
  /** The smallest stake, in USD. */
  minStake: DecimalString;
  /** The largest stake, in USD. */
  maxStake: DecimalString;
  /** The fewest legs a story holds. */
  minLegs: number;
  /** The most legs a story holds. */
  maxLegs: number;
  /** The lowest odds a story is offered at; one priced lower is declined. */
  minOdds: DecimalString;
  /** The highest odds: a story's odds are capped there. */
  maxOdds: DecimalString;
  /** The largest payout of one story, in USD. */
  maxPayout: DecimalString;
  /** How many minutes before kick-off the picks on a match close. */
  closeLeadMinutes: number;
  /** How many days ahead matches are listed. */
  windowDays: number;
  /** The sports whose matches take several legs of one story; on the others, one leg per match. */
  sameMatchSports: StorySport[];
};

/** A player a pick names. */
export type StoryPlayer = {
  /** The player's id in Stories. */
  playerId: string;
  /** The player's name. */
  name: string;
  /** The short name, such as the surname. */
  shortName: string | null;
  /** The player's side of the match: `home` or `away`. */
  side: 'home' | 'away' | (string & {});
  /** A picture of the player. */
  image: string | null;
};

/**
 * Why a pick cannot be taken now: `NOT_SETTLEABLE` or `GRADER_UNRELIABLE` (XO cannot settle it),
 * `VOIDED` (voided by XO), `SETTLED` (already decided).
 */
export type StoryUnavailableReason =
  | 'NOT_SETTLEABLE'
  | 'GRADER_UNRELIABLE'
  | 'VOIDED'
  | 'SETTLED'
  | (string & {});

/** A pick of a match, with its indicative odds. */
export type StoryMarket = {
  /** The pick's key: name it in a {@link StoryLeg} with the match's `fixtureId`. */
  key: string;
  /** What the pick says, such as `Arsenal win`. */
  label: string;
  /** The kind of pick: `result`, `goals`, `btts`, `scorer`, `prop`, `points`, `spread`... */
  market: string;
  /** The part of the match it is about: `full` or `first` (the first half). */
  period: 'full' | 'first' | (string & {});
  /** The line of an over/under or a handicap, such as `2.5`. `null` for a pick without one. */
  line: number | null;
  /** Indicative decimal odds, for display: a quote gives the price. `null` when not priced. */
  odds: DecimalString | null;
  /** Whether it can be picked now. A pick that cannot is listed for context. */
  available: boolean;
  /** Why it cannot be picked; `null` while it can. */
  unavailableReason: StoryUnavailableReason | null;
  /** The player it names, on a scorer or player-stat pick. */
  player: StoryPlayer | null;
  /** `false` when it does not combine with another leg on the same match. */
  combinesOnSameMatch: boolean;
};

/** The picks of one match. */
export type StoryFixtureMarkets = {
  /** The match. */
  fixtureId: string;
  /** The home team, when known. */
  home: StoryTeam | null;
  /** The away team, when known. */
  away: StoryTeam | null;
  /** The league's name. */
  leagueName: string | null;
  /** The picks. */
  markets: StoryMarket[];
  /** The players the picks name. */
  players: StoryPlayer[];
};

/** One main price of a match. */
export type StoryPrice = {
  /** The pick's key: name it in a {@link StoryLeg} with the match's `fixtureId`. */
  key: string;
  /** What the pick says. */
  label: string;
  /** Indicative decimal odds, for display: a quote gives the price. */
  odds: DecimalString;
  /** Whether it can be picked now. */
  available: boolean;
  /** Why it cannot be picked; `null` while it can. */
  unavailableReason: StoryUnavailableReason | null;
};

/** The main prices of one match: who wins, the main total and the main handicap. */
export type StoryFixturePrice = {
  /** The match. */
  fixtureId: string;
  /** `pre` before kick-off, `live` while it is played. */
  phase: 'pre' | 'live' | (string & {});
  /** The full-match winner: home, the draw where there is one, away. */
  winner: (StoryPrice & {
    selection: 'home' | 'draw' | 'away' | (string & {});
  })[];
  /** The main total (goals, points, runs...): over and under its `line`. `null` when not priced. */
  total: { line: number; over: StoryPrice; under: StoryPrice } | null;
  /**
   * The main handicap: `line` is the home side's (`-1.5`: home gives 1.5). `null` when not
   * priced, and on soccer and cricket.
   */
  spread: { line: number; home: StoryPrice; away: StoryPrice } | null;
};

/** The main prices of the open matches. */
export type StoryFixturePrices = {
  /** One entry per match with a price; a match with none is left out. */
  fixtures: StoryFixturePrice[];
  /** When XO read the prices. `null` when it has not yet. */
  pricedAt: string | null;
  /** `true` when more matches are open than were priced. */
  truncated: boolean;
};

/** What a Stories search found. */
export type StorySearchResults = {
  /** The matches whose teams or league match, and those of the players found. */
  fixtures: StoryFixture[];
  /** The players whose name matches, each on a match of `fixtures`. */
  players: { fixtureId: string; name: string }[];
  /** The coins whose symbol or name matches, such as `BTC`. */
  coins: string[];
};

/** A pick of a pack. */
export type StoryPackPick = {
  /** The match. */
  fixtureId: string;
  /** The pick's key. */
  key: string;
  /** What the pick says. */
  label: string | null;
  /** The match, such as `Liverpool v AFC Bournemouth`. */
  fixtureName: string | null;
  /** The sport. */
  sport: StorySport | null;
  /** When the match starts. */
  kickoffAt: string | null;
  /** The home team. */
  home: StoryTeam | null;
  /** The away team. */
  away: StoryTeam | null;
  /** The side of the player a player pick names. */
  playerSide: 'home' | 'away' | (string & {}) | null;
  /** A picture of that player. */
  playerImage: string | null;
};

/** A ready-made story XO features: fixed picks, a fixed stake and boosted odds, for a few seats. */
export type StoryPack = {
  /** The pack's id. */
  packId: string;
  /** The pack's name. */
  name: string;
  /** The picks. */
  picks: StoryPackPick[];
  /** When the pack opens. */
  startsAt: string;
  /** When it closes. */
  endsAt: string;
  /** How many seats it has. */
  capacity: number;
  /** How many are left. */
  seatsLeft: number;
  /** When the last seat sold. `null` while one may come back. */
  soldOutAt: string | null;
  /** When the first of its matches starts. */
  firstKickoffAt: string | null;
  /** The stake every buyer pays, in USD. */
  stake: DecimalString;
  /** The odds before the boost. */
  baseOdds: DecimalString;
  /** The odds every buyer gets. */
  odds: DecimalString;
  /** What the boost adds, as a fraction (`0.512` is 51.2%). */
  boost: DecimalString;
  /** What a win pays, in USD. */
  payout: DecimalString;
  /** When the indicative price was taken; quoting the pack decides. */
  pricedAt: string;
};

/** The result of a leg: `pending` until its match is decided, `void` when it does not count. */
export type StoryLegResult =
  | 'pending'
  | 'won'
  | 'lost'
  | 'void'
  | (string & {});

/** A match's score. */
export type StoryScore = { home: number; away: number };

/** A leg of a winning story. */
export type StoryWinLeg = {
  /** What the pick said. */
  label: string;
  /** The match, such as `Arsenal v Real Madrid CF`. `null` on older legs. */
  fixtureName: string | null;
  /** The sport, or `crypto`. */
  sport: StorySport;
  /** The home team. */
  home: StoryTeam | null;
  /** The away team. */
  away: StoryTeam | null;
  /** The coin of a `crypto` leg, such as `BTC`. */
  asset: string | null;
  /** The leg's result. */
  result: StoryLegResult;
  /** The final score, once the match is graded. */
  score: StoryScore | null;
};

/** A won story, shown by its owner's public name. */
export type StoryWin = {
  /** The story's id. */
  storyId: string;
  /** Who won: their username and picture. */
  user: { username: string | null; profileImage: string | null };
  /** The odds it was placed at. */
  odds: DecimalString;
  /** The stake, in USD. */
  stake: DecimalString;
  /** What it paid, in USD. */
  payout: DecimalString;
  /** When it was decided. */
  wonAt: string;
  /** Its legs. */
  legs: StoryWinLeg[];
};

/**
 * Where a story stands, for its owner: `pending` (being placed), `live` (placed, not decided),
 * `won`, `lost`, `refund_pending` and `refunded` (a refund is never shown as lost), `failed`
 * or `cancelled` (never placed).
 */
export type StoryStatus =
  | 'pending'
  | 'live'
  | 'won'
  | 'lost'
  | 'refund_pending'
  | 'refunded'
  | 'failed'
  | 'cancelled'
  | (string & {});

/** A leg of a placed story. */
export type StoryPick = {
  /** The match. */
  fixtureId: string;
  /** The pick's key. */
  key: string;
  /** What the pick says. */
  label: string;
  /** `full` or `first` (the first half). */
  period: 'full' | 'first' | (string & {});
  /** When the match starts. */
  kickoffAt: string;
  /** The leg's odds when the story was placed. */
  odds: DecimalString;
  /** The leg's result. */
  result: StoryLegResult;
  /** The sport, or `crypto`. */
  sport: StorySport;
  /** The home team, when known. */
  home: StoryTeam | null;
  /** The away team, when known. */
  away: StoryTeam | null;
  /** The final score, once the match is graded. */
  score: StoryScore | null;
  /**
   * The running score while the match is played, on a shared story only: `minute` is `null`
   * when the feed gives none, `period` is the part of the match, such as `2nd half`.
   */
  live: {
    home: number;
    away: number;
    minute: number | null;
    period: string;
  } | null;
};

/** A story its owner shared by link, as anyone with the link sees it. */
export type SharedStory = {
  /** The id of the link. */
  shareId: string;
  /** Where the story stands. */
  status: StoryStatus;
  /** `true` while its outcome is proposed and waits to be confirmed. */
  proposed: boolean;
  /** The pack it was bought from. */
  packName: string | null;
  /** The odds before a boost; `null` without one. */
  baseOdds: DecimalString | null;
  /** What a boost added, as a fraction; `null` without one. */
  boost: DecimalString | null;
  /** The odds it was placed at. */
  odds: DecimalString;
  /** The stake, in USD. */
  stake: DecimalString;
  /** What a win pays, in USD. */
  payout: DecimalString;
  /** When it was placed. */
  createdAt: string;
  /** When it was decided. */
  resolvedAt: string | null;
  /** Its legs. */
  legs: StoryPick[];
};

/** How a story's market settled on chain. */
export type StoryMarketState = {
  /** The market's status on chain, such as `ACTIVE`, `RESOLVED` or `CLOSED`. */
  status: string;
  /** The side that won: `yes` (the story won) or `no`. `null` until resolved. */
  winningOutcome: 'yes' | 'no' | null;
  /** When it resolved. */
  resolvedAt: string | null;
  /** When it closed: a win can be claimed from then. */
  closedAt: string | null;
  /** The market's title. */
  title: string | null;
  /** How it settled once resolved or closed: `yes`, `no`, or `refund` at the match price. */
  resolution: 'yes' | 'no' | 'refund' | (string & {}) | null;
  /** On a refund, what one share of each side pays back, in USD. */
  refundPayout: { yes: DecimalString; no: DecimalString } | null;
};

/** One of the account's stories, with its market on chain. */
export type Story = {
  /** The id of the quote the story was placed from: the id to read it with. */
  quoteId: string;
  /** The pack it was bought from; `null` for a story the user built. */
  packId: string | null;
  /** The pack's name. */
  packName: string | null;
  /** The story's market on chain. `null` before it exists. */
  conditionId: ConditionId | null;
  /** Where the story stands. */
  status: StoryStatus;
  /** `true` while its outcome is proposed and waits to be confirmed. */
  proposed: boolean;
  /** Its legs. */
  legs: StoryPick[];
  /** The stake, in USD. */
  stake: DecimalString;
  /** What was taken from the account: the stake less XO's rounding, in USD. */
  debit: DecimalString;
  /** What a win pays, in USD. */
  payout: DecimalString;
  /** The odds it was placed at. */
  odds: DecimalString;
  /** The odds before a boost; `null` without one. */
  baseOdds: DecimalString | null;
  /** What a boost added, as a fraction; `null` without one. */
  boost: DecimalString | null;
  /** When it was placed. */
  createdAt: string;
  /** When it was decided. */
  resolvedAt: string | null;
  /** When its market closed. */
  closedAt: string | null;
  /** What a refund returns, in USD: meaningful when `status` is a refund. */
  refundAmount: DecimalString;
  /** The outcome tokens of its market: Yes is the story's side. */
  tokenIds: { yes: TokenId; no: TokenId } | null;
  /** The address of the collateral token the market pays out in. */
  collateral: Address;
  /** The market on chain; `null` until it is indexed. */
  market: StoryMarketState | null;
  /** The account's Yes position on the market. */
  position: {
    yesShares: DecimalString;
    costBasis: DecimalString;
    avgPrice: DecimalString | null;
    status: string;
  } | null;
  /** Whether a payout can be claimed, and the claim once made. */
  claim: {
    claimable: boolean;
    claimed: boolean;
    claimedAmount: DecimalString | null;
    claimedAt: string | null;
    txHash: string | null;
  };
  /** Profit and loss on the market, in USD: realised by claims, and the open position's value. */
  pnl: { realised: DecimalString | null; unrealised: DecimalString | null };
  /** When the market was last indexed. */
  indexedAt: string | null;
};

/**
 * The state of a quote and of the story placed from it: `QUOTED` (not accepted), then
 * `PENDING`, `CREATING`, `CREATED`, `APPROVED` and `MATCHING` while it is placed; `ACTIVE` once
 * placed; `CANCELLED` when it was not; `FAILED` when placing failed, though XO can still find a
 * fill after it; `FILL_AFTER_FAILURE` while XO reconciles that late fill; then `PROPOSED`,
 * `RESOLVED`, `REFUND_DUE`, `CLOSED` and `REFUNDED` as it settles.
 */
export type StoryQuoteState =
  | 'QUOTED'
  | 'PENDING'
  | 'CREATING'
  | 'CREATED'
  | 'APPROVED'
  | 'MATCHING'
  | 'ACTIVE'
  | 'CANCELLED'
  | 'FAILED'
  | 'PROPOSED'
  | 'RESOLVED'
  | 'REFUND_DUE'
  | 'CLOSED'
  | 'REFUNDED'
  | 'FILL_AFTER_FAILURE'
  | (string & {});

/**
 * A quote of the account: before it is accepted, its price and legs (`story: null`); after,
 * the story's state and the story. Tell them apart by `story`: `state` stays open to states
 * added later, so it does not narrow the type.
 */
export type StoryQuote =
  | {
      /** The quote's id. */
      quoteId: string;
      /** The pack it prices; `null` for a story the user built. */
      packId: string | null;
      /** Not accepted yet. */
      state: 'QUOTED';
      /** No story yet. */
      story: null;
      /** The stake, in USD. */
      stake: DecimalString;
      /** What placing it would take from the account, in USD. */
      debit: DecimalString | null;
      /** What a win would pay, in USD. */
      payout: DecimalString | null;
      /** The price of one share, from 0 to 1. */
      price: DecimalString | null;
      /** When the quote stops being accepted. */
      expiresAt: string | null;
      /** Whether that time has passed. */
      expired: boolean;
      /** The legs it prices. */
      legs: StoryLeg[];
    }
  | {
      /** The quote's id. */
      quoteId: string;
      /** The pack it was bought from. */
      packId: string | null;
      /** The story's state. */
      state: StoryQuoteState;
      /** The story. */
      story: Story;
      /** Why it failed, when `state` is `FAILED`. */
      failureReason: string | null;
    };

/** An indicative price for legs still being picked: for display, not an offer. */
export type StoryQuotePreview = {
  /** The odds a story of these legs would be offered at now. */
  odds: DecimalString;
  /** The odds before a boost. Equal to `odds` without one. */
  baseOdds: DecimalString;
  /** What a boost would add, as a fraction; `'0'` without one. */
  boost: DecimalString;
  /** `true` when the odds were capped at the highest odds allowed. */
  capped: boolean;
  /** The price of one share, with a stake. */
  price: DecimalString | null;
  /** How many shares the stake buys, with a stake. */
  shares: DecimalString | null;
  /** What a win would pay, with a stake. */
  payout: DecimalString | null;
  /** What placing it would take from the account, with a stake. */
  debit: DecimalString | null;
  /** Each leg's odds. */
  legs: {
    fixtureId: string;
    key: string;
    label: string;
    odds: DecimalString;
  }[];
  /**
   * Notes that do not stop a quote: `BELOW_MIN_CONDITIONS` (too few legs yet), `CAPPED`,
   * `BELOW_MIN_ODDS`, `EXPOSURE_LIMIT`.
   */
  warnings: (
    | 'BELOW_MIN_CONDITIONS'
    | 'CAPPED'
    | 'BELOW_MIN_ODDS'
    | 'EXPOSURE_LIMIT'
    | (string & {})
  )[];
  /** When the legs were priced. */
  pricedAt: string;
};

/** The boost curve: how much a boost adds, by the story's odds and stake. */
export type StoryBoostCurve = {
  /** Below these odds there is no boost. */
  startsAtOdds: DecimalString;
  /** From these odds the boost stays flat. */
  flatFromOdds: DecimalString;
  /** The boost at `startsAtOdds`, as a fraction. */
  boostAtStart: DecimalString;
  /** The boost from `flatFromOdds`, as a fraction. */
  boostAtFlat: DecimalString;
  /** The largest boost. */
  maxBoost: DecimalString;
  /** The lowest odds that get it. */
  maxBoostAtOdds: DecimalString;
  /** From these odds there is no boost; `null` when it never ends. */
  endsAtOdds: DecimalString | null;
  /** Stakes up to this get the full boost, in USD. */
  fullStake: DecimalString;
  /** Above `fullStake` the boost shrinks by `stakeCurve / (stakeCurve + stake - fullStake)`. */
  stakeCurve: DecimalString;
};

/** The boosted stories the account can still place today. */
export type StoryBoosts = {
  /** `false` when boosts are off. */
  enabled: boolean;
  /** How many a day. */
  perDay: number;
  /** How many were used today, an accept in progress included. */
  usedToday: number;
  /** How many are left today. */
  left: number;
  /** `true` when XO's boost budget for the day is spent: no boost even with some `left`. */
  budgetExhausted: boolean;
  /** The next UTC midnight, when the count starts again. */
  resetsAt: string;
  /** The curve in force. `null` when XO does not say. */
  curve: StoryBoostCurve | null;
};
