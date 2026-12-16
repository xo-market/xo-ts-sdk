import { z } from 'zod';
import type { ActionContext } from '../clients/context';
import { toDecimalString } from '../core/decimal';
import {
  makeErrorGuard,
  PaginationLimitError,
  RateLimitError,
  RequestAbortedError,
  RequestRejectedError,
  type SigningError,
  TimeoutError,
  TransportError,
  UnexpectedResponseError,
  UserInputError,
  XoError,
} from '../core/errors';
import { type Paginated, toPaginated } from '../core/paginated';
import {
  parseRequestOptions,
  type RequestOptions,
} from '../core/requestOptions';
import type { DecimalString } from '../core/types';
import { singlePage } from '../data/pages';
import type {
  SharedStory,
  Story,
  StoryBoosts,
  StoryFixture,
  StoryFixtureMarkets,
  StoryFixturePrices,
  StoryLeg,
  StoryLimits,
  StoryPack,
  StoryQuote,
  StoryQuotePreview,
  StorySearchResults,
  StoryWin,
} from '../models/stories';
import {
  toSharedStory,
  toStory,
  toStoryBoosts,
  toStoryFixtureMarkets,
  toStoryFixturePrices,
  toStoryFixtures,
  toStoryLimits,
  toStoryPack,
  toStoryQuote,
  toStoryQuotePreview,
  toStorySearchResults,
  toStoryWin,
} from '../stories/map';
import { placeStoryFlow, shareUrl } from '../stories/place';
import { MAX_WINS_PAGE } from '../stories/reads';
import { AccountReadError } from './account';
import {
  fields,
  noCursor,
  openForSend,
  pageNumberOf,
  parseInput,
  parseSendInput,
} from './internal';

export type {
  SharedStory,
  Story,
  StoryBoostCurve,
  StoryBoosts,
  StoryFixture,
  StoryFixtureMarkets,
  StoryFixturePrice,
  StoryFixturePrices,
  StoryLeg,
  StoryLegResult,
  StoryLimits,
  StoryMarket,
  StoryMarketState,
  StoryPack,
  StoryPackPick,
  StoryPick,
  StoryPlayer,
  StoryPrice,
  StoryQuote,
  StoryQuotePreview,
  StoryQuoteState,
  StoryScore,
  StorySearchResults,
  StorySport,
  StoryStatus,
  StoryTeam,
  StoryUnavailableReason,
  StoryWin,
  StoryWinLeg,
} from '../models/stories';

// The Stories reads: the matches open to picks, their prices, the featured packs, the public
// wins feed, a story shared by link and an indicative price, for anyone; the account's own
// stories, boosts and quotes, for a signed-in client. Requests are checked against the
// service's own rules before anything is sent.

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** The error union of the public Stories reads that read one answer. */
export type StoryReadError =
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
/** The guard of {@link StoryReadError}. */
export const StoryReadError = makeErrorGuard(
  UserInputError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
);

/** The error union of the public Stories lists: a read's, and a cursor beyond the deepest page. */
export type StoryListError = StoryReadError | PaginationLimitError;
/** The guard of {@link StoryListError}. */
export const StoryListError = makeErrorGuard(
  UserInputError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
  PaginationLimitError,
);

/** The error union of {@link PublicClient.listStoryFixtures}. */
export type ListStoryFixturesError = StoryListError;
/** The guard of {@link ListStoryFixturesError}. */
export const ListStoryFixturesError = StoryListError;
/** The error union of {@link PublicClient.fetchStoryLimits}. */
export type FetchStoryLimitsError = StoryReadError;
/** The guard of {@link FetchStoryLimitsError}. */
export const FetchStoryLimitsError = StoryReadError;
/** The error union of {@link PublicClient.fetchStoryFixtureMarkets}. */
export type FetchStoryFixtureMarketsError = StoryReadError;
/** The guard of {@link FetchStoryFixtureMarketsError}. */
export const FetchStoryFixtureMarketsError = StoryReadError;
/** The error union of {@link PublicClient.fetchStoryFixturePrices}. */
export type FetchStoryFixturePricesError = StoryReadError;
/** The guard of {@link FetchStoryFixturePricesError}. */
export const FetchStoryFixturePricesError = StoryReadError;
/** The error union of {@link PublicClient.fetchStorySearchResults}. */
export type FetchStorySearchResultsError = StoryReadError;
/** The guard of {@link FetchStorySearchResultsError}. */
export const FetchStorySearchResultsError = StoryReadError;
/** The error union of {@link PublicClient.listStoryPacks}. */
export type ListStoryPacksError = StoryListError;
/** The guard of {@link ListStoryPacksError}. */
export const ListStoryPacksError = StoryListError;
/** The error union of {@link PublicClient.listStoryWins}. */
export type ListStoryWinsError = StoryListError;
/** The guard of {@link ListStoryWinsError}. */
export const ListStoryWinsError = StoryListError;
/** The error union of {@link PublicClient.fetchSharedStory}. */
export type FetchSharedStoryError = StoryReadError;
/** The guard of {@link FetchSharedStoryError}. */
export const FetchSharedStoryError = StoryReadError;
/** The error union of {@link PublicClient.fetchStoryQuotePreview}. */
export type FetchStoryQuotePreviewError = StoryReadError;
/** The guard of {@link FetchStoryQuotePreviewError}. */
export const FetchStoryQuotePreviewError = StoryReadError;
/** The error union of {@link SecureClient.listMyStories}. */
export type ListMyStoriesError = AccountReadError;
/** The guard of {@link ListMyStoriesError}. */
export const ListMyStoriesError = AccountReadError;
/** The error union of {@link SecureClient.fetchStoryBoosts}. */
export type FetchStoryBoostsError = AccountReadError;
/** The guard of {@link FetchStoryBoostsError}. */
export const FetchStoryBoostsError = AccountReadError;
/** The error union of {@link SecureClient.fetchStoryQuote}. */
export type FetchStoryQuoteError = AccountReadError;
/** The guard of {@link FetchStoryQuoteError}. */
export const FetchStoryQuoteError = AccountReadError;

// ---------------------------------------------------------------------------
// The service's rules for ids, text and stakes
// ---------------------------------------------------------------------------

const FIXTURE_ID = /^[\w-]{1,100}$/;
const LEG_KEY = /^[\w:.-]{1,200}$/;
const SHARE_ID = /^[0-9A-Za-z]{10}$/;
const QUOTE_ID = /^0x[0-9a-fA-F]{64}$/;
const SEARCH_MIN = 2;
const SEARCH_MAX = 64;
/**
 * A stake in USD: dollars, then up to 2 digits of cents, then only zeros. The zeros let a
 * money string the service wrote (6 decimals, such as `"1.000000"`) be passed back as is.
 */
const STAKE = /^(\d+(?:\.\d{1,2})?)(?:(?<=\.\d{2})0+)?$/;
/** What a stake must be, in the words of an `invalid_input` message. */
const STAKE_RULE =
  'must be an amount above 0 with no fraction of a cent, such as 5, 2.50 or 1.000000';

/** The text the search matches: NFC, trimmed, inner white space collapsed. */
function searchText(query: string): string {
  return query.normalize('NFC').trim().replace(/\s+/g, ' ');
}

function fixtureIdField() {
  const message =
    'must be a fixture id: 1 to 100 letters, digits, underscores or hyphens';
  return z.string({ error: message }).regex(FIXTURE_ID, { error: message });
}

const LegSchema = z.strictObject({
  fixtureId: fixtureIdField(),
  key: z.string({ error: 'must be a market key' }).regex(LEG_KEY, {
    error:
      'must be a market key: 1 to 200 letters, digits, underscores, colons, dots or hyphens',
  }),
});

/**
 * A stake as it is sent: above 0, with no fraction of a cent. Zeros past the cents are dropped
 * (`"1.000000"` is sent as `"1.00"`); the rest is sent as written.
 */
function stakeText(value: string | number): string | undefined {
  let text: string;
  try {
    text = toDecimalString(value, 'stake');
  } catch {
    return undefined;
  }
  const cents = STAKE.exec(text)?.[1];
  return cents !== undefined && /[1-9]/.test(cents) ? cents : undefined;
}

// ---------------------------------------------------------------------------
// listStoryFixtures, fetchStoryLimits
// ---------------------------------------------------------------------------

/**
 * Lists the matches open to picks, as one page.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export function listStoryFixtures(
  ctx: ActionContext,
  options?: RequestOptions,
): Paginated<StoryFixture> {
  const call = parseRequestOptions(options);
  return toPaginated(
    'storyFixtures',
    (cursor) => {
      noCursor(cursor);
      return singlePage(() => ctx.data.stories.fixtures(call), toStoryFixtures);
    },
    (fixture) => fixture,
  );
}

/**
 * Reads the limits a story must keep to.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchStoryLimits(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<StoryLimits> {
  const call = parseRequestOptions(options);
  return toStoryLimits(await ctx.data.stories.fixtures(call));
}

// ---------------------------------------------------------------------------
// fetchStoryFixtureMarkets
// ---------------------------------------------------------------------------

/** What {@link PublicClient.fetchStoryFixtureMarkets} takes. */
export type FetchStoryFixtureMarketsRequest = {
  /** The match: the `fixtureId` of a {@link StoryFixture}. */
  fixtureId: string;
};

const FixtureMarketsSchema = z.strictObject({ fixtureId: fixtureIdField() });

/**
 * Reads the picks of a match.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchStoryFixtureMarkets(
  ctx: ActionContext,
  request: FetchStoryFixtureMarketsRequest,
  options?: RequestOptions,
): Promise<StoryFixtureMarkets> {
  const input = parseInput(
    'fetchStoryFixtureMarkets',
    request,
    FixtureMarketsSchema,
  );
  const call = parseRequestOptions(options);
  return toStoryFixtureMarkets(
    await ctx.data.stories.fixtureMarkets(input.fixtureId, call),
  );
}

// ---------------------------------------------------------------------------
// fetchStoryFixturePrices
// ---------------------------------------------------------------------------

/**
 * Reads the main prices of the open matches.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchStoryFixturePrices(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<StoryFixturePrices> {
  const call = parseRequestOptions(options);
  return toStoryFixturePrices(await ctx.data.stories.fixturePrices(call));
}

// ---------------------------------------------------------------------------
// fetchStorySearchResults
// ---------------------------------------------------------------------------

/** What {@link PublicClient.fetchStorySearchResults} takes. */
export type FetchStorySearchResultsRequest = {
  /**
   * The text to look for in team, league, player and coin names: 2 to 64 characters once
   * trimmed. Case and accents do not matter.
   */
  query: string;
};

const SearchSchema = z.strictObject({
  query: z.string({ error: 'must be a string' }).refine(
    (value) => {
      const { length } = searchText(value);
      return length >= SEARCH_MIN && length <= SEARCH_MAX;
    },
    { error: `must be ${SEARCH_MIN} to ${SEARCH_MAX} characters once trimmed` },
  ),
});

/**
 * Searches the open matches, players and coins.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchStorySearchResults(
  ctx: ActionContext,
  request: FetchStorySearchResultsRequest,
  options?: RequestOptions,
): Promise<StorySearchResults> {
  const input = parseInput('fetchStorySearchResults', request, SearchSchema);
  const call = parseRequestOptions(options);
  return toStorySearchResults(
    await ctx.data.stories.search(searchText(input.query), call),
  );
}

// ---------------------------------------------------------------------------
// listStoryPacks
// ---------------------------------------------------------------------------

/**
 * Lists the featured packs, as one page.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export function listStoryPacks(
  ctx: ActionContext,
  options?: RequestOptions,
): Paginated<StoryPack> {
  const call = parseRequestOptions(options);
  return toPaginated(
    'storyPacks',
    (cursor) => {
      noCursor(cursor);
      return singlePage(
        () => ctx.data.stories.packs(call),
        (raw) => raw.packs,
      );
    },
    toStoryPack,
  );
}

// ---------------------------------------------------------------------------
// listStoryWins
// ---------------------------------------------------------------------------

/** How {@link PublicClient.listStoryWins} ranks: highest odds, largest payout, or newest. */
export type StoryWinsSort = 'multiplier' | 'payout' | 'latest';
/** The time {@link PublicClient.listStoryWins} looks back: 24 hours, 7 days, or all. */
export type StoryWinsPeriod = 'today' | 'week' | 'all';

/** What {@link PublicClient.listStoryWins} takes. */
export type ListStoryWinsRequest = {
  /** How to rank. `multiplier` when left out. */
  sort?: StoryWinsSort;
  /** How far back to look. `week` when left out. */
  period?: StoryWinsPeriod;
  /** How many wins a page holds, from 1 to 50. 20 when left out. */
  pageSize?: number;
};

const WinsSchema = z.strictObject({
  sort: fields.oneOf(['multiplier', 'payout', 'latest']).optional(),
  period: fields.oneOf(['today', 'week', 'all']).optional(),
  pageSize: fields.whole(1, 50).optional(),
});

/**
 * Lists the biggest won stories of all users, a page at a time.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export function listStoryWins(
  ctx: ActionContext,
  request?: ListStoryWinsRequest,
  options?: RequestOptions,
): Paginated<StoryWin> {
  const input = parseInput('listStoryWins', request, WinsSchema);
  const call = parseRequestOptions(options);
  return toPaginated(
    'storyWins',
    (cursor) => ctx.data.stories.wins(input, pageNumberOf(cursor), call),
    toStoryWin,
    { maxPage: MAX_WINS_PAGE },
  );
}

// ---------------------------------------------------------------------------
// fetchSharedStory
// ---------------------------------------------------------------------------

/** What {@link PublicClient.fetchSharedStory} takes. */
export type FetchSharedStoryRequest = {
  /** The id of the share link: 10 letters and digits. */
  shareId: string;
};

const SharedSchema = z.strictObject({
  shareId: z
    .string({ error: 'must be a share id: 10 letters and digits' })
    .regex(SHARE_ID, { error: 'must be a share id: 10 letters and digits' }),
});

/**
 * Reads a story shared by link.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchSharedStory(
  ctx: ActionContext,
  request: FetchSharedStoryRequest,
  options?: RequestOptions,
): Promise<SharedStory> {
  const input = parseInput('fetchSharedStory', request, SharedSchema);
  const call = parseRequestOptions(options);
  return toSharedStory(await ctx.data.stories.shared(input.shareId, call));
}

// ---------------------------------------------------------------------------
// fetchStoryQuotePreview
// ---------------------------------------------------------------------------

/** What {@link PublicClient.fetchStoryQuotePreview} takes. */
export type FetchStoryQuotePreviewRequest = {
  /** The picks so far, at least one. */
  legs: StoryLeg[];
  /**
   * A stake in USD, with no fraction of a cent, such as `'5'`, `2.5` or the `minStake` of
   * {@link PublicClient.fetchStoryLimits} (`'1.000000'`), for the amounts. Leave it out for the
   * odds only.
   */
  stake?: string | number;
};

const PreviewSchema = z.strictObject({
  legs: z
    .array(LegSchema, { error: 'must be a list of legs' })
    .min(1, { error: 'must hold at least one leg' }),
  stake: fields
    .amount()
    .refine((value) => stakeText(value) !== undefined, {
      error: STAKE_RULE,
    })
    .optional(),
});

/**
 * Prices legs still being picked, for display.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchStoryQuotePreview(
  ctx: ActionContext,
  request: FetchStoryQuotePreviewRequest,
  options?: RequestOptions,
): Promise<StoryQuotePreview> {
  const input = parseInput('fetchStoryQuotePreview', request, PreviewSchema);
  const call = parseRequestOptions(options);
  const stake = input.stake === undefined ? undefined : stakeText(input.stake);
  return toStoryQuotePreview(
    await ctx.data.stories.quotePreview(
      {
        legs: input.legs.map((leg) => `${leg.fixtureId}:${leg.key}`).join(','),
        ...(stake === undefined ? {} : { stake }),
      },
      call,
    ),
  );
}

// ---------------------------------------------------------------------------
// listMyStories (signed-in)
// ---------------------------------------------------------------------------

/** Which of the account's stories {@link SecureClient.listMyStories} lists. */
export type MyStoriesFilter = 'open' | 'settled' | 'all';

/** What {@link SecureClient.listMyStories} takes. */
export type ListMyStoriesRequest = {
  /**
   * `open`: being placed, live, or waiting for a refund; `settled`: the others; `all` when left
   * out.
   */
  status?: MyStoriesFilter;
  /** How many stories a page holds, from 1 to 200. 50 when left out. */
  pageSize?: number;
};

const MyStoriesSchema = z.strictObject({
  status: fields.oneOf(['open', 'settled', 'all']).optional(),
  pageSize: fields.whole(1, 200).optional(),
});

/**
 * Lists the account's stories, newest first, a page at a time.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export function listMyStories(
  ctx: ActionContext,
  request?: ListMyStoriesRequest,
  options?: RequestOptions,
): Paginated<Story> {
  const input = parseInput('listMyStories', request, MyStoriesSchema);
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toPaginated(
    'myStories',
    (cursor) => ctx.data.stories.mine(input, pageNumberOf(cursor), call),
    toStory,
  );
}

// ---------------------------------------------------------------------------
// fetchStoryBoosts (signed-in)
// ---------------------------------------------------------------------------

/**
 * Reads the boosted stories the account can still place today.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchStoryBoosts(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<StoryBoosts> {
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toStoryBoosts(await ctx.data.stories.boosts(call));
}

// ---------------------------------------------------------------------------
// fetchStoryQuote (signed-in)
// ---------------------------------------------------------------------------

/** What {@link SecureClient.fetchStoryQuote} takes. */
export type FetchStoryQuoteRequest = {
  /** The quote's id: `0x` and 64 hex digits. */
  quoteId: string;
};

const QuoteSchema = z.strictObject({
  quoteId: z
    .string({ error: 'must be 0x followed by 64 hex characters' })
    .regex(QUOTE_ID, { error: 'must be 0x followed by 64 hex characters' }),
});

/**
 * Reads one of the account's quotes, or the story placed from it.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchStoryQuote(
  ctx: ActionContext,
  request: FetchStoryQuoteRequest,
  options?: RequestOptions,
): Promise<StoryQuote> {
  const input = parseInput('fetchStoryQuote', request, QuoteSchema);
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toStoryQuote(
    await ctx.data.stories.quote(input.quoteId.toLowerCase(), call),
  );
}

// ---------------------------------------------------------------------------
// placeStory, shareStory (signed-in)
// ---------------------------------------------------------------------------

/**
 * What {@link SecureClient.placeStory} takes: a stake, and either the legs or a featured pack.
 */
export type PlaceStoryRequest = {
  /**
   * The stake in USD, with no fraction of a cent, such as `'5'`, `2.5` or the `minStake` of
   * {@link PublicClient.fetchStoryLimits} (`'1.000000'`).
   */
  stake: string | number;
} & (
  | {
      /** The picks, from {@link PublicClient.fetchStoryFixtureMarkets}. */
      legs: StoryLeg[];
    }
  | {
      /** The id of a featured pack, from {@link PublicClient.listStoryPacks}. */
      packId: string;
    }
);

/**
 * What {@link SecureClient.placeStory} ends with: the placed story, or a refusal because the
 * price moved (`'requote'`), with the new price and when it ends. Nothing was placed then, and
 * nothing was signed again: to take the new price, place the story again.
 */
export type PlaceStoryResult =
  | { placed: true; story: Story }
  | {
      placed: false;
      reason: 'requote';
      /** The new price of a share, from 0 to 1. */
      price: DecimalString;
      /** When the new price ends (ISO 8601). */
      expiresAt: string;
      /**
       * The id of the quote with the new price. For legs it is the quote that was placed. For a
       * featured pack whose boost changed it can be a new quote's id.
       */
      quoteId: string;
    };

/**
 * The error union of {@link SecureClient.placeStory}: those of a read, the signer's
 * (`SigningError`), and a plain {@link XoError} for `story_quote_expired`, `story_not_placed`,
 * `story_pending`, `nonce_unavailable`, `story_token_unavailable` and `client_closed`. An error
 * says `mayHaveLanded: true` when the story may have been placed; it carries `quoteId` once a
 * quote was made.
 */
export type PlaceStoryError = AccountReadError | SigningError | XoError;
/** The guard of {@link PlaceStoryError}. */
export const PlaceStoryError = makeErrorGuard(XoError);

const PlaceSchema = z
  .strictObject({
    stake: fields.amount().refine((value) => stakeText(value) !== undefined, {
      error: STAKE_RULE,
    }),
    legs: z
      .array(LegSchema, { error: 'must be a list of legs' })
      .min(1, { error: 'must hold at least one leg' })
      .optional(),
    packId: fields.uuid().optional(),
  })
  .refine(
    (value) => (value.legs === undefined) !== (value.packId === undefined),
    { error: 'pass either legs or packId, not both' },
  );

/**
 * Places a story: quotes, signs the quote's order as the trader, and accepts it once.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function placeStory(
  ctx: ActionContext,
  request: PlaceStoryRequest,
): Promise<PlaceStoryResult> {
  const input = parseSendInput('placeStory', request, PlaceSchema);
  const secure = openForSend(ctx, 'placeStory');
  const stake = stakeText(input.stake) as string;
  return placeStoryFlow(
    ctx,
    secure,
    input.packId === undefined
      ? { stake, legs: input.legs ?? [] }
      : { stake, packId: input.packId },
  );
}

/** What {@link SecureClient.shareStory} takes. */
export type ShareStoryRequest = {
  /** The quote id of a placed story of the account. */
  quoteId: string;
};

/** What {@link SecureClient.shareStory} answers. */
export type ShareStoryResult = {
  /** The share id: 10 letters and digits, the same on every call. */
  shareId: string;
  /**
   * The story's page on the XO website (the environment's `appUrl`), or `null` for an
   * environment without one. On mainnet it is `null` for now: the page is not live there yet,
   * and the `shareId` identifies the shared story.
   */
  url: string | null;
};

/** The error union of {@link SecureClient.shareStory}. */
export type ShareStoryError = AccountReadError;
/** The guard of {@link ShareStoryError}. */
export const ShareStoryError = AccountReadError;

/**
 * Gets or makes the share link of one of the account's placed stories.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function shareStory(
  ctx: ActionContext,
  request: ShareStoryRequest,
): Promise<ShareStoryResult> {
  const input = parseSendInput('shareStory', request, QuoteSchema);
  openForSend(ctx, 'shareStory');
  const { shareId } = await ctx.data.stories.share(input.quoteId.toLowerCase());
  return { shareId, url: shareUrl(ctx.env.appUrl, shareId) };
}
