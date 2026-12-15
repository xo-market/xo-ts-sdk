# Type Alias: BridgeTransferStatus

```ts
type BridgeTransferStatus = "PENDING" | "DELAYED" | "COMPLETE" | "FAILED" | "REFUNDED";
```

Where a transfer is:

- `PENDING`: seen, not delivered yet.
- `DELAYED`: slower than usual, still on its way. Not a failure.
- `COMPLETE`: delivered. Final.
- `FAILED`: will not be delivered. Final. See `failureReason`.
- `REFUNDED`: sent back. Final. Read your balances before you send again.
