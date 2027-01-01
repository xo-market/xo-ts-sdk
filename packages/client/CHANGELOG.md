# @xomarket/client

## 0.8.0

### Minor Changes

- e69d1bf: Limit figures to one pulse series, or to any category: `fetchPulseStats`, `listPositions` (your own positions, on a signed-in client) and `listActivity` take `categoryId`, the `categoryId` of a pulse series.
  
  `fetchPulseStats` now takes a request first and the options second, like the other methods. If you pass it options, write `fetchPulseStats({}, { timeout })` in place of `fetchPulseStats({ timeout })`; the old form throws `invalid_input`.
- e69d1bf: Follow the pulse series live. `subscribe` takes two new topics, on both clients and with no credentials:
  
  - `pulse`: a `round_opened` event when a round starts and its opening price is known, and a `round_resolved` event when its winner is. Name the series in `seriesSlugs`, or leave it out for every series.
  - `pulse_prices`: a `price` event about once a second for each feed in `feedIds`, at the `method` the series settles on.
  
  `SubscriptionEvent`, `SubscriptionTopic` and `XoError.topic` have the new topics, so a `switch` that must cover every topic needs two more cases.
- e69d1bf: Read the pulse series: one asset and one round length each, such as BTC every 5 minutes. On both clients, with no credentials: `fetchPulseBoard()` reads every running series with the round that trades now and the one before it, `fetchPulseSeries({ slug })` one series with its recent, live and next rounds, `fetchPulseRound({ slug })` one round with its series, `listPulseRounds({ seriesSlug })` the rounds of one series a page at a time, by status and start time, and `fetchPulsePrices({ feedIds, method })` the recent prices its rounds settle on, for a chart. A round carries its opening and closing price, its winner (`up` or `down`), its `conditionId` and the `tokenId` of each outcome to trade it with.

## 0.7.0

### Minor Changes

- ff3dbaf: Read more of the account. `fetchAccountPnl()` reads the profit and loss as XO's portfolio page shows it: cash, portfolio value, realized, unrealized and total profit and loss, and each open position valued at what selling it now would return after estimated fees. `fetchProfilePnl({ username })` reads the same for any public profile, on both clients, and answers `hidden: true` for a private one. `fetchTradingSettings()` and `updateTradingSettings()` read and replace the account's saved max slippage per market family; the update is sent once, never retried, and needs a key with `account:write`. `fetchMfaStatus()` says whether withdrawal MFA is on. `fetchUserPnl()` is unchanged: it still reads XO's older calculation.
- 9d95fc3: Search XO and read cricket scorecards. `listSearchResults({ query })` finds the events and markets, the convictions and the user profiles that match a text, a page at a time, with up to `pageSize` results of each section on a page; `sections` narrows it. A market off the order book has `conditionId: null`, and a section that matched nothing can offer the closest live results instead, marked `suggested: true`. `fetchCricketMatchFacts({ eventId })` reads the latest facts of a cricket match: teams, toss, venue, lineups and the scorecard of each innings; an event XO has none for is a 404. Both are on the public and the secure client and send no credentials.
- 336acdb: Read Stories. On both clients, with no credentials: `listStoryFixtures()` lists the sports fixtures open to picks, `fetchStoryLimits()` reads the stake, leg, odds and payout limits, `fetchStoryFixtureMarkets({ fixtureId })` the outcomes a story can pick on one fixture, `fetchStoryFixturePrices()` the main prices of every open fixture, `fetchStorySearchResults({ query })` the fixtures and players whose names match, `listStoryPacks()` the featured packs on sale, `listStoryWins()` the public wins feed a page at a time, `fetchSharedStory({ shareId })` a story shared by link, and `fetchStoryQuotePreview({ legs, stake })` an indicative price for legs. On the secure client, with its key: `listMyStories()` lists the account's stories with their market, position and claim, `fetchStoryBoosts()` the boosted stories left today, and `fetchStoryQuote({ quoteId })` a quote, or the story placed from it with the state of the placing.
  
  Place and share a story. On the secure client: `placeStory({ stake, legs })` (or `{ stake, packId }` for a featured pack) quotes, signs the quote's buy order as the trading wallet, and accepts it once. It answers `{ placed: true, story }`, or `{ placed: false, reason: 'requote', price, expiresAt, quoteId }` when the price moved, with nothing placed and nothing signed again. The accept is never retried: when its outcome is not known it reads the quote for up to 60 s, then throws `story_pending` with `mayHaveLanded: true` and `quoteId`. New error codes: `story_wallet_mismatch`, `story_quote_expired`, `story_token_unavailable`, `story_not_placed`, `story_pending`. `shareStory({ quoteId })` gets a placed story's share id (and a link where the environment has one). Both need an API key with `account:write`. Errors now carry `quoteId` where it applies. A share link is on the environment's new optional `appUrl`, and `url` is `null` without one. On mainnet `url` is `null` for now: the shared story page is not live there yet, and the `shareId` identifies the shared story.
  
  Error codes: an error from XO's backend now carries the service's own code whenever the service sends one in `{ error: { code } }`, upper case included, instead of `http_<status>`. This applies to every backend route, not only Stories: for example the Stories codes (`BALANCE_INSUFFICIENT`, `NOT_FOUND`), and the account's open orders across markets (`GET /api/users/me/open-orders`), which passes the order book's own error codes through. Code that matched those errors on `http_<status>` should match on `status` or on the code.

### Patch Changes

- 9af7eb9: A note on 0.6.1 for code that builds order outputs by hand, such as test fakes or mocks: 0.6.1 added required keys to these output types, so an object written by hand without them no longer type-checks. Add each one as `null`:
  
  - `OpenOrder`: `waitExpiresAt`. This reaches `ReconciledOrder` too, through its `resting` state.
  - `AcceptedOrderResponse`: `waitSkipped`. This reaches `OrderResponse` too, which placing one order or a batch returns.
  - `UserOrderEvent`: `waitExpiresAt`. Its `reason` is not new, but it now also says why a market order's wait ended.
  
  Nothing changes for code that only reads these types.
- 9af7eb9: Stories fixes.
  
  - A stake can be passed as XO writes money, such as the `minStake` of `fetchStoryLimits()` (`'1.000000'`): `placeStory` and `fetchStoryQuotePreview` accept zeros past the cents and send the stake to the cent (`'1.00'`). A stake with a fraction of a cent (`'1.005'`) is still refused with `invalid_input`.
  - `placeStory` on a featured pack whose boost changed returns the requote (`{ placed: false, reason: 'requote' }`) instead of throwing `REQUOTE`. Its `quoteId` is then the new quote's, which can differ from the one placed.
  - `placeStory` returns the story when it is in `FILL_AFTER_FAILURE`: it holds a filled position while XO reconciles it, so it was placed. Before, it waited out the 60 s and threw `story_pending`.
  - A `FAILED` story is no longer reported as surely not placed: XO can still find a fill after a failure (`FILL_AFTER_FAILURE`). `placeStory` keeps reading the quote within the 60 s; if the story is then filled it is returned as placed, and if it is still `FAILED` at the end the error is `story_pending` with `mayHaveLanded: true` and the `quoteId`. Only a `CANCELLED` story is `story_not_placed` with `mayHaveLanded: false`.
  - `shareStory` returns `url: null` on mainnet for now, because the shared story page is not live there yet: the mainnet environment has no `appUrl`. The `shareId` identifies the shared story. An environment config that passes its own `appUrl` still gets a link.
  - After an accept whose outcome is not known, the quote is read for at most 60 s: a slow read, with its retries, is cut at that limit, so `story_pending` no longer comes up to a read's timeout late.

## 0.6.1

Not published to npm: these changes ship in 0.7.0.

### Patch Changes

- e0ee267: Market orders that wait for liquidity now work end to end.
  
  - The user stream no longer drops the event of a market order that waits for liquidity (it came as a `ws_frame_invalid` error). It arrives as a `PLACEMENT` with `status: 'WAITING'`, `expiration: null` and the new `waitExpiresAt`, and the `CANCELLATION` or `UPDATE` that ends the wait carries its `reason`, such as `'wait_expired'`.
  - Open orders accept the `WAITING` status and show when the wait ends in the new `waitExpiresAt`. `reconcileOrder` reports such an order as `resting`.
  - An accepted order has the new `waitSkipped`: why a market order did not wait for what it could not fill.
  - A market order's answer is waited for up to 45 seconds instead of 30, so a long hold by XO no longer ends in a timeout.
  - A refusal for a signed order that has expired is now `invalid_expiration` instead of `rejected`.
  - `delayed` is documented for what it is: the order did not fill completely and is done. It does not fill further.
  - Strict mode accepts all of these fields.
- d342263: Map the order book's socket-limit answers more exactly. A 1008 close is reported as `max_ws_connections_exceeded` only when the gateway gave that reason; any other reason is `ws_server_error`. A `subscription rate limit exceeded` answer now waits at least a second before the subscription is sent again. Pinned the uniform `invalid API credentials` 401 (the key is re-derived once) and the smart-wallet cooldown 429 (a `RateLimitError` carrying `retry_after_ms`).
- 14e1f8e: Portfolio positions accept `settledHeldStake`, the fee-inclusive cost of the shares still held at settlement. Strict mode no longer rejects the portfolio, which the backend now sends with this field.

## 0.6.0

### Minor Changes

- 3d3163f: Deposits and withdrawals now go through XO's new bridge, by way of XO's backend. The previous bridge methods are removed; see the migration guide (docs/migrating-from-0.5.md).
  
  - New: `listDepositAssets`, `fetchDepositAddresses`, `listWithdrawAssets`, `withdraw({ asset, amount, recipient })`, `listBridgeTransfers`, `fetchBridgeTransfer`, `waitForBridgeTransfer` and `listBridgeHistory`.
  - Removed: `listBridgeAssets`, `quoteDeposit`, `quoteWithdrawal`, `createDeposit`, `verifyBridgePayment`, `fetchBridgePayment`, `waitForBridgePayment`, `listBridgePayments`, their types, and `XoError.paymentId`.
  - Accounts with two-factor withdrawals get `mfa_not_supported` from `withdraw`, and nothing is sent.
  - A custom environment leaves out `bridge: true`, which is refused: deposits and withdrawals use its `backendUrl` and the client's own credentials.
  - The data client accepts the fields the backend added since 0.5.0 (live sports, position fees and settlement, creator details).

## 0.5.0

### Minor Changes

- 11af1fc: First public release.
  
  - Two clients: `createPublicClient()` reads public data, and `createSecureClient({ signer })`
    signs in with a wallet or one of its smart wallets.
  - Markets, events, prices, order books and trades.
  - Limit and market orders, singly or in batches, and cancels. A market order can cap its price
    with `maxPrice` (buy) or `minPrice` (sell).
  - An opt-in heartbeat that cancels every open order when the beats stop.
  - Positions, profit and loss, activity, balances and API keys.
  - Approvals, transfers, merge and redeem on chain. XO pays the gas by default.
  - USDC deposits and withdrawals, and liquidity rewards.
  - Live order books, orders and positions through one `subscribe()`.
  - `{ signal, timeout, retries }` on reads. Orders, cancels, transactions and payments are
    never retried.
  - Mainnet only.
  - Earlier versions were pre-releases and are deprecated.
