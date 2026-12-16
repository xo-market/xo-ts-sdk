// Response schemas of the account routes: the account's own profile (`GET /users/me`), its
// API keys, the public profile of any user and the trading statistics, the account PnL
// (`GET /users/me/pnl`, and any public profile's), the trading settings and the MFA status. The conventions are
// those of `schemas.ts`; the money-like fields (`userVolume`, PnL, volume) are whole-unit
// USD `DecimalString`s, and conviction points are decimal text or numbers as the backend
// sends them.

import { z } from 'zod';
import {
  defineSchema,
  type EnumFactory,
  type ObjFactory,
} from '../core/schema';
import type { DecimalString } from '../core/types';
import { MARKET_STATUS_VALUES } from './portfolioSchemas';
import { arrayOf, decimalString, type MarketStatus, pageOf } from './schemas';

const timestamp = z.string();

// ---------------------------------------------------------------------------
// The account
// ---------------------------------------------------------------------------

/** The connected social handles of a user, without the `@`; `null` is not connected. */
export interface UserSocials {
  /** X (Twitter). */
  x: string | null;
  tiktok: string | null;
  instagram: string | null;
  discord: string | null;
}

const socialsSchema = (obj: ObjFactory) =>
  obj({
    x: z.string().nullable(),
    tiktok: z.string().nullable(),
    instagram: z.string().nullable(),
    discord: z.string().nullable(),
  });

/** A market whose conviction points are accruing and not yet settled. */
export interface UnsettledCpMarket {
  marketId: number;
  contractMarketId: string;
  title: string | null;
  status: string | null;
  unsettledCp: DecimalString;
  lifetimeEarnedCp: DecimalString;
}

/**
 * The account, as `GET /users/me` answers by default: the identity, the points, the liked
 * markets and the conviction-point accrual. The positions and the history are left out (the
 * route fills them only for its legacy `view=full`): use `portfolio.mine()`,
 * `activity.stats()` and `activity.mine()`.
 */
export interface AccountProfile {
  id: number;
  username: string;
  name?: string | null;
  /** The account's wallet address. */
  walletPublicKey: string;
  /** The Privy user id (`did:privy:…`). */
  privyId?: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'INACTIVE' | (string & {});
  verified: boolean;
  /** Holds the OG role (top 5% of the daily leaderboard). */
  isOg: boolean;
  isAmbassador: boolean;
  socials: UserSocials;
  referralCode?: string | null;
  bio?: string | null;
  profilePictureUrl: string | null;
  roosterColor: string;
  /**
   * Whether the account has access; the backend answers 403 `User does not have access` to an
   * account without it. The auth review of 19 October 2026 agreed to remove the has-access
   * logic, so the backend may stop sending it.
   */
  hasAccess?: boolean;
  /** Whether the profile is hidden from the public routes. */
  isPrivate: boolean;
  /** The invite code the account signed up with. */
  usedInviteCode?: string | null;
  /** May be missing: the same review agreed to remove the invitation logic. */
  inviteCodeId?: string | null;
  hasEnteredReferralCode: boolean;
  lastActiveAt?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Total volume in USD. */
  userVolume: DecimalString;
  /** Database ids of the markets the account liked. */
  likedMarketIds: number[];
  /** Always empty here: the SDK asks for the slim profile (see `activity.mine()`). */
  positionHistory: unknown[];
  /** Always empty here: the SDK asks for the slim profile (see `portfolio.mine()`). */
  currentPositions: unknown[];
  userPoints: {
    currentPoints: DecimalString;
    totalPointsEarned: DecimalString;
  };
  /** Zeros here: the SDK asks for the slim profile. */
  stats: {
    totalPositions: number;
    activePositions: number;
    totalVolumeTraded: DecimalString;
    totalRedeemed: DecimalString;
    marketsParticipated: number;
    totalComments: number;
    totalRedeems: number;
  };
  /** Conviction points. */
  cpPoints: number;
  tier: string;
  score: number;
  totalUnsettledCp?: DecimalString;
  cpAccrualMarketsCount?: number;
  unsettledCpMarkets?: UnsettledCpMarket[];
}

export const AccountProfileSchema = defineSchema<AccountProfile>(
  (obj, enumOf) =>
    obj({
      id: z.number(),
      username: z.string(),
      name: z.string().nullish(),
      walletPublicKey: z.string(),
      privyId: z.string().nullish(),
      status: enumOf(['ACTIVE', 'SUSPENDED', 'BANNED', 'INACTIVE']),
      verified: z.boolean(),
      isOg: z.boolean(),
      isAmbassador: z.boolean(),
      socials: socialsSchema(obj),
      referralCode: z.string().nullish(),
      bio: z.string().nullish(),
      profilePictureUrl: z.string().nullable(),
      roosterColor: z.string(),
      hasAccess: z.boolean().optional(),
      isPrivate: z.boolean(),
      usedInviteCode: z.string().nullish(),
      // Mainnet sends a number; read as text, like the other ids.
      inviteCodeId: z
        .union([z.string(), z.number().transform((id) => String(id))])
        .nullish(),
      hasEnteredReferralCode: z.boolean(),
      lastActiveAt: timestamp.nullish(),
      lastLoginAt: timestamp.nullish(),
      createdAt: timestamp,
      updatedAt: timestamp,
      userVolume: decimalString,
      likedMarketIds: z.array(z.number()),
      positionHistory: z.array(z.unknown()),
      currentPositions: z.array(z.unknown()),
      userPoints: obj({
        currentPoints: decimalString,
        totalPointsEarned: decimalString,
      }),
      stats: obj({
        totalPositions: z.number(),
        activePositions: z.number(),
        totalVolumeTraded: decimalString,
        totalRedeemed: decimalString,
        marketsParticipated: z.number(),
        totalComments: z.number(),
        totalRedeems: z.number(),
      }),
      cpPoints: z.number(),
      tier: z.string(),
      score: z.number(),
      totalUnsettledCp: decimalString.optional(),
      cpAccrualMarketsCount: z.number().optional(),
      unsettledCpMarkets: z
        .array(
          obj({
            marketId: z.number(),
            contractMarketId: z.string(),
            title: z.string().nullable(),
            status: z.string().nullable(),
            unsettledCp: decimalString,
            lifetimeEarnedCp: decimalString,
          }),
        )
        .optional(),
    }),
);

/**
 * The metadata of one API key of the account (never the key itself). `id` is text, like
 * the `id` of a backend credential, so the two compare directly.
 */
export interface ApiKeyInfo {
  id: string;
  name: string;
  /** The first characters of the key, for recognising it in a list. */
  prefix: string;
  scopes: Array<'account:read' | 'account:write' | (string & {})>;
  expiresAt: string;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  /** `null` while the key is not revoked. */
  revokedAt: string | null;
  createdVia: 'privy' | 'wallet_signature' | (string & {});
  createdAt: string;
}

export const ApiKeysSchema = arrayOf<ApiKeyInfo>((obj, enumOf) =>
  obj({
    id: z.number().transform((id) => String(id)),
    name: z.string(),
    prefix: z.string(),
    scopes: z.array(enumOf(['account:read', 'account:write'])),
    expiresAt: timestamp,
    lastUsedAt: timestamp.nullable(),
    lastUsedIp: z.string().nullable(),
    revokedAt: timestamp.nullable(),
    createdVia: enumOf(['privy', 'wallet_signature']),
    createdAt: timestamp,
  }),
);

// ---------------------------------------------------------------------------
// Public profiles and statistics
// ---------------------------------------------------------------------------

/** A stable profile badge (Catalyst, or any boarding-pass tier as Hatchling). */
export interface ProfileBadge {
  key: 'CATALYST' | 'HATCHLING' | (string & {});
  /** Earned and not revoked. */
  earned: boolean;
  isRevoked: boolean;
  notes?: string;
  /** The on-chain achievement token id, when applicable. */
  tokenId?: number;
}

/** The state of one boarding-pass NFT tier. */
export interface BoardingPassTier {
  key:
    | 'BOARDING_PASS_ECONOMY'
    | 'BOARDING_PASS_BUSINESS'
    | 'BOARDING_PASS_FIRST'
    | 'BOARDING_PASS_PRIVATE'
    | (string & {});
  tokenId: number;
  earned: boolean;
  isRevoked: boolean;
  notes?: string;
}

/** A legacy on-chain badge record. */
export interface LegacyBadge {
  type: string;
  isRevoked: boolean;
  notes?: string;
}

/**
 * The public profile of a user. When the profile is private, the bio, the socials and the
 * badge lists come back `null` (or left out).
 */
export interface PublicProfile {
  id: number;
  username: string;
  name?: string | null;
  bio?: string | null;
  profilePictureUrl?: string | null;
  verified: boolean;
  /** Holds the OG role (top 5% of the daily leaderboard). */
  isOg: boolean;
  isPrivate: boolean;
  profileBadges?: ProfileBadge[] | null;
  boardingPassTiers?: BoardingPassTier[] | null;
  badges?: LegacyBadge[] | null;
  /** The earned badge keys. */
  achievements?: string[] | null;
  socials?: UserSocials | null;
  /** Conviction points. */
  cpPoints?: number;
  tier?: string;
}

export const PublicProfileSchema = defineSchema<PublicProfile>((obj, enumOf) =>
  obj({
    id: z.number(),
    username: z.string(),
    name: z.string().nullish(),
    bio: z.string().nullish(),
    profilePictureUrl: z.string().nullish(),
    verified: z.boolean(),
    isOg: z.boolean(),
    isPrivate: z.boolean(),
    profileBadges: z
      .array(
        obj({
          key: enumOf(['CATALYST', 'HATCHLING']),
          earned: z.boolean(),
          isRevoked: z.boolean(),
          notes: z.string().optional(),
          tokenId: z.number().optional(),
        }),
      )
      .nullish(),
    boardingPassTiers: z
      .array(
        obj({
          key: enumOf([
            'BOARDING_PASS_ECONOMY',
            'BOARDING_PASS_BUSINESS',
            'BOARDING_PASS_FIRST',
            'BOARDING_PASS_PRIVATE',
          ]),
          tokenId: z.number(),
          earned: z.boolean(),
          isRevoked: z.boolean(),
          notes: z.string().optional(),
        }),
      )
      .nullish(),
    badges: z
      .array(
        obj({
          type: z.string(),
          isRevoked: z.boolean(),
          notes: z.string().optional(),
        }),
      )
      .nullish(),
    achievements: z.array(z.string()).nullish(),
    socials: socialsSchema(obj).nullish(),
    cpPoints: z.number().optional(),
    tier: z.string().optional(),
  }),
);

/**
 * Trading statistics of an account: `pnl` and `volume` are USD amounts, and `null` when the
 * indexer has no figure. `winRate` is not computed yet and is always `null`.
 */
export interface UserStats {
  pnl: DecimalString | null;
  volume: DecimalString | null;
  marketsTraded: number | null;
  winRate: number | null;
}

export const UserStatsSchema = defineSchema<UserStats>((obj) =>
  obj({
    pnl: decimalString.nullable(),
    volume: decimalString.nullable(),
    marketsTraded: z.number().nullable(),
    winRate: z.number().nullable(),
  }),
);

/** One finished deposit or withdrawal, from `GET /users/me/bridge-activities`. */
export interface BridgeActivity {
  activityType: 'deposit' | 'withdrawal' | (string & {});
  status: 'SUCCESS' | 'FAILED' | (string & {});
  /** In dollars, two decimals. */
  amountUsd: string;
  /** The bridge's id for it, or a hash. */
  transactionHash: string;
  originChainId: number;
  /** The on-chain hash, when known. */
  onchainTransactionHash: string | null;
  /** When it finished. */
  date: string;
  /** Conviction points earned (deposits); nullable 2-decimal string. */
  cpEarned?: string | null;
}

export const BridgeActivitiesPageSchema = pageOf<BridgeActivity>(
  (obj, enumOf) =>
    obj({
      activityType: enumOf(['deposit', 'withdrawal']),
      status: enumOf(['SUCCESS', 'FAILED']),
      amountUsd: z.string(),
      transactionHash: z.string(),
      originChainId: z.number(),
      onchainTransactionHash: z.string().nullable(),
      date: z.string(),
      cpEarned: z.string().nullish(),
    }),
);

// ---------------------------------------------------------------------------
// Account PnL (`GET /users/me/pnl`, `GET /profiles/:username/pnl`)
// ---------------------------------------------------------------------------

/** How many open positions were valued, and how. */
export interface AccountPnlCoverage {
  positions: number;
  /** Valued at what selling them now would return, after estimated fees. */
  byBook: number;
  /** Valued at a final or pending payout. */
  byPayout: number;
  /** Valued at the mark price, since they cannot be sold now. */
  byMark: number;
  unvalued: number;
}

/** The account-wide totals, in USD with 6 decimals; `null` is unknown, never zero. */
export interface AccountPnlTotals {
  /** Wallet USDC. */
  cash: DecimalString | null;
  positionsValue: DecimalString | null;
  /** Unclaimed final payouts. */
  claimable: DecimalString;
  /** `cash + positionsValue + claimable`. */
  portfolioValue: DecimalString | null;
  /** All-time trading realized PnL: sales and settlements. */
  realizedPnl: DecimalString | null;
  /** Creator, refund and creator-fee income, kept out of the trading PnL. */
  otherIncome: DecimalString | null;
  /** The open positions' unrealized PnL, plus `unclaimedPnl`. */
  unrealizedPnl: DecimalString | null;
  /** Won or voided holdings not claimed yet: payout minus remaining cost. */
  unclaimedPnl: DecimalString | null;
  /** `realizedPnl + unrealizedPnl`. */
  totalPnl: DecimalString | null;
  /** Every figure known, and every position valued by its book or payout. */
  complete: boolean;
  coverage: AccountPnlCoverage;
}

/** The quote for selling the part of a holding that can sell now. */
export interface AccountPnlPartialQuote {
  shares: DecimalString;
  netProceeds: DecimalString;
  assignedCost: DecimalString;
  pnl: DecimalString;
}

/** What selling the whole holding now would return, from the order book. */
export interface AccountPnlQuote {
  /** Shares the book can absorb now. */
  fillableShares: DecimalString;
  grossProceeds: DecimalString | null;
  /** The estimated taker fee of the sale. */
  estimatedFees: DecimalString | null;
  netProceeds: DecimalString | null;
  partial: AccountPnlPartialQuote | null;
  /** The book has bids, and all of them are the holder's own. */
  onlyOwnBids: boolean;
  /** When the book was read. */
  bookAsOf: string | null;
}

/** How a position was valued. */
export type AccountPnlValuation =
  | 'executable'
  | 'partial'
  | 'no_executable_quote'
  | 'shares_reserved'
  | 'pending'
  | 'settled'
  | 'unavailable'
  | 'product'
  | 'trading_paused'
  | 'trading_closed'
  | (string & {});

/** One open position. */
export interface AccountPnlPosition {
  positionId: number | null;
  /** The market key: a lower-case bytes32 condition id for a market of the order book. */
  contractMarketId: string;
  /** 0 is Yes, 1 is No. */
  outcomeIndex: number | null;
  marketType: number | null;
  marketStatus: MarketStatus | null;
  shares: DecimalString;
  /** The order book's free shares, after reservations (order book markets only). */
  freeShares: DecimalString | null;
  /** The remaining cost, buy fees included. */
  remainingCost: DecimalString | null;
  realizedPnl: DecimalString | null;
  value: DecimalString | null;
  unrealizedPnl: DecimalString | null;
  totalPnl: DecimalString | null;
  valuation: AccountPnlValuation;
  valuedBy: 'book' | 'payout' | 'mark' | (string & {}) | null;
  quote: AccountPnlQuote | null;
}

/** `GET /users/me/pnl`: the account's totals and one row per open position. */
export interface AccountPnl {
  /** When the inputs were read. */
  asOf: string;
  /** How positions that cannot sell now are treated: at the mark price, or unvalued. */
  policy: 'mark' | 'strict' | (string & {});
  /** Always account-wide. */
  totals: AccountPnlTotals;
  positions: AccountPnlPosition[];
}

const VALUATIONS = [
  'executable',
  'partial',
  'no_executable_quote',
  'shares_reserved',
  'pending',
  'settled',
  'unavailable',
  'product',
  'trading_paused',
  'trading_closed',
] as const;

const accountPnlSchema = (obj: ObjFactory, enumOf: EnumFactory) =>
  obj({
    asOf: timestamp,
    policy: enumOf(['mark', 'strict']),
    totals: obj({
      cash: decimalString.nullable(),
      positionsValue: decimalString.nullable(),
      claimable: decimalString,
      portfolioValue: decimalString.nullable(),
      realizedPnl: decimalString.nullable(),
      otherIncome: decimalString.nullable(),
      unrealizedPnl: decimalString.nullable(),
      unclaimedPnl: decimalString.nullable(),
      totalPnl: decimalString.nullable(),
      complete: z.boolean(),
      coverage: obj({
        positions: z.number(),
        byBook: z.number(),
        byPayout: z.number(),
        byMark: z.number(),
        unvalued: z.number(),
      }),
    }),
    positions: z.array(
      obj({
        positionId: z.number().nullable(),
        contractMarketId: z.string(),
        outcomeIndex: z.number().nullable(),
        marketType: z.number().nullable(),
        marketStatus: enumOf(MARKET_STATUS_VALUES).nullable(),
        shares: decimalString,
        freeShares: decimalString.nullable(),
        remainingCost: decimalString.nullable(),
        realizedPnl: decimalString.nullable(),
        value: decimalString.nullable(),
        unrealizedPnl: decimalString.nullable(),
        totalPnl: decimalString.nullable(),
        valuation: enumOf(VALUATIONS),
        valuedBy: enumOf(['book', 'payout', 'mark']).nullable(),
        quote: obj({
          fillableShares: decimalString,
          grossProceeds: decimalString.nullable(),
          estimatedFees: decimalString.nullable(),
          netProceeds: decimalString.nullable(),
          partial: obj({
            shares: decimalString,
            netProceeds: decimalString,
            assignedCost: decimalString,
            pnl: decimalString,
          }).nullable(),
          onlyOwnBids: z.boolean(),
          bookAsOf: timestamp.nullable(),
        }).nullable(),
      }),
    ),
  });

export const AccountPnlSchema = defineSchema<AccountPnl>((obj, enumOf) =>
  accountPnlSchema(obj, enumOf),
);

/**
 * `GET /profiles/:username/pnl`: the same PnL for any user. A private profile answers
 * `hidden: true` and `pnl: null` to everyone but a signed-in web session of its owner.
 */
export interface ProfilePnl {
  hidden: boolean;
  pnl: AccountPnl | null;
}

export const ProfilePnlSchema = defineSchema<ProfilePnl>((obj, enumOf) =>
  obj({
    hidden: z.boolean(),
    pnl: accountPnlSchema(obj, enumOf).nullable(),
  }),
);

// ---------------------------------------------------------------------------
// Trading settings and MFA
// ---------------------------------------------------------------------------

/**
 * `GET` and `PUT /users/me/trading-settings`: the saved max slippage, in percent, per market
 * family. A family with nothing saved is left out (XO's default applies).
 */
export interface TradingSettings {
  maxSlippagePct: {
    pulse?: number;
    convictions?: number;
    predictions?: number;
  };
}

export const TradingSettingsSchema = defineSchema<TradingSettings>((obj) =>
  obj({
    maxSlippagePct: obj({
      pulse: z.number().optional(),
      convictions: z.number().optional(),
      predictions: z.number().optional(),
    }),
  }),
);

/** `GET /mfa/status`: whether withdrawal MFA is on, and the unused recovery codes. */
export interface MfaStatus {
  enrolled: boolean;
  /** 0 when MFA is off. */
  recoveryCodesRemaining: number;
}

export const MfaStatusSchema = defineSchema<MfaStatus>((obj) =>
  obj({
    enrolled: z.boolean(),
    recoveryCodesRemaining: z.number(),
  }),
);
