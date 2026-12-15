# Type Alias: WaitForBridgeTransferOptions

```ts
type WaitForBridgeTransferOptions = object;
```

The options of [SecureClient.waitForBridgeTransfer](../interfaces/SecureClient.md#waitforbridgetransfer).

## Properties

### signal?

```ts
signal?: AbortSignal;
```

Ends the wait early: it rejects with the signal's reason.

***

### timeout?

```ts
timeout?: number;
```

How long to wait in all, in milliseconds: 1 to 86 400 000. Defaults to one hour.
