import { describe, expect, test } from 'vitest';
import {
  BrowsePageSchema,
  EventsPageSchema,
} from '../../src/data/catalogSchemas';
import { PortfolioSummaryPageSchema } from '../../src/data/portfolioSchemas';
import { RewardsMarketSchema } from '../../src/data/rewardsSchemas';
import { toBrowseItem } from '../../src/models/browse';
import { toEvent } from '../../src/models/event';
import { fixtures as accountFixtures } from '../helpers/mockAccountData';
import {
  EVENT_ID,
  EVENT_SLUG,
  eventListItem,
  marketFixture,
  pageMeta,
} from '../helpers/mockBackendData';
import { marketDetailFixture } from '../helpers/mockRewardsData';

// Fields the backend started sending after 0.5.0 (seen on mainnet, 2026-12).
describe('fields the backend added after 0.5.0', () => {
  test('an event row with isLive and liveSource parses strictly and maps to the model', () => {
    const [row] = EventsPageSchema.strict.parse({
      data: [
        {
          ...eventListItem(EVENT_ID, EVENT_SLUG),
          isLive: true,
          liveSource: 'manual',
        },
      ],
      meta: pageMeta(1, 10, 1),
    }).data;
    if (row === undefined) throw new Error('no row');
    expect(toEvent(row)).toMatchObject({ isLive: true, liveSource: 'manual' });
  });

  test('an event row without the live fields maps to isLive false and liveSource null', () => {
    const [row] = EventsPageSchema.strict.parse({
      data: [eventListItem(EVENT_ID, EVENT_SLUG)],
      meta: pageMeta(1, 10, 1),
    }).data;
    if (row === undefined) throw new Error('no row');
    expect(toEvent(row)).toMatchObject({ isLive: false, liveSource: null });
  });

  test('a portfolio creator with username, profilePictureUrl and verified parses strictly', () => {
    const row = accountFixtures.portfolioMarketRow(1);
    const creator = {
      id: 7,
      cpPoints: 0,
      tier: 'Spectator',
      username: 'maker',
      profilePictureUrl: null,
      verified: true,
    };
    expect(() =>
      PortfolioSummaryPageSchema.strict.parse({
        data: [{ ...row, creator }],
        meta: pageMeta(1, 10, 1),
      }),
    ).not.toThrow();
  });

  test('a browse event card with isLive and liveSource parses strictly and maps them', () => {
    const card = {
      kind: 'event',
      event: {
        id: EVENT_ID,
        parentEventId: null,
        seriesId: null,
        slug: EVENT_SLUG,
        title: 't',
        subtitle: null,
        metadata: {},
        parentTitle: null,
        parentSlug: null,
        eventMedia: [],
        graduatedAt: null,
        type: null,
        isLive: true,
        liveSource: 'automatic',
      },
      markets: [
        {
          groupTitle: 'A',
          eventSortOrder: 0,
          market: marketFixture(1),
          liquidityRewards: null,
        },
      ],
      marketCount: 1,
    };
    const [row] = BrowsePageSchema.strict.parse({
      data: [card],
      meta: pageMeta(1, 10, 1),
    }).data;
    if (row === undefined) throw new Error('no row');
    const item = toBrowseItem(row);
    expect(item?.kind === 'event' && item.event).toMatchObject({
      isLive: true,
      liveSource: 'automatic',
    });
  });

  test('a market rewards rail with rounds_scored, rounds_total and program_id parses strictly', () => {
    const raw = marketDetailFixture('0xabc') as Record<
      string,
      Record<string, unknown>
    >;
    const extra = {
      rounds_scored: null,
      rounds_total: null,
      program_id: '8ff0c44a-65e9-4f40-961f-a7570b4b9176',
    };
    expect(() =>
      RewardsMarketSchema.strict.parse({
        ...raw,
        cp: { ...raw.cp, ...extra },
        usdc: { ...raw.usdc, ...extra },
      }),
    ).not.toThrow();
  });

  test('a portfolio row with the settlement, fee and close fields parses strictly', () => {
    const row = accountFixtures.portfolioMarketRow(1) as Record<
      string,
      unknown
    > & {
      positions: Array<
        Record<string, unknown> & { market: Record<string, unknown> }
      >;
      event: Record<string, unknown> | null;
    };
    const settled = {
      feeAmount: '0',
      costBasis: '1439998',
      settledStake: '5.439996',
      settledHeldStake: '4.090908',
      settledPayout: null,
      settledSharesBought: '204.281998',
      exitedBeforeSettlement: false,
    };
    const closed = { resolvedAt: null, closedAt: null };
    expect(() =>
      PortfolioSummaryPageSchema.strict.parse({
        data: [
          {
            ...row,
            ...closed,
            effectiveFeeConfig: null,
            outcomes: null,
            event: row.event === null ? null : { ...row.event, type: null },
            positions: row.positions.map((p) => ({
              ...p,
              ...settled,
              market: { ...p.market, ...closed },
            })),
          },
        ],
        meta: pageMeta(1, 10, 1),
      }),
    ).not.toThrow();
  });
});
