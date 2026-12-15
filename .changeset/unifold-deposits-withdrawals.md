---
'@xomarket/client': minor
---

Deposits and withdrawals now go through Unifold. The previous bridge methods are removed; see the migration guide (docs/migrating-from-0.5.md).

- New: `listDepositAssets`, `fetchDepositAddresses`, `listWithdrawAssets`, `withdraw({ asset, amount, recipient })`, `listBridgeTransfers`, `fetchBridgeTransfer`, `waitForBridgeTransfer` and `listBridgeHistory`.
- Removed: `listBridgeAssets`, `quoteDeposit`, `quoteWithdrawal`, `createDeposit`, `verifyBridgePayment`, `fetchBridgePayment`, `waitForBridgePayment`, `listBridgePayments`, their types, and `XoError.paymentId`.
- Accounts with two-factor withdrawals get `mfa_not_supported` from `withdraw`, and nothing is sent.
- A custom environment sets `unifold: { apiUrl, publishableKey }` in place of `bridge: true`; `createSecureClient({ unifoldPublishableKey })` uses your own publishable key.
- The data client accepts the fields the backend added since 0.5.0 (live sports, position fees and settlement, creator details).
