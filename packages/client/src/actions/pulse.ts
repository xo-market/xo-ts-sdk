import { z } from 'zod';
import type { ActionContext } from '../clients/context';
import {
  makeErrorGuard,
  RateLimitError,
  RequestAbortedError,
  RequestRejectedError,
  TimeoutError,
  TransportError,
  UnexpectedResponseError,
  UserInputError,
} from '../core/errors';
import { cursorPaginator } from '../core/paginate';
import { type Paginated, toPaginated } from '../core/paginated';
import {
  parseRequestOptions,
  type RequestOptions,
} from '../core/requestOptions';
import { PULSE_FEEDS_MAX, PULSE_ROUNDS_MAX } from '../data/params';
import type { PulseRound as RawPulseRound } from '../data/pulseSchemas';
import {
  type PulseBoardSeries,
  type PulseFeedPrices,
  type PulseRound,
  type PulseRoundDetails,
  type PulseSeries,
  toPulseBoardSeries,
  toPulseFeedPrices,
  toPulseRound,
  toPulseRoundDetails,
  toPulseSeries,
} from '../models/pulse';
import { PULSE_PRICE_METHODS } from '../realtime/socketioPulse';
import { fields, invalidCursor, parseInput } from './internal';

// The pulse series: every running one with its live round, one series, its rounds, one round,
// and the prices the rounds are about. The totals and the flat list of rounds are in
// `catalog.ts`.

// ---------------------------------------------------------------------------
// fetchPulseBoard
// ---------------------------------------------------------------------------

/** The error union of {@link PublicClient.fetchPulseBoard}. */
export type FetchPulseBoardError =
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
/** The guard of {@link FetchPulseBoardError}. */
export const FetchPulseBoardError = makeErrorGuard(
  UserInputError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
);

/**
 * Reads every running pulse series, each with the round running now and the one before it.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchPulseBoard(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<PulseBoardSeries[]> {
  const call = parseRequestOptions(options);
  return (await ctx.data.pulse.board(call)).map(toPulseBoardSeries);
}

// ---------------------------------------------------------------------------
// fetchPulseSeries
// ---------------------------------------------------------------------------

/** What {@link PublicClient.fetchPulseSeries} takes. */
export type FetchPulseSeriesRequest = {
  /** The series' URL name, such as `btc-updown-5m`. */
  slug: string;
};

const FetchPulseSeriesSchema = z.strictObject({ slug: fields.slug() });

/** The error union of {@link PublicClient.fetchPulseSeries}. */
export type FetchPulseSeriesError =
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
/** The guard of {@link FetchPulseSeriesError}. */
export const FetchPulseSeriesError = makeErrorGuard(
  UserInputError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
);

/**
 * Reads one pulse series with its recent, live and next rounds.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchPulseSeries(
  ctx: ActionContext,
  request: FetchPulseSeriesRequest,
  options?: RequestOptions,
): Promise<PulseSeries> {
  const { slug } = parseInput(
    'fetchPulseSeries',
    request,
    FetchPulseSeriesSchema,
  );
  const call = parseRequestOptions(options);
  return toPulseSeries(await ctx.data.pulse.series(slug, call));
}

// ---------------------------------------------------------------------------
// fetchPulseRound
// ---------------------------------------------------------------------------

/** What {@link PublicClient.fetchPulseRound} takes. */
export type FetchPulseRoundRequest = {
  /** The round's URL name, such as `btc-updown-5m-1798178400`. */
  slug: string;
};

const FetchPulseRoundSchema = z.strictObject({ slug: fields.slug() });

/** The error union of {@link PublicClient.fetchPulseRound}. */
export type FetchPulseRoundError =
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
/** The guard of {@link FetchPulseRoundError}. */
export const FetchPulseRoundError = makeErrorGuard(
  UserInputError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
);

/**
 * Reads one round of a pulse series, with the series it belongs to.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchPulseRound(
  ctx: ActionContext,
  request: FetchPulseRoundRequest,
  options?: RequestOptions,
): Promise<PulseRoundDetails> {
  const { slug } = parseInput(
    'fetchPulseRound',
    request,
    FetchPulseRoundSchema,
  );
  const call = parseRequestOptions(options);
  return toPulseRoundDetails(await ctx.data.pulse.round(slug, call));
}

// ---------------------------------------------------------------------------
// listPulseRounds
// ---------------------------------------------------------------------------

const ROUND_STATUSES = [
  'scheduled',
  'active',
  'closed',
  'resolved',
  'delayed',
  'voided',
] as const;

/** What {@link PublicClient.listPulseRounds} takes. */
export type ListPulseRoundsRequest = {
  /** The URL name of the series whose rounds to list, such as `btc-updown-5m`. */
  seriesSlug: string;
  /** Only rounds in this stage, or in one of these stages. Every stage when it is left out. */
  status?:
    | 'scheduled'
    | 'active'
    | 'closed'
    | 'resolved'
    | 'delayed'
    | 'voided'
    | readonly (
        | 'scheduled'
        | 'active'
        | 'closed'
        | 'resolved'
        | 'delayed'
        | 'voided'
      )[];
  /**
   * Only rounds that start at this time or later. When it is left out, a day before
   * `startBefore`, or a day ago if `startBefore` is in the future or left out.
   */
  startAfter?: Date;
  /**
   * Only rounds that start before this time, at most 31 days after `startAfter`. A day from now
   * when it is left out, so a `startAfter` more than 30 days ago needs it.
   */
  startBefore?: Date;
  /** How many rounds a page holds, from 1 to 200. 50 when it is left out. */
  pageSize?: number;
};

const ListPulseRoundsSchema = z
  .strictObject({
    seriesSlug: fields.slug(),
    status: z
      .union(
        [
          fields.oneOf(ROUND_STATUSES),
          z.array(fields.oneOf(ROUND_STATUSES)).min(1),
        ],
        { error: `must be one or more of: ${ROUND_STATUSES.join(', ')}` },
      )
      .optional(),
    startAfter: fields.date().optional(),
    startBefore: fields.date().optional(),
    pageSize: fields.whole(1, PULSE_ROUNDS_MAX).optional(),
  })
  .superRefine((request, ctx) => {
    if (
      request.startAfter !== undefined &&
      request.startBefore !== undefined &&
      request.startAfter >= request.startBefore
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'startAfter must be before startBefore',
        input: request,
      });
    }
  });

/** The error union of {@link PublicClient.listPulseRounds}. */
export type ListPulseRoundsError =
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
/** The guard of {@link ListPulseRoundsError}. */
export const ListPulseRoundsError = makeErrorGuard(
  UserInputError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
);

const DEFAULT_ROUNDS = 50;
const DAY_MS = 86_400_000;
/** The longest range the service reads. */
const MAX_RANGE_DAYS = 31;

/** The range of start times a page reads, as ISO 8601 times. */
interface RoundRange {
  from: string;
  to: string;
}

/**
 * The range inside a cursor, `<from>/<to>`. It carries both ends: the default range moves with
 * the clock, and a walk must keep the one it began with.
 */
function rangeOf(cursor: string): RoundRange {
  const [from, to, ...rest] = cursor.split('/');
  const isTime = (text: string | undefined): text is string =>
    text !== undefined && !Number.isNaN(Date.parse(text));
  if (!isTime(from) || !isTime(to) || rest.length > 0) {
    throw invalidCursor('is not a range of times');
  }
  return { from, to };
}

/**
 * Lists the rounds of one pulse series, newest first, a page at a time.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export function listPulseRounds(
  ctx: ActionContext,
  request: ListPulseRoundsRequest,
  options?: RequestOptions,
): Paginated<PulseRound> {
  const input: ListPulseRoundsRequest = parseInput(
    'listPulseRounds',
    request,
    ListPulseRoundsSchema,
  );
  const call = parseRequestOptions(options);
  const { seriesSlug, status, startAfter, startBefore } = input;
  const limit = input.pageSize ?? DEFAULT_ROUNDS;
  if (startAfter !== undefined) {
    // Without an end, the service reads to a day from now.
    const end = startBefore?.getTime() ?? ctx.clock.nowSec() * 1000 + DAY_MS;
    if (end - startAfter.getTime() > MAX_RANGE_DAYS * DAY_MS) {
      throw new UserInputError(
        `listPulseRounds: startAfter and startBefore can be at most ${MAX_RANGE_DAYS} days apart; without startBefore, the range ends a day from now`,
        { code: 'invalid_input' },
      );
    }
  }

  /** Where the whole list begins: the caller's time, else the service's own default. */
  function earliest(): string {
    if (startAfter !== undefined) {
      return startAfter.toISOString();
    }
    const now = ctx.clock.nowSec() * 1000;
    const end = Math.min(startBefore?.getTime() ?? now, now);
    return new Date(end - DAY_MS).toISOString();
  }

  return toPaginated(
    'pulseRounds',
    (first) => {
      const start = first === undefined ? undefined : rangeOf(first);
      const from = start?.from ?? earliest();
      return cursorPaginator<RawPulseRound>(async (cursor) => {
        const to =
          cursor === undefined ? startBefore : new Date(rangeOf(cursor).to);
        const { rounds } = await ctx.data.pulse.rounds(
          {
            series: seriesSlug,
            ...(status === undefined ? {} : { status }),
            from,
            ...(to === undefined ? {} : { to }),
            limit,
          },
          call,
        );
        // The next page is the rounds that start before the last one of this page. A page that
        // is not full is the last, and so is one that reaches the first time of the range.
        const last = rounds.at(-1)?.startsAt;
        const more =
          last !== undefined &&
          rounds.length >= limit &&
          Date.parse(last) > Date.parse(from);
        return {
          data: rounds,
          next_cursor: more ? `${from}/${last}` : '',
          raw: rounds,
        };
      }, first);
    },
    (round) => toPulseRound(round, seriesSlug),
  );
}

// ---------------------------------------------------------------------------
// fetchPulsePrices
// ---------------------------------------------------------------------------

/** What {@link PublicClient.fetchPulsePrices} takes. */
export type FetchPulsePricesRequest = {
  /** The feeds to read, from 1 to 20: the `feedId` of each series. */
  feedIds: readonly string[];
  /**
   * Which price of the feeds to read: the `priceMethod` of the series, so that the prices are the
   * ones its rounds settle on. `spot` when it is left out.
   */
  method?: 'spot' | 'twap_60s';
  /**
   * The first time to read, at most 25 hours ago for one feed and 55 minutes ago for several. 90
   * seconds ago when it is left out.
   */
  startAfter?: Date;
};

const FEED_IDS = `must be a list of 1 to ${PULSE_FEEDS_MAX} feed ids`;

const FetchPulsePricesSchema = z.strictObject({
  feedIds: z
    .array(
      fields.text('a feed id').refine((value) => !value.includes(','), {
        error: 'must be one feed id, without a comma',
      }),
      { error: FEED_IDS },
    )
    .min(1, { error: FEED_IDS })
    .max(PULSE_FEEDS_MAX, { error: FEED_IDS }),
  method: fields.oneOf(PULSE_PRICE_METHODS).optional(),
  startAfter: fields.date().optional(),
});

/** The error union of {@link PublicClient.fetchPulsePrices}. */
export type FetchPulsePricesError =
  | UserInputError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError;
/** The guard of {@link FetchPulsePricesError}. */
export const FetchPulsePricesError = makeErrorGuard(
  UserInputError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
);

/**
 * Reads the recent prices of the feeds that pulse rounds settle on, to draw a chart.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchPulsePrices(
  ctx: ActionContext,
  request: FetchPulsePricesRequest,
  options?: RequestOptions,
): Promise<PulseFeedPrices[]> {
  const input = parseInput('fetchPulsePrices', request, FetchPulsePricesSchema);
  const call = parseRequestOptions(options);
  const feeds = await ctx.data.pulse.feedPoints(
    {
      feedIds: input.feedIds,
      ...(input.method === undefined ? {} : { method: input.method }),
      ...(input.startAfter === undefined ? {} : { from: input.startAfter }),
    },
    call,
  );
  return feeds.map(toPulseFeedPrices);
}
