// Response schemas of the pulse series routes: the board, one series, its rounds and the prices
// of its feed. The conventions are those of `catalogSchemas.ts`: the backend's own field names,
// prices as `DecimalString`, ISO-8601 timestamps.

import { z } from 'zod';
import {
  defineSchema,
  type EnumFactory,
  type ObjFactory,
} from '../core/schema';
import type { DecimalString } from '../core/types';
import { decimalString } from './schemas';

const timestamp = z.string();

/** One round of a series. */
export interface PulseRound {
  slug: string;
  /** `null` until the round is on chain. */
  conditionId: string | null;
  status: string;
  startsAt: string;
  endsAt: string;
  /** The opening price. `null` for about the first second of a round. */
  priceToBeat: DecimalString | null;
  closingPrice: DecimalString | null;
  winner: string | null;
  /** The outcome token ids. `null` until the round is on chain. */
  tokens: { up: string; down: string } | null;
}

export const pulseRoundSchema = (obj: ObjFactory, enumOf: EnumFactory) =>
  obj({
    slug: z.string(),
    conditionId: z.string().nullable(),
    status: enumOf([
      'scheduled',
      'active',
      'closed',
      'resolved',
      'delayed',
      'voided',
    ]),
    startsAt: timestamp,
    endsAt: timestamp,
    priceToBeat: decimalString.nullable(),
    closingPrice: decimalString.nullable(),
    winner: enumOf(['up', 'down']).nullable(),
    tokens: obj({ up: z.string(), down: z.string() }).nullable(),
  });

/** What identifies a series: the coin, the round length and the price it settles on. */
export interface PulseSeriesInfo {
  slug: string;
  marketConfigId: number;
  asset: string | null;
  windowLabel: string | null;
  intervalSeconds: number;
  feedId: string;
  priceMethod: string | null;
  categoryId: number | null;
  imageUrl: string | null;
}

const infoFields = (enumOf: EnumFactory) => ({
  slug: z.string(),
  marketConfigId: z.number(),
  asset: z.string().nullable(),
  windowLabel: z.string().nullable(),
  intervalSeconds: z.number(),
  feedId: z.string(),
  priceMethod: enumOf(['spot', 'twap_60s']).nullable(),
  categoryId: z.number().nullable(),
  imageUrl: z.string().nullable(),
});

/** A series of the board, with the round running now and the one that just ended. */
export interface PulseBoardSeries extends PulseSeriesInfo {
  live: PulseRound | null;
  previous: PulseRound | null;
}

export const PulseBoardSchema = defineSchema<{ series: PulseBoardSeries[] }>(
  (obj, enumOf) =>
    obj({
      series: z.array(
        obj({
          ...infoFields(enumOf),
          live: pulseRoundSchema(obj, enumOf).nullable(),
          previous: pulseRoundSchema(obj, enumOf).nullable(),
        }),
      ),
    }),
);

/** One series with its recent, live and next rounds. */
export interface PulseSeries extends PulseSeriesInfo {
  kind: string;
  name: string;
  status: string;
  /** Newest first. */
  past: PulseRound[];
  live: PulseRound | null;
  /** Soonest first. */
  upcoming: PulseRound[];
}

export const PulseSeriesSchema = defineSchema<PulseSeries>((obj, enumOf) =>
  obj({
    ...infoFields(enumOf),
    kind: z.string(),
    name: z.string(),
    status: enumOf(['active', 'paused', 'disabled']),
    past: z.array(pulseRoundSchema(obj, enumOf)),
    live: pulseRoundSchema(obj, enumOf).nullable(),
    upcoming: z.array(pulseRoundSchema(obj, enumOf)),
  }),
);

/** The rounds of one series in a time range, newest first. */
export interface PulseEvents {
  kind: string;
  seriesSlug: string;
  rounds: PulseRound[];
}

export const PulseEventsSchema = defineSchema<PulseEvents>((obj, enumOf) =>
  obj({
    kind: z.string(),
    seriesSlug: z.string(),
    rounds: z.array(pulseRoundSchema(obj, enumOf)),
  }),
);

/** One round with its series. */
export interface PulseEvent {
  kind: string;
  seriesSlug: string;
  /** `null` when the series was deleted. */
  series: PulseSeriesInfo | null;
  round: PulseRound;
}

export const PulseEventSchema = defineSchema<PulseEvent>((obj, enumOf) =>
  obj({
    kind: z.string(),
    seriesSlug: z.string(),
    series: obj(infoFields(enumOf)).nullable(),
    round: pulseRoundSchema(obj, enumOf),
  }),
);

/** The recent prices of one feed. */
export interface PulseFeedPoints {
  feedId: string;
  method: string;
  /** Oldest first. `null` when the feed or its method does not exist, or could not be read. */
  points: { ts: string; value: DecimalString }[] | null;
}

export const PulseFeedPointsSchema = defineSchema<{
  feeds: PulseFeedPoints[];
}>((obj, enumOf) =>
  obj({
    feeds: z.array(
      obj({
        feedId: z.string(),
        method: enumOf(['spot', 'twap_60s']),
        points: z
          .array(obj({ ts: timestamp, value: decimalString }))
          .nullable(),
      }),
    ),
  }),
);
