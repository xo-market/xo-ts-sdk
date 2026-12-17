# Changelog

`@xomarket/client` follows [semantic versioning](https://semver.org). Below 1.0.0, a minor
version can change the API.

## 0.7.0

Stories, more of your account, search, and market orders that wait for liquidity.

- **Stories.** Browse fixtures, their markets and prices, packs and the public wins feed, with
  no key. Preview a price with `fetchStoryQuotePreview`. With a key, place a story with
  `placeStory({ stake, legs })` (or `{ stake, packId }`), list yours with `listMyStories()`,
  and share one with `shareStory({ quoteId })`. See [Stories](stories.md).
- **When the price moves**, `placeStory` returns `{ placed: false, reason: 'requote' }` with
  the new price. Nothing is placed, and the SDK never signs again on its own.
- **Placing a story is never retried.** If its outcome isn't known, the SDK checks the quote
  for up to 60 seconds, then throws `story_pending` with `mayHaveLanded: true` and the
  `quoteId` to check later.
- **Shared links:** on mainnet `shareStory` returns the `shareId` and `url: null` for now,
  because the shared story page isn't live there yet.
- **Your account:** `fetchAccountPnl()` reads profit and loss the way XO's portfolio page
  shows it, and `fetchProfilePnl({ username })` reads it for any public profile.
  `fetchTradingSettings()` and `updateTradingSettings()` read and save your max slippage.
  `fetchMfaStatus()` says whether withdrawals need two-factor.
- **Search:** `listSearchResults({ query })` finds events, markets, convictions and profiles.
  `fetchCricketMatchFacts({ eventId })` reads a cricket match's teams, lineups and scorecard.
- **Market orders that wait.** XO can hold a market order that finds no liquidity for a
  moment. The SDK now waits up to 45 seconds for the answer, shows the order as `WAITING`
  with `waitExpiresAt`, and tells you why the wait ended (`reason`) or was skipped
  (`waitSkipped`). Before, the live update for a waiting order was dropped.
- **Clearer errors.** An expired signed order is `invalid_expiration`. A connection closed
  for too many sockets is `max_ws_connections_exceeded` only when XO says so.
- New error codes: `story_wallet_mismatch`, `story_quote_expired`, `story_token_unavailable`,
  `story_not_placed` and `story_pending`. See [Errors](errors.md).

### Upgrading from 0.6

- **Error codes from XO's backend.** When XO's backend sends its own error code, the error
  now carries it (for example `BALANCE_INSUFFICIENT`) instead of `http_<status>`. If you
  matched on `http_<status>`, match on `status` or on the new code.
- **Hand-written test objects.** If you build order results by hand, for example in mocks,
  add the new keys as `null`: `waitExpiresAt` on `OpenOrder` and `UserOrderEvent`, and
  `waitSkipped` on `AcceptedOrderResponse`.

0.6.1 was never published: its fixes are part of 0.7.0.

## 0.6.0

Deposits and withdrawals move to XO's new bridge. The previous bridge no longer answers, so
0.5 can't move funds. Everything else works as before.

- **Deposit:** `fetchDepositAddresses()` gives you one address per chain family that never
  changes. `listDepositAssets()` lists what you can send.
- **Withdraw:** one call, `withdraw({ asset, amount, recipient })`. `listWithdrawAssets()`
  lists what you can receive.
- **Track:** `listBridgeTransfers`, `fetchBridgeTransfer`, `waitForBridgeTransfer` and
  `listBridgeHistory`.
- The old bridge methods are removed. See [Migrating from 0.5](migrating-from-0.5.md).

## 0.5.0

First public release.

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

## Next steps

- [Quickstart](quickstart.md)
- [Overview](README.md)
