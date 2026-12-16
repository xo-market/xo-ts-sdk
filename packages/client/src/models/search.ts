import type { ConditionId, DecimalString } from '../core/types';
import type {
  SearchConvictionRow as RawSearchConvictionRow,
  SearchMarketRow as RawSearchMarketRow,
  SearchMatchedLine as RawSearchMatchedLine,
  SearchProfileRow as RawSearchProfileRow,
} from '../data/catalogSchemas';
import { conditionIdOrNull, unexpectedField } from './convert';
import type { MarketStatus } from './market';

// The public model of XO's search: the markets and events, convictions and profiles that match a
// text, as one list of results.

/**
 * A part of the search: `markets` (markets and events), `convictions` or `profiles`.
 *
 * @example
 * const sections: SearchSection[] = ['markets', 'profiles'];
 */
export type SearchSection = 'markets' | 'convictions' | 'profiles';

/** A market of an event that matched the text. */
export type SearchEventMarket = {
  /** The market's id on the order book. `null` for a market that does not trade on it. */
  conditionId: ConditionId | null;
  /** The market's URL name. `null` while it has none yet. */
  slug: string | null;
  /** The market's title, such as `Above $100,000`. */
  title: string;
  /** The group the market sits under in the event. */
  groupTitle: string | null;
  /** Where the market comes in its event, from 0. */
  sortOrder: number;
  /** The URL name of the sub-event the market belongs to, if any. */
  subeventSlug: string | null;
  /** Where the market is in its life. */
  status: MarketStatus | null;
};

/** An event that matched the text, with the markets of it that matched. */
export type SearchEvent = {
  /** XO's id for the event. */
  id: string;
  /** The event's URL name. */
  slug: string;
  /** The event's name. */
  title: string;
  /** The event's picture. */
  image: string | null;
  /** The status every public market of the event shares, else `null`. */
  status: MarketStatus | null;
  /** How much has traded on the event, in dollars. */
  volume: DecimalString;
  /** How many public markets the event has. */
  marketCount: number;
  /** How many of them matched the text. */
  matchedMarketCount: number;
  /** The markets that matched. */
  matchedMarkets: SearchEventMarket[];
};

/** A market that stands alone and matched the text. */
export type SearchMarket = {
  /** The market's id on the order book. `null` for a market that does not trade on it. */
  conditionId: ConditionId | null;
  /** The market's URL name. */
  slug: string;
  /** What the market asks. */
  title: string;
  /** The market's picture. */
  image: string | null;
  /** Where the market is in its life. */
  status: MarketStatus | null;
  /** How much has traded, in dollars. */
  volume: DecimalString;
};

/** A conviction that matched the text: a market a user created and backs. */
export type SearchConviction = {
  /** XO's id for the conviction's event. */
  id: string;
  /** The conviction's URL name. */
  slug: string;
  /** What the conviction asks. */
  title: string;
  /** The conviction's picture. */
  image: string | null;
  /** The status of the market behind it. */
  status: MarketStatus | null;
  /** How much has traded, in dollars. */
  volume: DecimalString;
  /** Who created it. `null` when no user did. */
  creator: { username: string; profileImage: string | null } | null;
};

/** A user whose name matched the text. */
export type SearchProfile = {
  /** XO's id for the user. */
  id: string;
  /** The user's unique name. */
  username: string;
  /** The user's display name. */
  name: string | null;
  /** The user's picture. */
  profileImage: string | null;
};

/**
 * One result of a search. `suggested` is `true` when the section matched nothing and this
 * result is one of the closest live ones, offered instead.
 */
export type SearchResult =
  | { kind: 'event'; suggested: boolean; event: SearchEvent }
  | { kind: 'market'; suggested: boolean; market: SearchMarket }
  | { kind: 'conviction'; suggested: boolean; conviction: SearchConviction }
  | { kind: 'profile'; suggested: boolean; profile: SearchProfile };

function toSearchEventMarket(raw: RawSearchMatchedLine): SearchEventMarket {
  return {
    conditionId: conditionIdOrNull(raw.id),
    slug: raw.slug,
    title: raw.title,
    groupTitle: raw.groupTitle,
    sortOrder: raw.eventSortOrder,
    subeventSlug: raw.subEventSlug,
    status: raw.status,
  };
}

/**
 * Maps a row of the markets section to a {@link SearchResult}.
 *
 * Returns `undefined` for a kind of row added later.
 *
 * @throws {UnexpectedResponseError} When an event row has no event or no figures, or a market
 *   row has no market.
 * @internal
 */
export function toSearchMarketResult(
  raw: RawSearchMarketRow,
  suggested: boolean,
): SearchResult | undefined {
  if (raw.kind === 'market') {
    const { market } = raw;
    if (market === undefined) {
      throw unexpectedField('market', 'a market', 'backend');
    }
    return {
      kind: 'market',
      suggested,
      market: {
        conditionId: conditionIdOrNull(market.id),
        slug: market.slug,
        title: market.title,
        image: market.imageUrl,
        status: market.status,
        volume: market.totalVolumeInUSD,
      },
    };
  }
  if (raw.kind !== 'event') {
    return undefined;
  }
  const { event, matchedLines, totalVolumeInUSD, marketCount } = raw;
  if (event === undefined) {
    throw unexpectedField('event', 'an event', 'backend');
  }
  if (matchedLines === undefined) {
    throw unexpectedField('matchedLines', 'a list of markets', 'backend');
  }
  if (totalVolumeInUSD === undefined) {
    throw unexpectedField('totalVolumeInUSD', 'a decimal string', 'backend');
  }
  if (marketCount === undefined || raw.matchedLineCount === undefined) {
    throw unexpectedField('marketCount', 'a number', 'backend');
  }
  return {
    kind: 'event',
    suggested,
    event: {
      id: event.id,
      slug: event.slug,
      title: event.title,
      image: event.imageUrl,
      status: raw.status ?? null,
      volume: totalVolumeInUSD,
      marketCount,
      matchedMarketCount: raw.matchedLineCount,
      matchedMarkets: matchedLines.map(toSearchEventMarket),
    },
  };
}

/**
 * Maps a row of the convictions section to a {@link SearchResult}.
 *
 * @internal
 */
export function toSearchConvictionResult(
  raw: RawSearchConvictionRow,
  suggested: boolean,
): SearchResult {
  return {
    kind: 'conviction',
    suggested,
    conviction: {
      id: raw.id,
      slug: raw.slug,
      title: raw.title,
      image: raw.imageUrl,
      status: raw.status,
      volume: raw.totalVolumeInUSD,
      creator:
        raw.creator === null
          ? null
          : {
              username: raw.creator.username,
              profileImage: raw.creator.profilePictureUrl,
            },
    },
  };
}

/**
 * Maps a row of the profiles section to a {@link SearchResult}.
 *
 * @internal
 */
export function toSearchProfileResult(
  raw: RawSearchProfileRow,
  suggested: boolean,
): SearchResult {
  return {
    kind: 'profile',
    suggested,
    profile: {
      id: raw.id,
      username: raw.username,
      name: raw.name,
      profileImage: raw.profilePictureUrl,
    },
  };
}
