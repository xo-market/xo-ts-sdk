# Migrating from 0.5

0.6.0 moves deposits and withdrawals to XO's new bridge, Unifold. The previous bridge no longer
answers, so every deposit and withdrawal call of 0.5 fails: upgrade to keep moving funds.
Everything else (markets, orders, positions, rewards, real-time data) works as before.

## Deposits

A deposit no longer needs a quote or a payment. You have one deposit address per chain family,
and it doesn't change: send any listed token on its chain to it, as often as you like. See
[Deposit](deposit.md).

| 0.5 | 0.6 |
| --- | --- |
| `listBridgeAssets({ direction: 'deposit' })` | `listDepositAssets()` |
| `quoteDeposit(…)` | Not needed. Each asset has its `minimumUsd`. |
| `createDeposit({ quote })` | `fetchDepositAddresses()` |
| `verifyBridgePayment(…)`, `VerifyCallback` | Not needed. Nothing is signed. |

## Withdrawals

A withdrawal is one call. It checks everything, then sends your USDC once. See
[Withdraw](withdraw.md).

| 0.5 | 0.6 |
| --- | --- |
| `listBridgeAssets({ direction: 'withdraw' })` | `listWithdrawAssets()` |
| `quoteWithdrawal({ assetId, amount, recipient })` | Not needed. |
| `withdraw({ quote })` → `{ payment, transaction }` | `withdraw({ asset, amount, recipient })` → `{ transfer, transaction }` |

Accounts with two-factor authentication on withdrawals get `mfa_not_supported` from
`withdraw`, and nothing is sent. They withdraw from the XO website for now.

## Tracking

| 0.5 | 0.6 |
| --- | --- |
| `fetchBridgePayment({ paymentId })` | `fetchBridgeTransfer({ transferId })` |
| `waitForBridgePayment({ paymentId })` | `waitForBridgeTransfer({ transferId })` |
| `listBridgePayments()` | `listBridgeTransfers()`, live from the bridge, or `listBridgeHistory()`, XO's record of finished transfers |
| `BridgePayment` | `BridgeTransfer` |
| `error.paymentId` | A withdrawal's `transferId` is the hash of its USDC transfer: `error.transactionHash`. |

A transfer has five statuses instead of eight:

| 0.5 `BridgePaymentStatus` | 0.6 `BridgeTransferStatus` |
| --- | --- |
| `AWAITING_FUNDS`, `PROCESSING`, `CONFIRM_UNKNOWN`, `NEEDS_VERIFICATION` | `PENDING` |
| `HALTED` | `DELAYED` |
| `COMPLETE` | `COMPLETE` |
| `EXPIRED`, `TAINTED` | `FAILED` |
| None | `REFUNDED` |

## Removed types and errors

`BridgeAmount`, `BridgeDeposit`, `BridgeFees`, `BridgePayment`, `BridgePaymentRequest`,
`BridgePaymentStatus`, `BridgeVerificationItem`, `DepositQuote`, `WithdrawalQuote`,
`VerificationRequest`, `VerifyCallback`, and the request types and error guards of the removed
methods are gone. The new names are in the tables above, and the new guards follow the method
names: `ListDepositAssetsError`, `WithdrawError`, `WaitForBridgeTransferError` and so on.
`BridgeWithdrawal` is now `{ transfer, transaction }`.

The bridge's own error codes (`quote_expired`, `bridge_funding_claimed`,
`verification_required` and the rest) are gone too. See
[Deposits and withdrawals](errors.md#deposits-and-withdrawals) for the codes of 0.6.

## Environment

Mainnet needs no change. On a custom `environment`:

- `bridge: true` is refused. Set `unifold: { apiUrl, publishableKey }` instead, or leave it out
  for an environment without deposits and withdrawals (`bridge_not_available`).
- `createSecureClient({ unifoldPublishableKey })` uses your own Unifold publishable key
  (`pk_…`) in place of XO's. A secret key (`sk_…`) is refused.

## Next steps

- [Deposit](deposit.md)
- [Withdraw](withdraw.md)
