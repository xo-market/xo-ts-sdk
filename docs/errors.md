# Errors

## Tell errors apart

Every error the SDK throws is an `XoError`, with a `code` that stays the same between releases.

<!-- snippet: docs/snippets/errors.ts#tell-apart -->
```ts
try {
  return await client.fetchMarket({ slug });
} catch (error) {
  if (error instanceof RequestRejectedError && error.status === 404) {
    return null;
  }
  throw error;
}
```

A `UserInputError` means nothing was sent. A `RequestRejectedError` means a service answered with an
error, and its `code` is the service's own. Each method's errors also have a guard, such as
`FetchMarketError.isError`.

Errors are safe to log, since keys and secrets are removed. To report a problem, send the `code`,
`message` and `requestId` to gm@xo.market.

## If `mayHaveLanded` is true

The order, cancel, transaction or withdrawal may have gone through. The SDK never sends it again.
Reconcile it before you send anything again:

- Order: `reconcileOrder({ orderHash: error.orderHash })`. A `not_found` is not proof, so check
  again later.
- Cancel: read `listOpenOrders()`.
- Transaction: look up `error.transactionHash`, or your signer's transaction with `error.nonce`.
- Withdrawal: look up `error.transactionHash` as for a transaction, then read
  `fetchBridgeTransfer({ transferId: error.transactionHash })`.
- Story: read `fetchStoryQuote({ quoteId: error.quoteId })`. Its `story` is filled in once the
  story is placed.

## Requests and input

| Code | Class | What to do |
| --- | --- | --- |
| `invalid_input` | `UserInputError` | Fix the input the message names. |
| `invalid_request_options` | `UserInputError` | Fix `retries`, `timeout` or `signal`. |
| `invalid_cursor` | `UserInputError` | Pass an unchanged `nextCursor` of the same list. |
| `invalid_market_url` | `UserInputError` | Pass a market link: `https://xo.market/markets/<slug>`. |
| `pagination_limit` | `PaginationLimitError` | Narrow the list with filters. |
| `not_binary` | `UserInputError` | Only YES/NO markets trade. Pick another. |
| `market_not_binary` | `UnexpectedResponseError` | Not a YES/NO market. Pick another. |
| `not_tradable_on_orderbook` | `RequestRejectedError`, `UserInputError` | No order book. Pick another market. |
| `timeout` | `TimeoutError` | Retry. For an order, reconcile first. |
| `transport_error` | `TransportError` | Check the network. For an order, reconcile first. |
| `request_aborted` | `RequestAbortedError` | Your `signal` aborted it. |
| `unexpected_response` | `UnexpectedResponseError`, `MintedKeyError`, `XoError` | See `issues`. For an order, reconcile first. |
| `http_<status>` | `RateLimitError`, `RequestRejectedError` | Such as `http_502`. Wait `retryAfter` ms if set. |

## Setup and sign-in

| Code | Class | What to do |
| --- | --- | --- |
| `insecure_transport` | `UserInputError` | Use `https:` URLs. |
| `invalid_private_key` | `UserInputError` | Pass `0x` and 64 hex characters. |
| `chain_not_configured` | `UserInputError` | A bug. Report it. |
| `rail_not_configured` | `UserInputError` | A bug. Report it. |
| `sponsor_not_configured` | `UserInputError` | Leave out `environment`, or set `sponsorUrl`. |
| `direct_rail_eoa_only` | `UserInputError` | Leave out `rail` for a smart wallet. |
| `direct_rail_single_call` | `UserInputError` | Leave out `rail`. |
| `signer_mismatch` | `UserInputError` | Sign with the owner's key. |
| `smart_wallet_address_mismatch` | `UserInputError` | Check your `environment`. On mainnet, report it. |
| `wallet_not_owned` | `UserInputError` | Pass a wallet the signer owns. |
| `ws_not_open` | `UserInputError` | A bug. Report it. |
| `auth_required` | `AuthRequiredError` | Use `createSecureClient`. |
| `api_key_limit_reached` | `RequestRejectedError` | 10 keys are active. Let some expire. |
| `key_route_not_found` | `XoError` | Update `@xomarket/client`, then report it. |
| `credentials_provided` | `XoError` | Leave out `credentials` to rotate keys. |
| `credentials_not_owned` | `UserInputError` | Pass this wallet's own credentials. |
| `credential_store_unavailable` | `XoError` | Make the `fileStore` folder writable. |
| `session_closed` | `XoError` | Create a new client. |
| `client_closed` | `UserInputError` | Create a new client. |
| `topic_needs_sign_in` | `UserInputError` | Subscribe on a client from `createSecureClient`. |
| `api_key_not_listed` | `XoError` | Not revoked. Let it expire, or ask XO. |
| `smart_wallet_not_deployed` | `XoError` | Retry in a moment. |
| `smart_wallet_deployment_unknown` | `XoError` | Retry, then check your RPC. |
| `smart_wallet_address_unavailable` | `XoError` | Retry, then check your RPC. |
| `signing_failed` | `SigningError` | Your signer failed. Nothing was sent. |
| `sign_hash_unsupported` | `SigningError` | Use `privateKey`, or `signerFrom` with a local account. |
| `signature_mismatch` | `SigningError` | `signHash` must sign the raw digest with the owner's key. |
| `invalid_credentials` | `RequestRejectedError` | Revoked or expired. Leave out `credentials`. |
| `invalid_signature` | `RequestRejectedError` | Check your signer and `wallet`. |
| `insufficient_scope` | `RequestRejectedError` | Use a key the SDK signed in for. |
| `frontend_only` | `RequestRejectedError` | Use the SDK's methods. |
| `api_key_can_only_revoke_itself` | `RequestRejectedError` | Let the other key expire. |

## Orders

| Code | Class | What to do |
| --- | --- | --- |
| `placement_failed` | `PlacementError` | If `mayHaveLanded`, reconcile `error.orderHash`. |
| `batch_place_incomplete` | `BatchPlaceIncompleteError` | If `mayHaveLanded`, reconcile each of `error.failedChunk`. |
| `batch_ops_incomplete` | `BatchOpsIncompleteError` | If `mayHaveLanded`, reconcile each of `error.orderHashes`. |
| `nonce_unavailable` | `XoError` | Retry, then check your RPC. |
| `trading_paused` | `RequestRejectedError` | Nothing was placed. Wait `error.retryAfter` ms. |
| `order_in_delay_window` | `RequestRejectedError` | Cancel again in a moment. |
| `order_cancelled_during_hold` | `RequestRejectedError` | Place a new one if needed. |
| `heartbeat_not_tracked` | `XoError` | The beat didn't count. Check your credentials. |
| `heartbeat_failed` | `XoError` | 30 s of misses cancels your orders. |
| `heartbeat_already_running` | `UserInputError` | `stop()` the running one first. |

## Rejected orders

A refused order is not thrown. The placement returns `{ ok: false, code, message }`, and
nothing was placed. `insufficient_balance`, `trading_paused` and `order_cancelled_during_hold`
come back this way too.

| Code | Class | What to do |
| --- | --- | --- |
| `post_only_would_cross` | none | Price it away from the book. |
| `duplicate_order` | none | Already placed. Look it up by `orderHash`. |
| `size_below_minimum` | none | Place at least one share. |
| `notional_below_minimum` | none | Under $0.001. Raise the size or price. |
| `price_out_of_range` | none | Use a price from 0.001 to 0.999. |
| `invalid_expiration` | none | Set an expiration further ahead. |
| `market_not_active` | none | The market isn't open. Check `market.state`. |
| `market_not_found` | none | Use an `assetId` from a fetched market. |
| `insufficient_position` | none | Sell fewer shares, or cancel a resting sell. |
| `account_not_found` | none | Check `client.wallet`. |
| `rejected` | none | Read `message`. |

## On chain

| Code | Class | What to do |
| --- | --- | --- |
| `chain_read_failed` | `XoError`, `TransactionFailedError` | Retry, then check your RPC. |
| `chain_rpc_failed` | `XoError` | Retry, then check your RPC. |
| `bundle_simulation_reverted` | `XoError` | It would revert. Check balances and approvals. |
| `gas_estimation_failed` | `TransactionFailedError` | It would revert. Check balances and approvals. |
| `previous_operation_pending` | `TransactionFailedError` | Retry once `error.nonce` is mined. |
| `sponsor_outcome_unknown` | `TransactionFailedError` | Don't resend. Find the transaction with `error.nonce`. |
| `executor_mismatch` | `TransactionFailedError` | Don't resend. Report `error.transactionHash`. |
| `receipt_timeout` | `TransactionFailedError` | Don't resend. Look up `error.transactionHash` later. |
| `receipt_unavailable` | `TransactionFailedError` | Don't resend. Look up `error.transactionHash`. |
| `broadcast_outcome_unknown` | `TransactionFailedError` | Don't resend. Look up `error.transactionHash`. |
| `nonce_already_used` | `TransactionFailedError` | Don't resend. Find the transaction with `error.nonce`. |
| `nonce_too_low` | `TransactionFailedError` | Don't resend. Look up `error.transactionHash`. |
| `rejected_by_node` | `TransactionFailedError` | Fix the cause, then send again. |
| `tx_reverted` | `TransactionFailedError` | Run `setupTradingApprovals()` again. |
| `send_failed` | `TransactionFailedError` | If `mayHaveLanded`, reconcile before you resend. |
| `skipped_after_ambiguous` | `TransactionFailedError` | Reconcile the earlier redeem, then run `redeemAllPositions()` again. |
| `recipient_is_token_contract` | `UserInputError` | Check the `to` address. |
| `insufficient_balance` | `UserInputError` | Not enough USDC. Add funds, or use less. |
| `nothing_to_merge` | `UserInputError` | See `fetchMarketCapacity` for free shares. |
| `amount_exceeds_free` | `UserInputError` | Merge less, or cancel sell orders. |
| `not_resolved` | `UserInputError` | Not resolved yet. Wait, then redeem. |
| `policy_rejected` | `RequestRejectedError` | XO won't pay the gas. For tokens other than USDC, use `rail: 'direct'`. |

## Deposits and withdrawals

A withdrawal checks everything before it sends, so its errors come with `mayHaveLanded:
false`, unless the send itself failed. `insufficient_balance` is under On chain.

| Code | Class | What to do |
| --- | --- | --- |
| `amount_out_of_range` | `UserInputError` | Withdraw at least the minimum in the message. |
| `mfa_not_supported` | `XoError` | The account uses two-factor withdrawals. Withdraw from the XO website. |
| `bridge_wait_timeout` | `TimeoutError` | The transfer is still going. Wait again, or check it later. |
| `not_found` | `XoError` | No deposit has that `transferId`. Check it. |
| `bridge_not_available` | `XoError` | The bridge takes no withdrawals right now. Nothing was sent. Try again later. |
| `bridge_unavailable` | `RequestRejectedError` | The bridge did not answer XO's backend (502). Reads are retried; a withdrawal is not, and nothing was sent. Try again later. |
| `recipient_invalid` | `RequestRejectedError` | The bridge cannot deliver that asset to that recipient. Comes as `invalid_input`, and nothing is sent. |
| `mfa_required` | `XoError` | The sponsor's refusal. Comes as `mfa_not_supported`. |
| `mfa_invalid` | `XoError` | The sponsor's refusal. Comes as `mfa_not_supported`. |

## Stories

`placeStory` sends its accept once. A price that moved is not an error: the result is
`{ placed: false, reason: 'requote' }` with the new price. Every error of `placeStory` carries
`mayHaveLanded`, and `quoteId` once a quote was made. XO's Stories codes come in upper case, as
XO sends them, as the `code` of a `RequestRejectedError`.

| Code | Class | What to do |
| --- | --- | --- |
| `story_wallet_mismatch` | `UserInputError` | The trading wallet is not the account's. Sign in with the wallet XO holds for the account. Nothing was quoted. |
| `story_quote_expired` | `XoError` | The quote ended before the accept. Nothing was sent. Place the story again. |
| `story_token_unavailable` | `XoError` | Reading the story's token id on chain failed. Nothing was sent. Try again. |
| `story_not_placed` | `XoError` | `mayHaveLanded: false`. XO cancelled the story. Nothing was bought. Place it again if you still want it. |
| `story_pending` | `XoError` | `mayHaveLanded: true`. The story may be placed: its state was not known after 60 s, or it was still `FAILED`, which XO can still fill (`FILL_AFTER_FAILURE`). Read `fetchStoryQuote({ quoteId })` before anything else. |
| `REQUOTE` | `RequestRejectedError` | Comes as `{ placed: false, reason: 'requote' }`, or as this error if the new price could not be read. Nothing was placed. |
| `INVALID_REQUEST` | `RequestRejectedError` | Fix the request the message names. |
| `NOT_FOUND` | `RequestRejectedError` | No such fixture, pack, quote or story for this account. |
| `FORBIDDEN` | `RequestRejectedError` | The quote belongs to another wallet. |
| `HALTED` | `RequestRejectedError` | Stories are paused. Try later. |
| `OUTSIDE_LIMITS` | `RequestRejectedError` | Stake, legs or odds are outside the limits. See `fetchStoryLimits`. |
| `DUPLICATE_CONDITION` | `RequestRejectedError` | Remove the leg that is picked twice. |
| `INCOMPATIBLE` | `RequestRejectedError` | Two legs cannot both win. Remove one. |
| `IMPLIED` | `RequestRejectedError` | One leg implies another. Remove one. |
| `SAME_GAME_UNSUPPORTED` | `RequestRejectedError` | This sport takes one leg per match. |
| `SAME_GAME_UNPRICEABLE` | `RequestRejectedError` | These legs of one match cannot be priced together. Remove one. |
| `MATCH_CLOSED` | `RequestRejectedError` | A match closed to picks. Remove its legs. |
| `SELECTION_UNAVAILABLE` | `RequestRejectedError` | A pick is not offered now. Remove it. |
| `UNKNOWN_LEG` | `RequestRejectedError` | A leg's key is not in the match's markets. Read them again. |
| `LEG_NOT_SETTLEABLE` | `RequestRejectedError` | A pick cannot be graded. Remove it. |
| `QUOTE_UNAVAILABLE` | `RequestRejectedError` | No price right now. Try again. |
| `NONCE_UNKNOWN` | `RequestRejectedError` | Place the story again for a new quote. |
| `QUOTE_ID_MISMATCH` | `RequestRejectedError` | Place the story again for a new quote. |
| `QUOTE_CONSUMED` | `RequestRejectedError` | The quote was used or cancelled. Place the story again. |
| `ORDER_INVALID` | `RequestRejectedError` | XO refused the signed order. Nothing was placed. Report it if it repeats. |
| `ORDER_EXPIRES_TOO_SOON` | `RequestRejectedError` | The order expires too soon. Check your clock, then place the story again. |
| `MARKET_NONCE_MOVED` | `RequestRejectedError` | The account made a market meanwhile. Place the story again. |
| `EXPOSURE_LIMIT` | `RequestRejectedError` | Stories are at capacity today. Try tomorrow. |
| `BALANCE_INSUFFICIENT` | `RequestRejectedError` | Not enough USDC, or no approval for the exchange. See `fetchBalances`. |
| `ACCEPT_IN_PROGRESS` | `RequestRejectedError` | An earlier story is still being placed. Wait, then try again. |
| `ACCEPT_FAILED` | `RequestRejectedError` | Comes as `story_not_placed` (cancelled) or `story_pending` (still `FAILED`, may yet fill), as the quote says. Read `fetchStoryQuote({ quoteId })` before you place anything again. |
| `ACCEPT_PENDING` | `RequestRejectedError` | Still being placed: comes as `story_pending` unless the quote says otherwise. |
| `INVALID_STATE` | `RequestRejectedError` | The story was never placed, so it has no share link. |
| `FEED_UNAVAILABLE` | `RequestRejectedError` | Prices are down. Try again shortly. |
| `SERVICE_UNAVAILABLE` | `RequestRejectedError` | Try again shortly. |
| `XO_BUDGET_EXHAUSTED` | `RequestRejectedError` | XO cannot take more stories now. Try later. |
| `PACK_UNAVAILABLE` | `RequestRejectedError` | The pack is not on sale. |
| `PACK_SOLD_OUT` | `RequestRejectedError` | The pack sold out. |
| `PACK_ALREADY_PURCHASED` | `RequestRejectedError` | The account already has this pack. |
| `PACK_PURCHASE_PENDING` | `RequestRejectedError` | The account's purchase of this pack is still being placed. |
| `PACK_BOOST_UNAVAILABLE` | `RequestRejectedError` | No boosted price for this account. |
| `WALLET_REQUIRED` | `RequestRejectedError` | The account has no wallet. Sign in with one. |
| `INVALID_PAGE` | `RequestRejectedError` | Ask for page 50 or below. |
| `RFQ_SERVICE_ERROR` | `RequestRejectedError` | Stories failed (502). Reads are retried. An accept reads the quote. |
| `RFQ_SERVICE_UNAVAILABLE` | `RequestRejectedError` | Stories did not answer (503). Reads are retried. An accept reads the quote. |
| `RFQ_SERVICE_TIMEOUT` | `RequestRejectedError` | Stories answered too late (504). An accept reads the quote: it may be placed. |
| `INTERNAL_ERROR` | `RequestRejectedError` | Report it if it repeats. |

## Real-time data

These come as `'error'` events of a subscription. To read a topic again, use `fetchOrderBooks`
for `market`, `listOpenOrders` for `user` and `listPositions` for `portfolio`.

| Code | Class | What to do |
| --- | --- | --- |
| `ws_frame_invalid` | `UnexpectedResponseError` | Report it if it repeats. |
| `ws_unknown_event` | `UnexpectedResponseError` | Safe to ignore. |
| `ws_tokens_unresolved` | `XoError` | Read those books with `fetchOrderBooks`. |
| `ws_auth_failed` | `XoError` | Retried. Check the network if it lasts. |
| `ws_auth_unrecoverable` | `XoError` | Closed. Fix the credentials, then subscribe again. |
| `ws_subscribe_refused` | `XoError` | Read the topic again on `'reconnected'`. |
| `ws_server_error` | `XoError` | Read the topic again on `'reconnected'`. Also a 1008 close for any reason other than the connection cap, and a `subscription rate limit exceeded` answer (the client waits at least 1 s). |
| `ws_events_dropped` | `XoError` | Read the topic in `error.topic` again. |
| `ws_stale` | `TransportError` | Read the topic again on `'reconnected'`. |
| `ws_connect_timeout` | `TimeoutError` | Retried. Check the network if it lasts. |
| `max_ws_connections_exceeded` | `XoError` | Close subscriptions you don't need. The client retries after at least 1 s. |
| `ws_callback_failed` | `XoError` | Report it. |
| `ws_subscribe_failed` | `XoError` | Report it if it repeats. |
| `ws_subscribe_unrecoverable` | `XoError` | Closed. Fix the cause, then subscribe again. |
| `ws_auth_refused` | `XoError` | Nothing to do. |
| `ws_snapshot_failed` | `XoError` | Wait, or subscribe again. |
| `ws_anonymous_viewer` | `XoError` | A bug. Report it. |
| `ws_channel_failed` | `XoError` | Report it. |
| `subscription_overflow` | `XoError` | Read every topic again. Do less per event. |
| `browser_secret_refused` | `UserInputError` | Run the `user` topic on your server. |
| `INSUFFICIENT_SCOPE` | `XoError` | Closed. Use a key with `account:read`. |
| `EVENT_TOO_LARGE` | `XoError` | A bug. Report it. |
| `INVALID_FILTER` | `XoError` | A bug. Report it. |
| `INVALID_EVENT_ID` | `XoError` | A bug. Report it. |
| `TAKE_LIMIT` | `XoError` | A bug. Report it. |
| `RATE_LIMITED` | `XoError`, `RateLimitError` | Subscribe to fewer topics. From Stories, a `RateLimitError`: wait `retryAfter` ms. |
| `API_KEY_INVALID` | `XoError` | Revoked or expired. Leave out `credentials`. |

## Next steps

- [Place orders](place-orders.md)
- [Reconcile an order](manage-orders.md#reconcile-an-order)
- [Every error class](reference/client/classes/XoError.md)
