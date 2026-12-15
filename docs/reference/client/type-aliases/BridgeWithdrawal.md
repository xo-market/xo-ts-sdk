# Type Alias: BridgeWithdrawal

```ts
type BridgeWithdrawal = object;
```

What [SecureClient.withdraw](../interfaces/SecureClient.md#withdraw) returns.

## Properties

### transaction

```ts
transaction: TransactionHandle;
```

The USDC transfer out of the trading wallet, already mined.

***

### transfer

```ts
transfer: BridgeTransfer;
```

The withdrawal: follow it with `waitForBridgeTransfer({ transferId })`.
