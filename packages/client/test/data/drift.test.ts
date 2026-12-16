import { getAddress } from 'viem';
import { describe, expect, test } from 'vitest';
import {
  AccountPnlSchema,
  MfaStatusSchema,
  ProfilePnlSchema,
  TradingSettingsSchema,
} from '../../src/data/accountSchemas';
import {
  BrowsePageSchema,
  EventsPageSchema,
} from '../../src/data/catalogSchemas';
import { PortfolioSummaryPageSchema } from '../../src/data/portfolioSchemas';
import { RewardsMarketSchema } from '../../src/data/rewardsSchemas';
import {
  toAccountPnl,
  toMfaStatus,
  toProfilePnl,
  toTradingSettings,
} from '../../src/models/account';
import { toBrowseItem } from '../../src/models/browse';
import { toEvent } from '../../src/models/event';
import { toOpenOrder, toOrderResponse } from '../../src/models/orders';
import { toUserOrderEvent } from '../../src/models/realtime';
import {
  OpenOrderSchema,
  PlaceOrderResponseSchema,
} from '../../src/orderbook/schemas';
import { parseUserFrame } from '../../src/realtime/orderbookFrames';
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

// The order book's hold of a market order (live on mainnet, 2026-12). The frames and bodies
// below are copied from a live capture: a market buy into an empty book, then a post-only buy
// that was cancelled.
const LIVE_HASH =
  '0xecee9fe5b315e0c0e16bd8bd79955cbd829af5151671c08bc3c80f270da31a8a';
const LIVE_MAKER = '0x8e279d02a742c04388f24edee70eee2dc119a52b';
const LIVE_MARKET =
  '0x553101efd62c4bbc2a066c21f0d59b57b1977236a2ac6bef60f72cbe24322883';
const LIVE_ASSET =
  '67786044865849554369084906533339500457544470593706691603809140904876289597148';

/** The PLACEMENT of a market order waiting for liquidity: no `expiration`, no `created_at`. */
const WAITING_PLACEMENT = {
  asset_id: LIVE_ASSET,
  event_type: 'order',
  id: LIVE_HASH,
  last_update: '1797437621726',
  maker_address: LIVE_MAKER,
  market: LIVE_MARKET,
  order_type: 'FAK',
  original_size: '1.001001',
  outcome: 'YES',
  owner: LIVE_MAKER,
  price: '0.999',
  side: 'BUY',
  size_matched: '0',
  status: 'WAITING',
  timestamp: '1797437621726',
  type: 'PLACEMENT',
  wait_expires_at: '1797437621776',
};

/** The CANCELLATION that ends the wait above, 51 ms later. */
const WAIT_EXPIRED = {
  asset_id: LIVE_ASSET,
  event_type: 'order',
  id: LIVE_HASH,
  last_update: '1797437621777',
  maker_address: LIVE_MAKER,
  market: LIVE_MARKET,
  original_size: '1.001001',
  outcome: 'YES',
  owner: LIVE_MAKER,
  price: '0.999',
  reason: 'wait_expired',
  side: 'BUY',
  size_matched: '0',
  status: 'CANCELED',
  timestamp: '1797437621777',
  type: 'CANCELLATION',
};

/** A plain cancel of a resting order: no `reason`, no sizes. */
const PLAIN_CANCELLATION = {
  asset_id:
    '97509559970916179860338542471651039920112005462115009585990241623471280339041',
  event_type: 'order',
  id: '0x0cb64170eb2ba3a0e8138a3882263c05635a9f312ba21f376b66c7dbccf966a8',
  last_update: '1797437625247',
  maker_address: LIVE_MAKER,
  market: '0x4e132e1426a25e3ff0a1390a08d18114f8093f55559e0d07c35e064031610e3f',
  outcome: 'YES',
  owner: LIVE_MAKER,
  price: '0.01',
  side: 'BUY',
  status: 'CANCELED',
  timestamp: '1797437625247',
  type: 'CANCELLATION',
};

/** The user-channel event of a frame, parsed strictly or leniently. */
function userOrderEvent(frame: Record<string, unknown>, strict: boolean) {
  const result = parseUserFrame(JSON.stringify(frame), strict);
  if (result.kind !== 'event') {
    throw new Error(
      `not an event: ${result.kind === 'invalid' ? result.error.message : result.kind}`,
    );
  }
  if (result.event.type !== 'order') {
    throw new Error(`not an order event: ${result.event.type}`);
  }
  return toUserOrderEvent(result.event);
}

// Routes the backend added after 0.5.0, read by 0.7.0. The PnL answer is a live mainnet answer of
// a public profile (2026-12-16); the others are the presenters' documented examples.
describe('the account routes added after 0.5.0', () => {
  test('a live public profile PnL answer parses strictly and maps every position', () => {
    const raw = ProfilePnlSchema.strict.parse({
      hidden: false,
      pnl: accountFixtures.accountPnlFixture(),
    });
    const mapped = toProfilePnl(raw);
    expect(mapped.hidden).toBe(false);
    expect(mapped.pnl?.positions.map((p) => p.valuation)).toEqual([
      'executable',
      'executable',
      'no_executable_quote',
      'shares_reserved',
      'partial',
    ]);
  });

  test('a private profile answers hidden with no PnL, and parses strictly', () => {
    expect(
      toProfilePnl(ProfilePnlSchema.strict.parse({ hidden: true, pnl: null })),
    ).toEqual({ hidden: true, pnl: null });
  });

  test('strict parsing refuses a valuation or a policy it does not know; lenient keeps it', () => {
    const raw = accountFixtures.accountPnlFixture();
    const odd = { ...raw, policy: 'optimistic' };
    expect(() => AccountPnlSchema.strict.parse(odd)).toThrow();
    expect(toAccountPnl(AccountPnlSchema.lenient.parse(odd)).policy).toBe(
      'optimistic',
    );
  });

  test('the trading settings and MFA examples parse strictly', () => {
    expect(
      toTradingSettings(
        TradingSettingsSchema.strict.parse({
          maxSlippagePct: { pulse: 25, convictions: 5, predictions: 5 },
        }),
      ),
    ).toEqual({
      maxSlippagePercent: { pulse: '25', convictions: '5', predictions: '5' },
    });
    expect(
      toTradingSettings(
        TradingSettingsSchema.strict.parse({ maxSlippagePct: {} }),
      ),
    ).toEqual({
      maxSlippagePercent: { pulse: null, convictions: null, predictions: null },
    });
    expect(
      toMfaStatus(
        MfaStatusSchema.strict.parse({
          enrolled: false,
          recoveryCodesRemaining: 0,
        }),
      ),
    ).toEqual({ enrolled: false, recoveryCodesRemaining: 0 });
  });
});

describe('the order book holding a market order', () => {
  test.each([true, false])(
    'the live WAITING PLACEMENT frame is an event (strict: %s), with no expiration',
    (strict) => {
      expect(userOrderEvent(WAITING_PLACEMENT, strict)).toEqual({
        topic: 'user',
        type: 'order',
        kind: 'PLACEMENT',
        orderId: LIVE_HASH,
        assetId: LIVE_ASSET,
        market: LIVE_MARKET,
        side: 'BUY',
        price: '0.999',
        outcome: 'YES',
        originalSize: '1.001001',
        sizeMatched: '0',
        status: 'WAITING',
        orderType: 'FAK',
        expiration: null,
        waitExpiresAt: '2026-12-16T16:13:41.776Z',
        reason: null,
        owner: getAddress(LIVE_MAKER),
        makerAddress: getAddress(LIVE_MAKER),
        timestamp: 1797437621726,
      });
    },
  );

  test('the live wait_expired CANCELLATION parses strictly and keeps its reason and sizes', () => {
    expect(userOrderEvent(WAIT_EXPIRED, true)).toMatchObject({
      kind: 'CANCELLATION',
      status: 'CANCELED',
      reason: 'wait_expired',
      originalSize: '1.001001',
      sizeMatched: '0',
      waitExpiresAt: null,
      expiration: null,
    });
  });

  test('a plain CANCELLATION still parses strictly, with no reason', () => {
    expect(userOrderEvent(PLAIN_CANCELLATION, true)).toMatchObject({
      kind: 'CANCELLATION',
      reason: null,
      originalSize: null,
      sizeMatched: null,
    });
  });

  test('an UPDATE while waiting, and the UPDATE of a wait that ended in a partial fill, parse strictly', () => {
    const update = {
      ...WAIT_EXPIRED,
      type: 'UPDATE',
      status: 'WAITING',
      reason: undefined,
    };
    expect(userOrderEvent(update, true)).toMatchObject({
      kind: 'UPDATE',
      status: 'WAITING',
      reason: null,
    });
    const filled = {
      ...WAIT_EXPIRED,
      type: 'UPDATE',
      status: 'MATCHED',
      reason: 'filled',
      size_matched: '0.5',
    };
    expect(userOrderEvent(filled, true)).toMatchObject({
      kind: 'UPDATE',
      status: 'MATCHED',
      reason: 'filled',
      originalSize: '1.001001',
      sizeMatched: '0.5',
    });
  });

  test('an open order WAITING with wait_expires_at parses strictly and maps waitExpiresAt', () => {
    const raw = OpenOrderSchema.strict.parse({
      id: LIVE_HASH,
      market: LIVE_MARKET,
      outcome: 'YES',
      side: 'BUY',
      price: '0.999',
      original_size: '1.001001',
      size_matched: '0',
      status: 'WAITING',
      created_at: 1797437621,
      order_hash: LIVE_HASH,
      asset_id: LIVE_ASSET,
      maker_address: LIVE_MAKER,
      owner: '08cf6c59-27bf-56aa-a6da-ed91b68e5aac',
      expiration: '0',
      order_type: 'FAK',
      wait_expires_at: '1797437621776',
    });
    expect(toOpenOrder(raw)).toMatchObject({
      status: 'WAITING',
      orderType: 'FAK',
      waitExpiresAt: '2026-12-16T16:13:41.776Z',
    });
    const { wait_expires_at: _wait, ...live } = raw;
    expect(toOpenOrder({ ...live, status: 'LIVE' }).waitExpiresAt).toBeNull();
  });

  const placed = {
    success: true,
    errorMsg: null,
    makingAmount: '0',
    takingAmount: '0',
    orderID: LIVE_HASH,
    status: 'delayed',
    transactionsHashes: [],
    tradeIds: [],
  };

  test.each([
    'dust',
    'cap_user',
    'cap_market',
    'cap_global',
    'partial_fill',
    'disabled',
  ])(
    'a placement answer with waitSkipped %s parses strictly and maps it',
    (reason) => {
      const raw = PlaceOrderResponseSchema.strict.parse({
        ...placed,
        waitSkipped: reason,
      });
      expect(toOrderResponse(raw, raw.orderID)).toMatchObject({
        ok: true,
        status: 'delayed',
        waitSkipped: reason,
      });
    },
  );

  test('a placement answer without waitSkipped maps it to null; strict refuses an unknown reason', () => {
    const raw = PlaceOrderResponseSchema.strict.parse(placed);
    expect(toOrderResponse(raw, raw.orderID)).toMatchObject({
      waitSkipped: null,
    });
    expect(() =>
      PlaceOrderResponseSchema.strict.parse({ ...placed, waitSkipped: 'new' }),
    ).toThrow();
    expect(
      PlaceOrderResponseSchema.lenient.parse({ ...placed, waitSkipped: 'new' })
        .waitSkipped,
    ).toBe('new');
  });
});
