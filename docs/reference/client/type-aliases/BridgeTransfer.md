# Type Alias: BridgeTransfer

```ts
type BridgeTransfer = object;
```

A deposit or a withdrawal, as the bridge reports it.

## Properties

### amountUsd

```ts
amountUsd: DecimalString | null;
```

What was sent, in dollars. `null` when not known yet.

***

### createdAt

```ts
createdAt: string | null;
```

ISO 8601 times. `null` when the bridge has no record of it yet.

***

### destination

```ts
destination: BridgeLeg;
```

***

### direction

```ts
direction: BridgeDirection;
```

***

### failureReason

```ts
failureReason: string | null;
```

Why it failed, for `FAILED`.

***

### receivedAmount

```ts
receivedAmount: DecimalString | null;
```

What arrived, in the destination token. `null` until known.

***

### source

```ts
source: BridgeLeg;
```

***

### status

```ts
status: BridgeTransferStatus;
```

***

### transferId

```ts
transferId: string;
```

The id to follow it with. For a withdrawal: the transaction hash of the USDC that left your
trading wallet. For a deposit: the bridge's id.

***

### updatedAt

```ts
updatedAt: string | null;
```
