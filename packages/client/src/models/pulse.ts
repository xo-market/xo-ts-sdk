import { isConditionId } from '../core/ids';
import type { ConditionId, DecimalString, TokenId } from '../core/types';
import type { PulseMarket as RawPulseMarket } from '../data/catalogSchemas';
import type {
  PulseBoardSeries as RawPulseBoardSeries,
  PulseEvent as RawPulseEvent,
  PulseFeedPoints as RawPulseFeedPoints,
  PulseRound as RawPulseRound,
  PulseSeries as RawPulseSeries,
  PulseSeriesInfo as RawPulseSeriesInfo,
} from '../data/pulseSchemas';
import type { PulseStats as RawPulseStats } from '../data/schemas';
import {
  conditionIdOf,
  conditionIdOrNull,
  textOrNull,
  tokenIdOf,
  unexpectedField,
} from './convert';

// The public models of pulse markets: short, recurring markets on a price, such as `BTC 5 min`.
// Only the rounds that trade on the order book are modelled.

/** Where a pulse round is, in XO's words, such as `active`, `resolved` or `closed`. */
export type PulseStatus = 'active' | 'resolved' | 'closed' | (string & {});

/** One round of a pulse market, which trades on the order book like any CLOB market. */
export type PulseMarket = {
  /** XO's id for the round. */
  id: string;
  /** The round's id on the order book. */
  conditionId: ConditionId;
  /** The name of the pulse market the round belongs to, such as `BTC 5 min`. */
  name: string;
  /** Where the round is. */
  status: PulseStatus;
  /** The round's number within its pulse market. */
  cycle: number;
  /** When the round starts, as an ISO 8601 time. */
  startDate: string;
  /** When the round ends, as an ISO 8601 time. */
  endDate: string;
  /** When the window in which XO samples the price opens, as an ISO 8601 time. */
  observationStartDate: string;
  /** When the window in which XO samples the price closes, as an ISO 8601 time. */
  observationEndDate: string;
  /** When the round resolved, as an ISO 8601 time. `null` until it does. */
  resolvedAt: string | null;
  /** When the round closed, as an ISO 8601 time. `null` until it does. */
  closedAt: string | null;
  /** The reference price at the start of the round. `null` until it is known. */
  openingPrice: DecimalString | null;
  /** The reference price at the end of the round. `null` until it is known. */
  closingPrice: DecimalString | null;
  /** The side that won, once the round has resolved. */
  winningOutcome: 'yes' | 'no' | null;
  /** How many price samples XO has taken in the round so far. */
  sampleCount: number;
  /** Extra data XO keeps on the pulse market, such as the asset's symbol. */
  metadata: Record<string, unknown>;
};

/** The winning side: the first outcome is yes and the second is no, as in every market. */
function winnerOf(index: number | null | undefined): 'yes' | 'no' | null {
  if (index === 0) {
    return 'yes';
  }
  return index === 1 ? 'no' : null;
}

/**
 * Maps a pulse round to the {@link PulseMarket} model.
 *
 * Returns `undefined` for a round without a condition id: those of the older pricing-curve
 * kind do not trade on the order book and are not part of the model.
 *
 * @internal
 */
export function toPulseMarket(raw: RawPulseMarket): PulseMarket | undefined {
  if (!isConditionId(raw.conditionId)) {
    return undefined;
  }
  return {
    id: String(raw.id),
    conditionId: conditionIdOf(raw.conditionId),
    name: raw.marketConfigName,
    status: raw.status,
    cycle: raw.cycleNumber,
    startDate: raw.startsAt,
    endDate: raw.expiresAt,
    observationStartDate: raw.observationStartsAt,
    observationEndDate: raw.observationEndsAt,
    resolvedAt: raw.resolvedAt ?? null,
    closedAt: raw.closedAt ?? null,
    openingPrice: raw.openingPrice ?? null,
    closingPrice: raw.closingPrice ?? null,
    winningOutcome: winnerOf(raw.winningOutcome),
    sampleCount: raw.sampleCount,
    metadata: { ...raw.marketMetadata },
  };
}

/** Totals over the pulse markets that trade on the order book. */
export type PulseStats = {
  /** The total volume, in dollars. */
  volume: DecimalString;
  /** How many trades have been made. */
  tradeCount: number;
  /** How many different traders have traded. */
  traderCount: number;
  /** How many pulse markets the totals cover. */
  marketCount: number;
  /** The value of all open positions, in dollars. */
  positionsValue: DecimalString;
  /** The collateral the rounds were opened with, in tokens. */
  initialCollateral: DecimalString;
};

/**
 * Maps the pulse totals to the {@link PulseStats} model.
 *
 * @internal
 */
export function toPulseStats(raw: RawPulseStats): PulseStats {
  return {
    volume: raw.totalVolume,
    tradeCount: raw.totalTrades,
    traderCount: raw.uniqueTraders,
    marketCount: raw.totalMarkets,
    positionsValue: raw.currentPositionsValue,
    initialCollateral: raw.initialCollateral,
  };
}

// ---------------------------------------------------------------------------
// Series and their rounds
// ---------------------------------------------------------------------------

/**
 * Where a round of a pulse series is:
 *
 * - `scheduled`: it has not started.
 * - `active`: it is running.
 * - `closed`: it has ended, and its result is on its way.
 * - `resolved`: its winner is final.
 * - `delayed`: its result is late.
 * - `voided`: it was cancelled.
 */
export type PulseRoundStatus =
  | 'scheduled'
  | 'active'
  | 'closed'
  | 'resolved'
  | 'delayed'
  | 'voided'
  | (string & {});

/**
 * The price a series settles on: `spot` is the latest price, and `twap_60s` is the average of
 * the last 60 seconds.
 */
export type PulsePriceMethod = 'spot' | 'twap_60s' | (string & {});

/** One outcome of a round: Up or Down. */
export type PulseOutcome = {
  /** The outcome token's id: the `assetId` of its order book and its orders. */
  tokenId: TokenId;
};

/** One round of a pulse series: whether a price ends the round higher or lower than it began. */
export type PulseRound = {
  /** The round's URL name, such as `btc-updown-5m-1798178400`. */
  slug: string;
  /** The URL name of the series the round belongs to, such as `btc-updown-5m`. */
  seriesSlug: string;
  /** The round's id on the order book. `null` for a round that does not trade yet. */
  conditionId: ConditionId | null;
  /** Where the round is. */
  status: PulseRoundStatus;
  /** When the round starts, as an ISO 8601 time. */
  startDate: string;
  /** When the round ends, as an ISO 8601 time. */
  endDate: string;
  /**
   * The price at the start of the round, which the closing price is compared with. `null` until
   * it is known, about a second after the start.
   */
  openingPrice: DecimalString | null;
  /** The price at the end of the round. `null` until it is known. */
  closingPrice: DecimalString | null;
  /** The side that won. `null` until the round has resolved. */
  winningOutcome: 'up' | 'down' | null;
  /** The two outcomes. `null` for a round that does not trade yet. */
  outcomes: { up: PulseOutcome; down: PulseOutcome } | null;
};

/** What a pulse series is about: one asset and one round length, such as BTC every 5 minutes. */
export type PulseSeriesInfo = {
  /** The series' URL name, such as `btc-updown-5m`. */
  slug: string;
  /** The asset whose price the rounds are on, such as `BTC`. */
  asset: string | null;
  /** The length of a round, as a label, such as `5m`. */
  window: string | null;
  /** The length of a round, in seconds. */
  windowSeconds: number;
  /** The id of the price feed the rounds settle on, for `fetchPulsePrices`. */
  feedId: string;
  /** The price of the feed that the rounds settle on. Show this one on a chart. */
  priceMethod: PulsePriceMethod | null;
  /** The id of the category the series is filed under. */
  categoryId: string | null;
  /** The URL of the series' image. */
  imageUrl: string | null;
};

/** A running pulse series, with the round that trades now and the one before it. */
export type PulseBoardSeries = PulseSeriesInfo & {
  /** The round running now. `null` when none is, such as just before a series' first round. */
  liveRound: PulseRound | null;
  /** The round that ended last. `null` when there is none. */
  previousRound: PulseRound | null;
};

/** One pulse series, with its recent, live and next rounds. */
export type PulseSeries = PulseSeriesInfo & {
  /** The series' name, such as `BTC Up or Down 5m`. */
  name: string;
  /** Whether new rounds are opened: only while the series is `active`. */
  status: 'active' | 'paused' | 'disabled' | (string & {});
  /** The rounds that ended in the last 24 hours, newest first, 10 at most. */
  pastRounds: PulseRound[];
  /** The round running now. `null` when none is. */
  liveRound: PulseRound | null;
  /** The next rounds, soonest first. The last ones may not trade yet. */
  upcomingRounds: PulseRound[];
};

/** One round of a pulse series, with the series it belongs to. */
export type PulseRoundDetails = PulseRound & {
  /** The series of the round. `null` when the series no longer exists. */
  series: PulseSeriesInfo | null;
};

/** One price of a feed. */
export type PulsePricePoint = {
  /** When the price was taken, in Unix milliseconds. */
  timestamp: number;
  /** The price in dollars. */
  price: DecimalString;
};

/** The recent prices of one feed. */
export type PulseFeedPrices = {
  /** The feed's id, such as `crypto.btc.usd`. */
  feedId: string;
  /** Which price of the feed these are. */
  method: PulsePriceMethod;
  /**
   * The prices, oldest first. `null` when XO has no such feed or price method, or could not read
   * it.
   */
  points: PulsePricePoint[] | null;
};

/**
 * Maps a round of a series to the {@link PulseRound} model.
 *
 * @internal
 */
export function toPulseRound(
  raw: RawPulseRound,
  seriesSlug: string,
): PulseRound {
  const { winner, tokens } = raw;
  return {
    slug: raw.slug,
    seriesSlug,
    conditionId: conditionIdOrNull(raw.conditionId),
    status: raw.status,
    startDate: raw.startsAt,
    endDate: raw.endsAt,
    openingPrice: raw.priceToBeat,
    closingPrice: raw.closingPrice,
    winningOutcome: winner === 'up' || winner === 'down' ? winner : null,
    outcomes:
      tokens === null
        ? null
        : {
            up: { tokenId: tokenIdOf(tokens.up) },
            down: { tokenId: tokenIdOf(tokens.down) },
          },
  };
}

function roundOrNull(
  raw: RawPulseRound | null,
  seriesSlug: string,
): PulseRound | null {
  return raw === null ? null : toPulseRound(raw, seriesSlug);
}

function toPulseSeriesInfo(raw: RawPulseSeriesInfo): PulseSeriesInfo {
  return {
    slug: raw.slug,
    asset: textOrNull(raw.asset),
    window: textOrNull(raw.windowLabel),
    windowSeconds: raw.intervalSeconds,
    feedId: raw.feedId,
    priceMethod: raw.priceMethod,
    categoryId: raw.categoryId === null ? null : String(raw.categoryId),
    imageUrl: textOrNull(raw.imageUrl),
  };
}

/**
 * Maps a series of the board to the {@link PulseBoardSeries} model.
 *
 * @internal
 */
export function toPulseBoardSeries(raw: RawPulseBoardSeries): PulseBoardSeries {
  return {
    ...toPulseSeriesInfo(raw),
    liveRound: roundOrNull(raw.live, raw.slug),
    previousRound: roundOrNull(raw.previous, raw.slug),
  };
}

/**
 * Maps a series with its rounds to the {@link PulseSeries} model.
 *
 * @internal
 */
export function toPulseSeries(raw: RawPulseSeries): PulseSeries {
  return {
    ...toPulseSeriesInfo(raw),
    name: raw.name,
    status: raw.status,
    pastRounds: raw.past.map((round) => toPulseRound(round, raw.slug)),
    liveRound: roundOrNull(raw.live, raw.slug),
    upcomingRounds: raw.upcoming.map((round) => toPulseRound(round, raw.slug)),
  };
}

/**
 * Maps a round answered with its series to the {@link PulseRoundDetails} model.
 *
 * @internal
 */
export function toPulseRoundDetails(raw: RawPulseEvent): PulseRoundDetails {
  return {
    ...toPulseRound(raw.round, raw.seriesSlug),
    series: raw.series === null ? null : toPulseSeriesInfo(raw.series),
  };
}

/**
 * Maps the prices of a feed to the {@link PulseFeedPrices} model.
 *
 * @internal
 * @throws {UnexpectedResponseError} When the time of a price is not a time.
 */
export function toPulseFeedPrices(raw: RawPulseFeedPoints): PulseFeedPrices {
  return {
    feedId: raw.feedId,
    method: raw.method,
    points:
      raw.points?.map(({ ts, value }) => {
        const timestamp = Date.parse(ts);
        if (Number.isNaN(timestamp)) {
          throw unexpectedField('points.ts', 'an ISO 8601 time', 'backend');
        }
        return { timestamp, price: value };
      }) ?? null,
  };
}
