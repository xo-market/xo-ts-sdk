# @xomarket/client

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
