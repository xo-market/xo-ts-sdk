# @xomarket/client

## 0.6.1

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
