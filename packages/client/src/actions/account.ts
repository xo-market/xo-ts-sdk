import { z } from 'zod';
import { withLanded } from '../account/internal';
import type { ActionContext } from '../clients/context';
import {
  AuthRequiredError,
  makeErrorGuard,
  RateLimitError,
  RequestAbortedError,
  RequestRejectedError,
  SigningError,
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
import type { MarketStatusValue } from '../data/accountParams';
import { MAX_PAGE } from '../data/params';
import {
  type AccountPnl,
  type Activity,
  type ApiKey,
  type Balances,
  type MarketPnl,
  type MfaStatus,
  type PortfolioValue,
  type Position,
  type PositionPnl,
  type Profile,
  type ProfilePnl,
  type TradingApprovalsState,
  type TradingSettings,
  toAccountPnl,
  toActivity,
  toApiKey,
  toBalances,
  toMarketPnl,
  toMfaStatus,
  toPortfolioValue,
  toPositionPnl,
  toPositions,
  toProfile,
  toProfilePnl,
  toTradingApprovalsState,
  toTradingSettings,
  toUserPnl,
  toUserStats,
  type UserPnl,
  type UserStats,
} from '../models/account';
import { placementOutcome } from '../orderbook/placement';
import {
  fields,
  flatPages,
  noCursor,
  openForSend,
  pageNumberOf,
  parseInput,
  parseSendInput,
  secureOf,
  underCall,
} from './internal';
import { FetchPublicProfileError, type UsernameRequest } from './profiles';

// The reads of an account: its positions, value, profit and loss, activity, statistics,
// profile, API keys, balances and approvals. A signed-in client reads its own account; the
// positions of any wallet can be read by anyone, from its address.

/**
 * The error union of the reads of an account: the request and options, a read that was
 * cancelled, timed out or refused, an answer that cannot be read, and, on a signed-in client,
 * the sign-in it makes when its API key is refused (`SigningError`) and `client_closed` once it
 * is closed.
 */
export type AccountReadError =
  | UserInputError
  | AuthRequiredError
  | SigningError
  | RequestRejectedError
  | RateLimitError
  | TimeoutError
  | TransportError
  | RequestAbortedError
  | UnexpectedResponseError
  | XoError;
/** The guard of {@link AccountReadError}. */
export const AccountReadError = makeErrorGuard(
  UserInputError,
  AuthRequiredError,
  SigningError,
  RequestRejectedError,
  RateLimitError,
  TimeoutError,
  TransportError,
  RequestAbortedError,
  UnexpectedResponseError,
  XoError,
);

// ---------------------------------------------------------------------------
// listPositions
// ---------------------------------------------------------------------------

/** What {@link PublicClient.listPositions} takes on a client without a wallet. */
export type ListPositionsRequest = {
  /** The wallet whose positions to list: `0x` and 40 hex digits. */
  user: string;
  /**
   * `true` lists only the positions the SDK can redeem now (`Position.redeemable`): their
   * market of the order book is resolved or voided, and the winnings are not claimed. `false`
   * lists only the others.
   */
  redeemable?: boolean;
  /** Only the positions of this market: its condition id, `0x` and 64 hex digits. */
  market?: string;
};

/**
 * What `listPositions` takes on a signed-in client: the same as {@link ListPositionsRequest},
 * and the wallet is the client's own when `user` is left out.
 */
export type SecureListPositionsRequest = {
  /** The wallet whose positions to list. Leave it out for the client's own wallet. */
  user?: string;
  /**
   * `true` lists only the positions the SDK can redeem now (`Position.redeemable`): their
   * market of the order book is resolved or voided, and the winnings are not claimed. `false`
   * lists only the others.
   */
  redeemable?: boolean;
  /** Only the positions of this market: its condition id, `0x` and 64 hex digits. */
  market?: string;
  /**
   * Only the positions in markets of this category, or of one below it: digits, such as the
   * `categoryId` of a pulse series ({@link PublicClient.fetchPulseSeries}). For the client's own
   * wallet only, so not with `user`.
   */
  categoryId?: string;
};

const PositionsSchema = z.strictObject({
  user: fields.address().optional(),
  redeemable: fields.bool().optional(),
  market: fields.conditionId().optional(),
});

const SecurePositionsSchema = PositionsSchema.extend({
  categoryId: fields.id().optional(),
}).refine(
  (input) => input.user === undefined || input.categoryId === undefined,
  {
    path: ['categoryId'],
    error: "is for the client's own wallet: leave out user, or categoryId",
  },
);

/** The error union of {@link PublicClient.listPositions}. */
export type ListPositionsError = AccountReadError;
/** The guard of {@link ListPositionsError}. */
export const ListPositionsError = AccountReadError;

/** The market statuses whose positions pay out or refund once the market is settled. */
const SETTLED: MarketStatusValue[] = ['RESOLVED', 'VOIDED', 'VOIDED_CLOSED'];

/**
 * How many markets a page of the account's own portfolio reads. The public portfolio reads the
 * most it allows, since XO has been seen to answer its first page again for later pages.
 */
const OWN_PAGE_MARKETS = 100;
const PUBLIC_PAGE_MARKETS = 1000;

function positionsOf(
  ctx: ActionContext,
  input: z.output<typeof SecurePositionsSchema>,
  options: RequestOptions | undefined,
): Paginated<Position> {
  const call = parseRequestOptions(options);
  const { user, redeemable } = input;
  const market = input.market?.toLowerCase();
  // Asking for the settled markets alone reads fewer pages; whether the winnings are claimed,
  // and whether the market is one the SDK redeems, is known per position only.
  const settled = redeemable === true ? { marketStatus: SETTLED } : {};
  const category =
    input.categoryId === undefined
      ? {}
      : { categoryId: Number(input.categoryId) };
  const keep = (position: Position): boolean =>
    (redeemable === undefined || position.redeemable === redeemable) &&
    (market === undefined || position.conditionId === market);
  return flatPages(
    toPaginated(
      'positions',
      (cursor) => {
        const page = pageNumberOf(cursor);
        return user === undefined
          ? ctx.data.portfolio.mine(
              { ...settled, ...category, take: OWN_PAGE_MARKETS, page },
              call,
            )
          : ctx.data.portfolio.ofWallet(
              { wallet: user },
              { ...settled, take: PUBLIC_PAGE_MARKETS, page },
              call,
            );
      },
      (row) => toPositions(row).filter(keep),
      { maxPage: MAX_PAGE },
    ),
  );
}

/**
 * Lists the positions of a wallet, by its address.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export function listPositions(
  ctx: ActionContext,
  request: ListPositionsRequest,
  options?: RequestOptions,
): Paginated<Position> {
  const input = parseInput(
    'listPositions',
    request,
    PositionsSchema.required({ user: true }),
  );
  return positionsOf(ctx, input, options);
}

/**
 * Lists the positions of the client's own wallet, or of any wallet by its address.
 *
 * The public documentation is on the `SecureClient` member `listPositions`.
 */
export function secureListPositions(
  ctx: ActionContext,
  request?: SecureListPositionsRequest,
  options?: RequestOptions,
): Paginated<Position> {
  const input = parseInput('listPositions', request, SecurePositionsSchema);
  ctx.secure?.assertOpen();
  return positionsOf(ctx, input, options);
}

// ---------------------------------------------------------------------------
// fetchPortfolioValue
// ---------------------------------------------------------------------------

/** The error union of {@link SecureClient.fetchPortfolioValue}. */
export type FetchPortfolioValueError = AccountReadError;
/** The guard of {@link FetchPortfolioValueError}. */
export const FetchPortfolioValueError = AccountReadError;

/**
 * Reads the account's cash, the value of its positions and its winnings to claim.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchPortfolioValue(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<PortfolioValue> {
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toPortfolioValue(await ctx.data.portfolio.value(undefined, call));
}

// ---------------------------------------------------------------------------
// fetchUserPnl
// ---------------------------------------------------------------------------

/** What {@link SecureClient.fetchUserPnl} takes for the whole account: nothing. */
export type FetchUserPnlRequest = {
  /** Not given: the whole account. */
  marketId?: undefined;
  /** Not given: the whole account. */
  positionId?: undefined;
};

/** What {@link SecureClient.fetchUserPnl} takes for one market. */
export type FetchMarketPnlRequest = {
  /** XO's id for the market: the `id` of a `Market`, or the `marketId` of a `Position`. */
  marketId: string;
  /** Not given with a market. */
  positionId?: undefined;
};

/** What {@link SecureClient.fetchUserPnl} takes for one position. */
export type FetchPositionPnlRequest = {
  /** XO's id for the position: the `positionId` of a `Position`. */
  positionId: string;
  /** Not given with a position. */
  marketId?: undefined;
};

const PnlSchema = z
  .strictObject({
    marketId: fields.id().optional(),
    positionId: fields.id().optional(),
  })
  .superRefine((value, check) => {
    if (value.marketId !== undefined && value.positionId !== undefined) {
      check.addIssue({
        code: 'custom',
        message: 'takes a marketId or a positionId, not both',
        input: value,
      });
    }
  });

/** The error union of {@link SecureClient.fetchUserPnl}. */
export type FetchUserPnlError = AccountReadError;
/** The guard of {@link FetchUserPnlError}. */
export const FetchUserPnlError = AccountReadError;

/**
 * Reads the profit and loss of the account, of one market or of one position.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchUserPnl(
  ctx: ActionContext,
  request?: FetchUserPnlRequest,
  options?: RequestOptions,
): Promise<UserPnl>;
export async function fetchUserPnl(
  ctx: ActionContext,
  request: FetchMarketPnlRequest,
  options?: RequestOptions,
): Promise<MarketPnl>;
export async function fetchUserPnl(
  ctx: ActionContext,
  request: FetchPositionPnlRequest,
  options?: RequestOptions,
): Promise<PositionPnl>;
export async function fetchUserPnl(
  ctx: ActionContext,
  request?:
    | FetchUserPnlRequest
    | FetchMarketPnlRequest
    | FetchPositionPnlRequest,
  options?: RequestOptions,
): Promise<UserPnl | MarketPnl | PositionPnl> {
  const input = parseInput('fetchUserPnl', request, PnlSchema);
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  if (input.marketId !== undefined) {
    return toMarketPnl(await ctx.data.pnl.market(input.marketId, call));
  }
  if (input.positionId !== undefined) {
    const { position } = await ctx.data.pnl.position(input.positionId, call);
    return toPositionPnl(position);
  }
  return toUserPnl(await ctx.data.pnl.summary(undefined, call));
}

// ---------------------------------------------------------------------------
// listActivity
// ---------------------------------------------------------------------------

const ACTIVITY_TYPES = [
  'TRADE',
  'REDEEM',
  'SPLIT',
  'MERGE',
  'TRANSFER_IN',
  'TRANSFER_OUT',
  'REFUND',
  'CREATOR_UNLOCK',
] as const;

/** What {@link SecureClient.listActivity} takes. Every key is optional. */
export type ListActivityRequest = {
  /** Only the activity of this market: XO's id for it, the `id` of a `Market`. */
  marketId?: string;
  /** Only rows of this kind, such as `TRADE` (buys and sells) or `REDEEM`. */
  type?: (typeof ACTIVITY_TYPES)[number];
  /**
   * Only the activity in markets of this category, or of one below it: digits, such as the `categoryId` of a
   * pulse series ({@link PublicClient.fetchPulseSeries}).
   */
  categoryId?: string;
  /** How many rows XO reads for a page, from 1 to 50. */
  pageSize?: number;
};

const ListActivitySchema = z.strictObject({
  marketId: fields.id().optional(),
  type: fields.oneOf(ACTIVITY_TYPES).optional(),
  categoryId: fields.id().optional(),
  pageSize: fields.whole(1, 50).optional(),
});

/** The error union of {@link SecureClient.listActivity}. */
export type ListActivityError = AccountReadError;
/** The guard of {@link ListActivityError}. */
export const ListActivityError = AccountReadError;

/**
 * Lists the account's activity, newest first: its trades, redemptions, splits, merges and
 * transfers.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export function listActivity(
  ctx: ActionContext,
  request?: ListActivityRequest,
  options?: RequestOptions,
): Paginated<Activity> {
  const input = parseInput('listActivity', request, ListActivitySchema);
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  const { type } = input;
  const filters = {
    ...(input.marketId === undefined
      ? {}
      : { marketId: Number(input.marketId) }),
    ...(input.categoryId === undefined
      ? {}
      : { categoryId: Number(input.categoryId) }),
    // XO filters redemptions itself; every other kind is kept here.
    ...(type === 'REDEEM' ? { positionType: 'REDEEM' as const } : {}),
    ...(input.pageSize === undefined ? {} : { take: input.pageSize }),
  };
  return toPaginated(
    'activity',
    (cursor) =>
      ctx.data.activity.marketActivities(
        { ...filters, page: pageNumberOf(cursor) },
        call,
      ),
    (row) => {
      const activity = toActivity(row);
      return type === undefined || activity.type === type
        ? activity
        : undefined;
    },
    { maxPage: MAX_PAGE },
  );
}

// ---------------------------------------------------------------------------
// fetchUserStats (the signed-in variant)
// ---------------------------------------------------------------------------

/**
 * What `fetchUserStats` takes on a signed-in client: a user's `username`, or nothing for the
 * client's own account.
 */
export type SecureFetchUserStatsRequest = {
  /** The user's unique name on XO. Leave it out for the client's own account. */
  username?: string;
};

const UserStatsSchema = z.strictObject({
  username: fields.username().optional(),
});

/**
 * Reads the trading statistics of the client's own account, or of any user by username.
 *
 * The public documentation is on the `SecureClient` member `fetchUserStats`.
 */
export async function secureFetchUserStats(
  ctx: ActionContext,
  request?: SecureFetchUserStatsRequest,
  options?: RequestOptions,
): Promise<UserStats> {
  const input = parseInput('fetchUserStats', request, UserStatsSchema);
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toUserStats(
    input.username === undefined
      ? await ctx.data.activity.stats(call)
      : await ctx.data.profiles.stats(input.username, call),
  );
}

// ---------------------------------------------------------------------------
// fetchProfile
// ---------------------------------------------------------------------------

/** The error union of {@link SecureClient.fetchProfile}. */
export type FetchProfileError = AccountReadError;
/** The guard of {@link FetchProfileError}. */
export const FetchProfileError = AccountReadError;

/**
 * Reads the account's own profile.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchProfile(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<Profile> {
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toProfile(await ctx.data.account.me(call));
}

// ---------------------------------------------------------------------------
// listApiKeys
// ---------------------------------------------------------------------------

/** The error union of {@link SecureClient.listApiKeys}. */
export type ListApiKeysError = AccountReadError;
/** The guard of {@link ListApiKeysError}. */
export const ListApiKeysError = AccountReadError;

/**
 * Lists the account's API keys.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export function listApiKeys(
  ctx: ActionContext,
  options?: RequestOptions,
): Paginated<ApiKey> {
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toPaginated(
    'apiKeys',
    (cursor) => {
      noCursor(cursor);
      return ctx.data.account.apiKeys(call);
    },
    toApiKey,
  );
}

// ---------------------------------------------------------------------------
// fetchBalances
// ---------------------------------------------------------------------------

/** The error union of {@link SecureClient.fetchBalances}. */
export type FetchBalancesError = AccountReadError;
/** The guard of {@link FetchBalancesError}. */
export const FetchBalancesError = AccountReadError;

/**
 * Reads what the order book holds for the account: its cash credit and its outcome shares.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchBalances(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<Balances> {
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toBalances(await ctx.orderbook.getPositions(call));
}

// ---------------------------------------------------------------------------
// fetchTradingApprovalsState
// ---------------------------------------------------------------------------

/** The error union of {@link SecureClient.fetchTradingApprovalsState}. */
export type FetchTradingApprovalsStateError = AccountReadError;
/** The guard of {@link FetchTradingApprovalsStateError}. */
export const FetchTradingApprovalsStateError = AccountReadError;

/**
 * Reads on chain what the account has set up for trading.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchTradingApprovalsState(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<TradingApprovalsState> {
  const call = parseRequestOptions(options);
  const secure = secureOf(ctx, 'fetchTradingApprovalsState');
  secure.assertOpen();
  // The state is what setting the account up would still send: the same reads, and nothing
  // sent. The market manager's approval is not one trading needs, so it is not read.
  const missing = await underCall(call, () => secure.account.setupPlan());
  return toTradingApprovalsState(missing, false);
}

// ---------------------------------------------------------------------------
// fetchAccountPnl, fetchProfilePnl
// ---------------------------------------------------------------------------

/** The error union of {@link SecureClient.fetchAccountPnl}. */
export type FetchAccountPnlError = AccountReadError;
/** The guard of {@link FetchAccountPnlError}. */
export const FetchAccountPnlError = AccountReadError;

/**
 * Reads the account's totals and its open positions, each valued at what selling it now would
 * return.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchAccountPnl(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<AccountPnl> {
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toAccountPnl(await ctx.data.pnl.me(call));
}

/** The error union of {@link PublicClient.fetchProfilePnl}. */
export type FetchProfilePnlError = FetchPublicProfileError;
/** The guard of {@link FetchProfilePnlError}. */
export const FetchProfilePnlError = FetchPublicProfileError;

const ProfilePnlRequestSchema = z.strictObject({ username: fields.username() });

/**
 * Reads the profit and loss of any user by username. No credentials are sent.
 *
 * The public documentation is on the `PublicClient` member of the same name.
 */
export async function fetchProfilePnl(
  ctx: ActionContext,
  request: UsernameRequest,
  options?: RequestOptions,
): Promise<ProfilePnl> {
  const input = parseInput('fetchProfilePnl', request, ProfilePnlRequestSchema);
  const call = parseRequestOptions(options);
  return toProfilePnl(await ctx.data.profiles.pnl(input.username, call));
}

// ---------------------------------------------------------------------------
// fetchTradingSettings, updateTradingSettings
// ---------------------------------------------------------------------------

/** The error union of {@link SecureClient.fetchTradingSettings}. */
export type FetchTradingSettingsError = AccountReadError;
/** The guard of {@link FetchTradingSettingsError}. */
export const FetchTradingSettingsError = AccountReadError;

/**
 * Reads the account's saved max slippage per market family.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchTradingSettings(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<TradingSettings> {
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toTradingSettings(await ctx.data.settings.trading(call));
}

/** A max slippage XO accepts: a percent from 0.1 to 100, with at most one decimal. */
export type SlippagePercent = number | string;

/** What {@link SecureClient.updateTradingSettings} takes. */
export type UpdateTradingSettingsRequest = {
  /**
   * The most a market order may slip, in percent, per family of markets: from 0.1 to 100, with
   * at most one decimal, such as `5` or `'2.5'`. The settings are replaced as a whole: a family
   * left out is cleared, and XO's default applies to it. `{}` clears them all.
   */
  maxSlippagePercent: {
    /** Pulse markets. */
    pulse?: SlippagePercent;
    /** Conviction markets. */
    convictions?: SlippagePercent;
    /** Prediction markets: the markets of the order book. */
    predictions?: SlippagePercent;
  };
};

const PERCENT_MESSAGE =
  'must be a percent from 0.1 to 100 with at most one decimal, as a number or a string';

const slippagePercent = () =>
  z
    .union([z.number(), z.string()], { error: PERCENT_MESSAGE })
    .refine(
      (value) => {
        const text = typeof value === 'number' ? String(value) : value;
        if (!/^[0-9]{1,3}(\.[0-9])?$/.test(text)) {
          return false;
        }
        const percent = Number(text);
        return percent >= 0.1 && percent <= 100;
      },
      { error: PERCENT_MESSAGE },
    )
    .transform(Number);

const UpdateTradingSettingsSchema = z.strictObject({
  maxSlippagePercent: z.strictObject(
    {
      pulse: slippagePercent().optional(),
      convictions: slippagePercent().optional(),
      predictions: slippagePercent().optional(),
    },
    { error: 'must be an object of pulse, convictions and predictions' },
  ),
});

/**
 * The error union of {@link SecureClient.updateTradingSettings}: those of a read. An error says
 * `mayHaveLanded: true` when the settings may have been saved anyway.
 */
export type UpdateTradingSettingsError = AccountReadError;
/** The guard of {@link UpdateTradingSettingsError}. */
export const UpdateTradingSettingsError = AccountReadError;

/**
 * Replaces the account's saved max slippage per market family. Sent once, never retried.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function updateTradingSettings(
  ctx: ActionContext,
  request: UpdateTradingSettingsRequest,
): Promise<TradingSettings> {
  const input = parseSendInput(
    'updateTradingSettings',
    request,
    UpdateTradingSettingsSchema,
  );
  openForSend(ctx, 'updateTradingSettings');
  const { pulse, convictions, predictions } = input.maxSlippagePercent;
  const maxSlippagePct = {
    ...(pulse === undefined ? {} : { pulse }),
    ...(convictions === undefined ? {} : { convictions }),
    ...(predictions === undefined ? {} : { predictions }),
  };
  try {
    return toTradingSettings(
      await ctx.data.settings.updateTrading({ maxSlippagePct }),
    );
  } catch (error) {
    // Refused (4xx) or not sent: nothing was saved. A timeout, a lost connection, a 5xx or an
    // answer that cannot be read: it may have been saved; fetchTradingSettings tells.
    throw error instanceof XoError
      ? withLanded(error, placementOutcome(error) === 'mayHaveLanded')
      : error;
  }
}

// ---------------------------------------------------------------------------
// fetchMfaStatus
// ---------------------------------------------------------------------------

/** The error union of {@link SecureClient.fetchMfaStatus}. */
export type FetchMfaStatusError = AccountReadError;
/** The guard of {@link FetchMfaStatusError}. */
export const FetchMfaStatusError = AccountReadError;

/**
 * Reads whether the account has multi-factor authentication on for its withdrawals.
 *
 * The public documentation is on the `SecureClient` member of the same name.
 */
export async function fetchMfaStatus(
  ctx: ActionContext,
  options?: RequestOptions,
): Promise<MfaStatus> {
  const call = parseRequestOptions(options);
  ctx.secure?.assertOpen();
  return toMfaStatus(await ctx.data.mfa.status(call));
}
