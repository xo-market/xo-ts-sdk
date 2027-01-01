import { describe, expect, test } from 'vitest';
import { PulseMarketSchema } from '../../src/data/catalogSchemas';
import { PulseEventSchema } from '../../src/data/pulseSchemas';
import { PulseStatsSchema } from '../../src/data/schemas';
import {
  toPulseFeedPrices,
  toPulseMarket,
  toPulseRoundDetails,
  toPulseStats,
} from '../../src/models/pulse';
import { conditionIdOf, pulseRoundFixture } from '../helpers/mockBackendData';
import { wireStyleKeys } from '../helpers/modelKeys';

const TS = '2026-10-01T12:00:00.000Z';

function pulse(patch: Record<string, unknown> = {}) {
  return PulseMarketSchema.lenient.parse({
    id: 4,
    marketConfigId: 3,
    adapterConfigId: 4,
    marketConfigName: 'BTC 5 min',
    marketAddress: null,
    conditionId: conditionIdOf(4),
    status: 'active',
    cycleNumber: 12,
    startsAt: TS,
    expiresAt: '2026-10-01T12:05:00.000Z',
    observationStartsAt: TS,
    observationEndsAt: '2026-10-01T12:04:00.000Z',
    resolvedAt: null,
    closedAt: null,
    openingTwap: null,
    closingTwap: null,
    openingPrice: '81918.80912067',
    closingPrice: null,
    winningOutcome: null,
    sampleCount: 17,
    resolutionData: null,
    marketMetadata: { symbol: 'BTC' },
    createdAt: TS,
    updatedAt: TS,
    ...patch,
  });
}

describe('toPulseMarket', () => {
  test('maps a CLOB pulse round: the id is text and the dates are named like a market state', () => {
    expect(toPulseMarket(pulse())).toEqual({
      id: '4',
      conditionId: conditionIdOf(4),
      name: 'BTC 5 min',
      status: 'active',
      cycle: 12,
      startDate: TS,
      endDate: '2026-10-01T12:05:00.000Z',
      observationStartDate: TS,
      observationEndDate: '2026-10-01T12:04:00.000Z',
      resolvedAt: null,
      closedAt: null,
      openingPrice: '81918.80912067',
      closingPrice: null,
      winningOutcome: null,
      sampleCount: 17,
      metadata: { symbol: 'BTC' },
    });
  });

  test('a round of the older pricing-curve kind (no condition id) is left out', () => {
    expect(
      toPulseMarket(
        pulse({
          conditionId: null,
          marketAddress: `0x${'ab'.repeat(20)}`,
          openingTwap: '64250.5',
          openingPrice: null,
        }),
      ),
    ).toBeUndefined();
  });

  test('the condition id is lower case', () => {
    const upper = `0x${'AB'.repeat(32)}`;
    expect(toPulseMarket(pulse({ conditionId: upper }))?.conditionId).toBe(
      upper.toLowerCase(),
    );
  });

  test('the winner is yes for the first outcome and no for the second; anything else is no winner', () => {
    const winner = (winningOutcome: number | null) =>
      toPulseMarket(pulse({ winningOutcome }))?.winningOutcome;
    expect(winner(0)).toBe('yes');
    expect(winner(1)).toBe('no');
    expect(winner(null)).toBeNull();
    expect(winner(2)).toBeNull();
  });

  test('a missing metadata is an empty object, and a resolved round keeps its times', () => {
    const model = toPulseMarket(
      pulse({
        marketMetadata: null,
        status: 'resolved',
        resolvedAt: '2026-10-01T12:06:00.000Z',
        closedAt: '2026-10-01T12:07:00.000Z',
        closingPrice: '81950.5',
        winningOutcome: 0,
      }),
    );
    expect(model).toMatchObject({
      status: 'resolved',
      resolvedAt: '2026-10-01T12:06:00.000Z',
      closedAt: '2026-10-01T12:07:00.000Z',
      closingPrice: '81950.5',
      metadata: {},
    });
  });

  test('no snake_case or ID-suffixed key, and nothing of the answer that the model does not name', () => {
    const model = toPulseMarket(pulse({ wire_extra: 1, wireExtra: 2 }));
    expect(wireStyleKeys(model)).toEqual([]);
    expect(Object.keys(model ?? {})).not.toContain('wireExtra');
    expect(Object.keys(model ?? {})).not.toContain('marketConfigId');
    expect(Object.keys(model ?? {})).not.toContain('marketAddress');
  });

  test('the metadata is a copy', () => {
    const raw = pulse();
    const model = toPulseMarket(raw);
    expect(model?.metadata).not.toBe(raw.marketMetadata);
  });
});

describe('toPulseStats', () => {
  test('maps the totals to counts and amounts', () => {
    const raw = PulseStatsSchema.lenient.parse({
      totalVolume: '1234567.89',
      totalTrades: 847,
      uniqueTraders: 12481,
      totalMarkets: 42,
      currentPositionsValue: '234567.89',
      initialCollateral: '50000.00',
    });
    expect(toPulseStats(raw)).toEqual({
      volume: '1234567.89',
      tradeCount: 847,
      traderCount: 12481,
      marketCount: 42,
      positionsValue: '234567.89',
      initialCollateral: '50000.00',
    });
  });
});

describe('toPulseRoundDetails', () => {
  const SERIES = {
    slug: 'btc-updown-5m',
    marketConfigId: 7,
    asset: 'BTC',
    windowLabel: '5m',
    intervalSeconds: 300,
    feedId: 'crypto.btc.usd',
    priceMethod: 'twap_60s',
    categoryId: 24,
    imageUrl: '',
  };
  const event = (
    round: Record<string, unknown> = {},
    series: Record<string, unknown> | null = SERIES,
  ) =>
    PulseEventSchema.lenient.parse({
      kind: 'pulse',
      seriesSlug: 'btc-updown-5m',
      series,
      round: { ...pulseRoundFixture(0), ...round },
    });

  test('maps a round and its series', () => {
    expect(toPulseRoundDetails(event())).toEqual({
      slug: 'btc-updown-5m-1792280100',
      seriesSlug: 'btc-updown-5m',
      conditionId: conditionIdOf(100),
      status: 'resolved',
      startDate: '2026-10-17T23:35:00.000Z',
      endDate: '2026-10-17T23:40:00.000Z',
      openingPrice: '49629.451367690740432896',
      closingPrice: '49630.451367690740432896',
      winningOutcome: 'up',
      outcomes: { up: { tokenId: '1000' }, down: { tokenId: '2000' } },
      series: {
        slug: 'btc-updown-5m',
        asset: 'BTC',
        window: '5m',
        windowSeconds: 300,
        feedId: 'crypto.btc.usd',
        priceMethod: 'twap_60s',
        categoryId: '24',
        imageUrl: null,
      },
    });
  });

  test('a series that no longer exists is null', () => {
    expect(toPulseRoundDetails(event({}, null)).series).toBeNull();
  });

  test('a status it does not know passes through, and a winner it does not know is none', () => {
    expect(
      toPulseRoundDetails(event({ status: 'reviewing', winner: 'draw' })),
    ).toMatchObject({ status: 'reviewing', winningOutcome: null });
  });

  test('no snake_case or ID-suffixed key, and nothing of the answer that the model does not name', () => {
    const model = toPulseRoundDetails(event({ wireExtra: 1 }));
    expect(wireStyleKeys(model)).toEqual([]);
    expect(Object.keys(model)).not.toContain('wireExtra');
    expect(Object.keys(model.series ?? {})).not.toContain('marketConfigId');
  });
});

describe('toPulseFeedPrices', () => {
  test('a time that is not one is an unexpected response', () => {
    expect(() =>
      toPulseFeedPrices({
        feedId: 'crypto.btc.usd',
        method: 'spot',
        points: [{ ts: 'soon', value: '1' }],
      }),
    ).toThrow(/points\.ts is not an ISO 8601 time/);
  });
});
