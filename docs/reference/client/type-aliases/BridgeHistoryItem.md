# Type Alias: BridgeHistoryItem

```ts
type BridgeHistoryItem = object;
```

A finished deposit or withdrawal, from XO's own records.

## Properties

### amountUsd

```ts
amountUsd: DecimalString;
```

***

### completedAt

```ts
completedAt: string;
```

When it finished, as an ISO 8601 time.

***

### cpEarned

```ts
cpEarned: DecimalString | null;
```

Conviction points earned, for a deposit. `null` when none.

***

### direction

```ts
direction: BridgeDirection;
```

***

### status

```ts
status: string;
```

As XO records it, such as `SUCCESS` or `FAILED`.

***

### transactionHash

```ts
transactionHash: string | null;
```
