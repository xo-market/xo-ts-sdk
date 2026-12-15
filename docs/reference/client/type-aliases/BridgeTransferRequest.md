# Type Alias: BridgeTransferRequest

```ts
type BridgeTransferRequest = object;
```

What [SecureClient.fetchBridgeTransfer](../interfaces/SecureClient.md#fetchbridgetransfer) and `waitForBridgeTransfer` take.

## Properties

### transferId

```ts
transferId: string;
```

A withdrawal's XO transaction hash, or a deposit's `transferId`.
