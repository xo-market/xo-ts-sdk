import { z } from 'zod';
import { UserInputError } from '../core/errors';
import { type DualSchema, defineSchema } from '../core/schema';
import type { DecimalString } from '../core/types';
import { type PulseRound, pulseRoundSchema } from '../data/pulseSchemas';
import { decimalString } from '../data/schemas';
import { closedObject } from '../orderbook/internal';

// The pulse topics of the backend's default Socket.IO namespace: what to subscribe to, with the
// checks of the gateway, and the events. The transport is in socketio.ts.

// ---------------------------------------------------------------------------
// Rounds
// ---------------------------------------------------------------------------

/** The gateway's check of a series: lower-case words with dashes, 128 characters at most. */
export const PULSE_SERIES_SLUG = /^(?=.{1,128}$)[a-z0-9]+(-[a-z0-9]+)*$/;

/** The options of `BackendRealtime.pulseRoundsChannel`. */
export interface PulseRoundsChannelOptions {
  /** The series, by slug: at least one. Every series when it is left out. */
  seriesSlugs?: readonly string[];
}

/**
 * A round that opened (its opening price is known) or resolved (its winner is). `round` is a
 * round of the board, and replaces the one held.
 */
export interface PulseRoundChannelEvent {
  type: 'pulse.round.opened' | 'pulse.round.resolved';
  seriesSlug: string;
  round: PulseRound;
}

export const PulseRoundEventSchema: DualSchema<
  Omit<PulseRoundChannelEvent, 'type'>
> = defineSchema((obj, enumOf) =>
  obj({ seriesSlug: z.string(), round: pulseRoundSchema(obj, enumOf) }),
);

/** Each of `values` once, all of them matching `pattern`. */
function idsOf(values: unknown, field: string, pattern: RegExp): string[] {
  if (!Array.isArray(values) || values.length === 0) {
    throw new UserInputError(`${field} must be a list of at least one`);
  }
  for (const value of values) {
    if (typeof value !== 'string' || !pattern.test(value)) {
      throw new UserInputError(`${field} has an id that is not one`);
    }
  }
  return [...new Set(values as string[])];
}

/**
 * The `subscribe` messages of the rounds: one for the board, which has every series, or one per
 * series.
 *
 * @throws {UserInputError} before anything connects.
 */
export function pulseRoundsPayloads(input: unknown): unknown[] {
  const { seriesSlugs } = closedObject(input, 'options', ['seriesSlugs']);
  return seriesSlugs === undefined
    ? [{ topic: 'pulse.board' }]
    : idsOf(seriesSlugs, 'seriesSlugs', PULSE_SERIES_SLUG).map(
        (seriesSlug) => ({
          topic: 'pulse.series',
          seriesSlug,
        }),
      );
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

/** The gateway's check of a feed: dotted lower-case words, 64 characters at most. */
export const PULSE_FEED_ID = /^(?=.{1,64}$)[a-z0-9]+(\.[a-z0-9_]+)+$/;

/** The prices of a feed the gateway streams. */
export const PULSE_PRICE_METHODS = ['spot', 'twap_60s'] as const;

/** One feed, and which of its prices. */
export interface PulseFeedSelection {
  feedId: string;
  method: (typeof PULSE_PRICE_METHODS)[number];
}

/** The options of `BackendRealtime.pulsePricesChannel`. */
export interface PulsePricesChannelOptions {
  /** At least one. */
  feeds: readonly PulseFeedSelection[];
}

/** One price of a feed. */
export interface PulsePriceChannelEvent {
  type: 'feed_prices';
  feedId: string;
  method: string;
  /** The second the price belongs to (ISO-8601). */
  ts: string;
  value: DecimalString;
}

export const PulsePriceEventSchema: DualSchema<
  Omit<PulsePriceChannelEvent, 'type'>
> = defineSchema((obj, enumOf) =>
  obj({
    feedId: z.string(),
    method: enumOf(PULSE_PRICE_METHODS),
    ts: z.string(),
    value: decimalString,
  }),
);

/**
 * The `subscribe` messages of the prices: one per feed and method.
 *
 * @throws {UserInputError} before anything connects.
 */
export function pulsePricesPayloads(input: unknown): unknown[] {
  const { feeds } = closedObject(input, 'options', ['feeds']);
  if (!Array.isArray(feeds) || feeds.length === 0) {
    throw new UserInputError('feeds must be a list of at least one');
  }
  return feeds.map((feed: unknown, index) => {
    const { feedId, method } = closedObject(feed, `feeds[${index}]`, [
      'feedId',
      'method',
    ]);
    if (!(PULSE_PRICE_METHODS as readonly unknown[]).includes(method)) {
      throw new UserInputError(
        `feeds[${index}].method must be one of: ${PULSE_PRICE_METHODS.join(', ')}`,
      );
    }
    const [id] = idsOf([feedId], `feeds[${index}].feedId`, PULSE_FEED_ID);
    return { topic: 'feed_prices', feedId: id, method };
  });
}

// ---------------------------------------------------------------------------
// The connection
// ---------------------------------------------------------------------------

/** `connection_ack`. */
export interface PulseConnectionAck {
  message: string;
  clientId: string;
  authenticated: boolean;
  isAdmin: boolean;
  timestamp: string;
}

export const PulseConnectionAckSchema: DualSchema<PulseConnectionAck> =
  defineSchema((obj) =>
    obj({
      message: z.string(),
      clientId: z.string(),
      authenticated: z.boolean(),
      isAdmin: z.boolean(),
      timestamp: z.string(),
    }),
  );
