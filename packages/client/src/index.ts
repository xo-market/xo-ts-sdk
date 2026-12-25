// `@xomarket/client`: the universal entry. No Node builtin is reachable from here (the
// Node-only parts live in `@xomarket/client/node`, the signers of a private key or a viem
// account in `@xomarket/client/viem`, the signing kit in `@xomarket/client/signing`).
//
// Explicit names only: never `export *`, and nothing tagged internal or from an
// `internal.ts`. What is here is what a user names to create a client, call it, read what it
// returns or catch what it throws. `test/exports.test.ts` pins the names.
//
// Never write the internal tag itself in a comment here: the declaration build strips every
// statement whose leading comments contain it, and this comment leads the first export.

/**
 * `@xomarket/client`: the two clients (`createPublicClient` and `createSecureClient`), what
 * their members take and return, the order enums, the environment, every error class and the
 * guard of each member's errors. Nothing here needs a Node builtin.
 *
 * @module @xomarket/client
 */

// ---------------------------------------------------------------------------
// The clients
// ---------------------------------------------------------------------------

export { isPublicClient, isSecureClient } from './clients/guards';
export {
  createPublicClient,
  type PublicClient,
  type PublicClientOptions,
} from './clients/public';
export {
  CreateSecureClientError,
  createSecureClient,
  EndAuthenticationError,
  ExportCredentialsError,
  RotateCredentialsError,
  type SecureClient,
  type SecureClientOptions,
  type WalletCredentials,
} from './clients/secure';
export {
  type EnvironmentConfig,
  production,
} from './core/env';
export type { Page, Paginated } from './core/paginated';
export type { RequestOptions } from './core/requestOptions';
export type { RateLimitUpdate } from './core/transport';
export { SDK_VERSION } from './core/version';
export type { Signer } from './wallet/publicSigner';

// ---------------------------------------------------------------------------
// Credentials
// ---------------------------------------------------------------------------

export type {
  BackendCredential,
  CredentialStore,
  StoredCredentials,
} from './auth/store';
export type { OrderbookCredential } from './signing/hmac';

// ---------------------------------------------------------------------------
// Markets, events and the catalog
// ---------------------------------------------------------------------------

export {
  FetchCollateralTokensError,
  FetchPulseStatsError,
  type FetchPulseStatsRequest,
  ListCategoriesError,
  ListPulseMarketsError,
  type ListPulseMarketsRequest,
  ListSubcategoriesError,
  type ListSubcategoriesRequest,
} from './actions/catalog';
export {
  FetchCricketMatchFactsError,
  type FetchCricketMatchFactsRequest,
  FetchEventError,
  type FetchEventRequest,
  FetchSeriesError,
  type FetchSeriesRequest,
  ListEventsError,
  type ListEventsRequest,
  ListSeriesError,
  type ListSeriesRequest,
  ListSubeventsError,
  type ListSubeventsRequest,
} from './actions/events';
export {
  FetchMarketError,
  type FetchMarketRequest,
  FetchMarketTradabilityError,
  type FetchMarketTradabilityRequest,
  ListBrowseItemsError,
  type ListBrowseItemsRequest,
  ListMarketsError,
  type ListMarketsRequest,
  ListSearchResultsError,
  type ListSearchResultsRequest,
  type MarketTradability,
} from './actions/markets';
export {
  FetchPulseBoardError,
  FetchPulsePricesError,
  type FetchPulsePricesRequest,
  FetchPulseRoundError,
  type FetchPulseRoundRequest,
  FetchPulseSeriesError,
  type FetchPulseSeriesRequest,
  ListPulseRoundsError,
  type ListPulseRoundsRequest,
} from './actions/pulse';
export type { TradableReason } from './markets/resolve';
export type { BrowseEvent, BrowseItem } from './models/browse';
export type {
  Category,
  CollateralToken,
  Subcategory,
} from './models/catalog';
export type {
  CricketExtras,
  CricketInnings,
  CricketMatchFacts,
  CricketScorecardRow,
  CricketTeam,
  CricketWicket,
} from './models/cricket';
export type {
  Event,
  EventCreator,
  EventMetrics,
  EventSchedule,
  Series,
} from './models/event';
export type {
  Market,
  MarketEvent,
  MarketFeeSchedule,
  MarketFeeSplit,
  MarketMetrics,
  MarketOutcome,
  MarketOutcomes,
  MarketResolution,
  MarketRewards,
  MarketRewardsProgramme,
  MarketState,
  MarketStatus,
  MarketTag,
  MarketTrading,
} from './models/market';
export type {
  PulseBoardSeries,
  PulseFeedPrices,
  PulseMarket,
  PulseOutcome,
  PulsePriceMethod,
  PulsePricePoint,
  PulseRound,
  PulseRoundDetails,
  PulseRoundStatus,
  PulseSeries,
  PulseSeriesInfo,
  PulseStats,
  PulseStatus,
} from './models/pulse';
export type {
  SearchConviction,
  SearchEvent,
  SearchEventMarket,
  SearchMarket,
  SearchProfile,
  SearchResult,
  SearchSection,
} from './models/search';

// ---------------------------------------------------------------------------
// Order books, prices and trades
// ---------------------------------------------------------------------------

export {
  type AssetRequest,
  type AssetsRequest,
  type ConditionRequest,
  FetchConvictionMarketError,
  type FetchConvictionMarketRequest,
  FetchLastTradePriceError,
  type FetchLastTradePriceRequest,
  FetchLastTradePricesError,
  type FetchLastTradePricesRequest,
  FetchMarketCapacityError,
  type FetchMarketCapacityRequest,
  FetchMidpointError,
  type FetchMidpointRequest,
  FetchMidpointsError,
  type FetchMidpointsRequest,
  FetchOrderBookError,
  type FetchOrderBookRequest,
  FetchOrderBooksError,
  type FetchOrderBooksRequest,
  FetchPriceError,
  type FetchPriceRequest,
  FetchPricesError,
  type FetchPricesRequest,
  FetchSpreadError,
  type FetchSpreadRequest,
  FetchSpreadsError,
  type FetchSpreadsRequest,
  FetchTradingStateError,
  ListPriceHistoryError,
  type ListPriceHistoryRequest,
  ListTradesError,
  type ListTradesRequest,
  type SideInput,
} from './actions/marketData';
export type {
  ConvictionCommitment,
  ConvictionMarket,
  ConvictionOutcome,
  LastTradePrice,
  LastTradePriceForAsset,
  MarketCapacity,
  MarketTrade,
  PositionCapacity,
  PricePoint,
  PricesBySide,
} from './models/marketData';
export type { OrderBook, PriceLevel } from './models/orderBook';
export type { TradingState } from './orderbook/schemas';

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export {
  type BatchOperation,
  CancelAllError,
  CancelMarketOrdersError,
  type CancelMarketOrdersRequest,
  CancelOrderError,
  type CancelOrderRequest,
  CancelOrdersError,
  type CancelOrdersRequest,
  CreateLimitOrderError,
  type CreateLimitOrderRequest,
  CreateMarketOrderError,
  type CreateMarketOrderRequest,
  FetchAccountTradeError,
  type FetchAccountTradeRequest,
  FetchOrderError,
  type FetchOrderRequest,
  ListAccountTradesError,
  type ListAccountTradesRequest,
  ListOpenOrdersError,
  type ListOpenOrdersRequest,
  type MarketBuyOrderRequest,
  type MarketSellOrderRequest,
  type OrderHeartbeat,
  type OrderHeartbeatResponse,
  PlaceLimitOrderError,
  type PlaceLimitOrderRequest,
  PlaceMarketOrderError,
  type PlaceMarketOrderRequest,
  PostOrderBatchError,
  type PostOrderBatchRequest,
  PostOrderError,
  PostOrdersError,
  ReconcileOrderError,
  type ReconcileOrderRequest,
  SendOrderHeartbeatError,
  StartOrderHeartbeatError,
  type StartOrderHeartbeatRequest,
} from './actions/trading';
export { OrderSide, OrderType } from './models/enums';
export type {
  AcceptedOrderResponse,
  BatchOperationResult,
  CancelOrdersResponse,
  OpenOrder,
  OpenOrderStatus,
  OrderPostStatus,
  OrderRejectionCode,
  OrderResponse,
  ReconciledOrder,
  RejectedOrderResponse,
  SignedOrder,
} from './models/orders';
export type {
  MakerOrder,
  Trade,
  TraderSide,
  TradeStatus,
} from './models/trades';
export type { OrderStruct, WireOrder } from './signing/order';

// ---------------------------------------------------------------------------
// The account and its positions
// ---------------------------------------------------------------------------

export {
  AccountReadError,
  FetchAccountPnlError,
  FetchBalancesError,
  type FetchMarketPnlRequest,
  FetchMfaStatusError,
  FetchPortfolioValueError,
  type FetchPositionPnlRequest,
  FetchProfileError,
  FetchProfilePnlError,
  FetchTradingApprovalsStateError,
  FetchTradingSettingsError,
  FetchUserPnlError,
  type FetchUserPnlRequest,
  ListActivityError,
  type ListActivityRequest,
  ListApiKeysError,
  ListPositionsError,
  type ListPositionsRequest,
  type SecureFetchUserStatsRequest,
  type SecureListPositionsRequest,
  type SlippagePercent,
  UpdateTradingSettingsError,
  type UpdateTradingSettingsRequest,
} from './actions/account';
export {
  MergePositionsError,
  type MergePositionsRequest,
  OnchainSendError,
  RedeemAllPositionsError,
  RedeemPositionsError,
  type RedeemPositionsRequest,
  SetupTradingApprovalsError,
  TransferErc20Error,
  type TransferErc20Request,
} from './actions/onchain';
export {
  FetchPublicProfileError,
  FetchUserStatsError,
  type UsernameRequest,
} from './actions/profiles';
export {
  FetchSmartWalletAddressError,
  type FetchSmartWalletAddressRequest,
} from './actions/wallets';
export type {
  AccountPnl,
  AccountPnlPosition,
  AccountPnlQuote,
  AccountPnlTotals,
  Activity,
  ActivityType,
  ApiKey,
  Balances,
  MarketPnl,
  MfaStatus,
  PnlValuation,
  PortfolioValue,
  Position,
  PositionBalance,
  PositionPnl,
  PositionStatus,
  Profile,
  ProfileBadge,
  ProfilePnl,
  ProfilePoints,
  ProfileSocials,
  PublicProfile,
  RedemptionResult,
  TradingApprovalsState,
  TradingSettings,
  TransactionHandle,
  TransactionReceiptSummary,
  UserPnl,
  UserStats,
} from './models/account';

// ---------------------------------------------------------------------------
// Deposits and withdrawals
// ---------------------------------------------------------------------------

export {
  BridgeReadError,
  BridgeSendError,
  type BridgeTransferRequest,
  type BridgeWithdrawal,
  FetchBridgeTransferError,
  FetchDepositAddressesError,
  ListBridgeHistoryError,
  type ListBridgeHistoryRequest,
  ListBridgeTransfersError,
  type ListBridgeTransfersRequest,
  ListDepositAssetsError,
  ListWithdrawAssetsError,
  WaitForBridgeTransferError,
  type WaitForBridgeTransferOptions,
  WithdrawError,
  type WithdrawRequest,
} from './actions/bridge';
export type {
  BridgeAsset,
  BridgeDirection,
  BridgeHistoryItem,
  BridgeLeg,
  BridgeTransfer,
  BridgeTransferStatus,
  ChainFamily,
  DepositAddress,
} from './models/funds';

// ---------------------------------------------------------------------------
// Liquidity rewards
// ---------------------------------------------------------------------------

export {
  FetchMarketRewardsEpochError,
  type FetchMarketRewardsEpochRequest,
  FetchMarketRewardsError,
  type FetchMarketRewardsRequest,
  FetchRewardGroupError,
  type FetchRewardGroupRequest,
  FetchRewardsLeaderboardStandingError,
  type FetchRewardsLeaderboardStandingRequest,
  FetchUserRewardsEpochError,
  type FetchUserRewardsEpochRequest,
  FetchUserRewardsError,
  type FetchUserRewardsRequest,
  ListMarketRewardsMakersError,
  type ListMarketRewardsMakersRequest,
  ListMarketRewardsOrdersError,
  type ListMarketRewardsOrdersRequest,
  ListRewardGroupsError,
  type ListRewardGroupsRequest,
  ListRewardPoolsError,
  ListRewardsLeaderboardError,
  type ListRewardsLeaderboardRequest,
  ListUserRewardsOrdersError,
  type ListUserRewardsOrdersRequest,
  type SecureFetchUserRewardsEpochRequest,
  type SecureFetchUserRewardsRequest,
  type SecureListUserRewardsOrdersRequest,
} from './actions/rewards';
export type {
  MarketRewardsDetails,
  MarketRewardsEpoch,
  RewardAmount,
  RewardBonus,
  RewardCurrency,
  RewardDayStatus,
  RewardGroup,
  RewardGroupProduct,
  RewardInactiveReason,
  RewardLifetime,
  RewardPayoutStatus,
  RewardPool,
  RewardPoolMarket,
  RewardProgramme,
  RewardProgrammeStatus,
  RewardsDay,
  RewardsEpochRail,
  RewardsLeaderboardEntry,
  RewardsLeaderboardStanding,
  RewardsMaker,
  RewardsOrder,
  RewardsOrderExit,
  RewardsUserProfile,
  RewardTerms,
  UserCpRewards,
  UserRewards,
  UserRewardsDay,
  UserRewardsEpoch,
  UserRewardsEpochMarket,
  UserRewardsTotal,
  UserUsdcRewards,
} from './models/rewards';

// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------

export {
  FetchSharedStoryError,
  type FetchSharedStoryRequest,
  FetchStoryBoostsError,
  FetchStoryFixtureMarketsError,
  type FetchStoryFixtureMarketsRequest,
  FetchStoryFixturePricesError,
  FetchStoryLimitsError,
  FetchStoryQuoteError,
  FetchStoryQuotePreviewError,
  type FetchStoryQuotePreviewRequest,
  type FetchStoryQuoteRequest,
  FetchStorySearchResultsError,
  type FetchStorySearchResultsRequest,
  ListMyStoriesError,
  type ListMyStoriesRequest,
  ListStoryFixturesError,
  ListStoryPacksError,
  ListStoryWinsError,
  type ListStoryWinsRequest,
  type MyStoriesFilter,
  PlaceStoryError,
  type PlaceStoryRequest,
  type PlaceStoryResult,
  ShareStoryError,
  type ShareStoryRequest,
  type ShareStoryResult,
  StoryListError,
  StoryReadError,
  type StoryWinsPeriod,
  type StoryWinsSort,
} from './actions/stories';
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
} from './models/stories';

// ---------------------------------------------------------------------------
// Realtime
// ---------------------------------------------------------------------------

export {
  type ActivitySubscriptionSpec,
  CloseSubscriptionsError,
  type EventOf,
  type ExactSpecs,
  type MarketSubscriptionSpec,
  type PortfolioSubscriptionSpec,
  type PublicSubscriptionSpec,
  type PulsePricesSubscriptionSpec,
  type PulseSubscriptionSpec,
  SubscribeError,
  type SubscriptionSpec,
  type UserSubscriptionSpec,
} from './actions/subscriptions';
export type {
  ActivityEvent,
  LastTradePriceEvent,
  MarketBookEvent,
  MarketTopicEvent,
  PortfolioEvent,
  PriceChange,
  PriceChangeEvent,
  PulseEvent,
  PulsePriceEvent,
  PulseRoundOpenedEvent,
  PulseRoundResolvedEvent,
  ReconnectedInfo,
  SubscriptionEvent,
  SubscriptionHandle,
  SubscriptionTopic,
  UserEvent,
  UserOrderEvent,
  UserOrderEventKind,
  UserTradeEvent,
} from './models/realtime';

// ---------------------------------------------------------------------------
// Errors: every class, and the type of the guards
// ---------------------------------------------------------------------------

export { MintedKeyError } from './auth/backendAuth';
export {
  AuthRequiredError,
  type ErrorGuard,
  PaginationLimitError,
  RateLimitError,
  RequestAbortedError,
  RequestRejectedError,
  SigningError,
  TimeoutError,
  TransactionFailedError,
  TransportError,
  UnexpectedResponseError,
  UserInputError,
  XoError,
  type XoErrorOptions,
} from './core/errors';
export {
  BatchOpsIncompleteError,
  BatchPlaceIncompleteError,
  PlacementError,
} from './orderbook/placement';

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

export type {
  ConditionId,
  DecimalString,
  OrderHash,
  Service,
  TokenId,
} from './core/types';
