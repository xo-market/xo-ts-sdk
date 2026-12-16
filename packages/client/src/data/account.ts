import type { Paginator } from '../core/paginate';
import type { CallOptions } from '../core/requestOptions';
import { usernameSegment } from './accountParams';
import {
  type AccountProfile,
  AccountProfileSchema,
  type ApiKeyInfo,
  ApiKeysSchema,
  BridgeActivitiesPageSchema,
  type BridgeActivity,
  type MfaStatus,
  MfaStatusSchema,
  type ProfilePnl,
  ProfilePnlSchema,
  type PublicProfile,
  PublicProfileSchema,
  type TradingSettings,
  TradingSettingsSchema,
  type UserStats,
  UserStatsSchema,
} from './accountSchemas';
import type { DataDeps } from './internal';
import { paged, singlePage } from './pages';
import { closedQuery, type Field, field } from './params';

/** The filters of {@link AccountApi.bridgeActivities}. */
export type BridgeActivitiesParams = {
  /** Finished on or after this time (ISO 8601). */
  dateFrom?: string;
  /** Finished on or before this time; a bare date covers the whole UTC day. */
  dateTo?: string;
  take?: number;
  page?: number;
};

const BRIDGE_ACTIVITIES_SPEC = {
  dateFrom: field.str(),
  dateTo: field.str(),
  take: field.int(1, 100),
  page: field.int(1),
} satisfies Record<keyof BridgeActivitiesParams, Field>;

/**
 * The account itself: its profile and its API keys. Every method is a `shared` route
 * (`account:read`): it is sent with the session's backend key, and fails at once with an
 * `AuthRequiredError` when the session has neither a signer nor a key.
 */
export class AccountApi {
  /** @internal Made by `DataClient`, which owns the transport and the session. */
  constructor(private readonly deps: DataDeps) {}

  /**
   * The account's profile (`GET /users/me`): identity, wallet, points, tier and the
   * conviction-point accrual. Positions and history are not in it: see
   * `DataClient.portfolio` and `DataClient.activity`.
   */
  async me(call?: CallOptions): Promise<AccountProfile> {
    return this.deps.get('account.me', AccountProfileSchema, { call });
  }

  /**
   * The account's finished deposits and withdrawals (`GET /users/me/bridge-activities`),
   * newest first, page by page.
   */
  bridgeActivities(
    params?: BridgeActivitiesParams,
    call?: CallOptions,
  ): Paginator<BridgeActivity> {
    const query = closedQuery(
      'account.bridgeActivities',
      params,
      BRIDGE_ACTIVITIES_SPEC,
    );
    return paged(
      this.deps,
      'account.bridgeActivities',
      BridgeActivitiesPageSchema,
      query,
      { call },
    );
  }

  /**
   * The metadata of the account's API keys (`GET /auth/api-keys`, `account:read`), newest
   * first, revoked and expired ones included. One page. The key itself is never listed.
   *
   * **The backend lists at most 100 keys**, the newest 100 by creation time, revoked and
   * expired ones counting, so on an account that has made many keys an old key can be missing
   * from the list (a long-lived key given as `credentials.backend.apiKey`, for one).
   */
  apiKeys(call?: CallOptions): Paginator<ApiKeyInfo> {
    return singlePage(
      () => this.deps.get('account.apiKeys', ApiKeysSchema, { call }),
      (raw) => raw,
    );
  }
}

/** The public profiles of users. No credentials are sent. */
export class ProfilesApi {
  /** @internal Made by `DataClient`, which owns the transport and the session. */
  constructor(private readonly deps: DataDeps) {}

  /**
   * The public profile of a user by username (`GET /profiles/:username`): display name, bio,
   * picture, badges, socials and conviction points. A private profile has the bio, socials
   * and badges `null`.
   *
   * @throws {UserInputError} For an empty or malformed username, before any request.
   * @throws {RequestRejectedError} Status 404, when there is no such user.
   */
  async get(username: string, call?: CallOptions): Promise<PublicProfile> {
    return this.deps.get('profiles.get', PublicProfileSchema, {
      params: { username: usernameSegment(username) },
      call,
    });
  }

  /**
   * A user's trading statistics (`GET /profiles/:username/stats`): PnL, volume and markets
   * traded.
   *
   * @throws {UserInputError} For an empty or malformed username, before any request.
   * @throws {RequestRejectedError} Status 404, when there is no such user.
   */
  async stats(username: string, call?: CallOptions): Promise<UserStats> {
    return this.deps.get('profiles.stats', UserStatsSchema, {
      params: { username: usernameSegment(username) },
      call,
    });
  }

  /**
   * A user's PnL (`GET /profiles/:username/pnl`): the same answer as `pnl.me()` for the
   * account, under `pnl`. A private profile answers `hidden: true` and `pnl: null`: only a
   * signed-in web session of its owner sees it, never an API key.
   *
   * @throws {UserInputError} For an empty or malformed username, before any request.
   * @throws {RequestRejectedError} Status 404, when there is no such user.
   */
  async pnl(username: string, call?: CallOptions): Promise<ProfilePnl> {
    return this.deps.get('profiles.pnl', ProfilePnlSchema, {
      params: { username: usernameSegment(username) },
      call,
    });
  }
}

/**
 * The account's settings. Both routes are `shared`: the read needs `account:read`, the write
 * `account:write`.
 */
export class SettingsApi {
  /** @internal Made by `DataClient`, which owns the transport and the session. */
  constructor(private readonly deps: DataDeps) {}

  /**
   * The saved max slippage, in percent, per market family
   * (`GET /users/me/trading-settings`). A family with nothing saved is left out.
   */
  async trading(call?: CallOptions): Promise<TradingSettings> {
    return this.deps.get('settings.trading', TradingSettingsSchema, { call });
  }

  /**
   * Replaces the saved max slippage (`PUT /users/me/trading-settings`, `account:write`): a
   * family left out is cleared. Sent once, never retried. The body goes as it is given: the
   * caller checks it.
   *
   * @throws {RequestRejectedError} Status 400 for a value outside 0.1 to 100 or with more than
   *   one decimal, or an unknown family; 403 for a key without `account:write`.
   */
  async updateTrading(body: TradingSettings): Promise<TradingSettings> {
    return this.deps.put('settings.updateTrading', TradingSettingsSchema, {
      body,
    });
  }
}

/** Multi-factor authentication. The status is `shared` (`account:read`). */
export class MfaApi {
  /** @internal Made by `DataClient`, which owns the transport and the session. */
  constructor(private readonly deps: DataDeps) {}

  /** Whether the account has withdrawal MFA on (`GET /mfa/status`). */
  async status(call?: CallOptions): Promise<MfaStatus> {
    return this.deps.get('mfa.status', MfaStatusSchema, { call });
  }
}
