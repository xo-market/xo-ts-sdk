# Type Alias: PriceChangeEvent

```ts
type PriceChangeEvent = object;
```

`price_change`: price levels of a market changed after a placement or a cancel, one entry per
level. With `assetIds`, only the entries of those tokens are kept. With `deltasOnly`, the
changes already queued for one market can arrive in one event: apply its entries in order.

The update ids place the change on the market's book versions (one counter for both
outcomes). For each book you hold, at version `v` (the `lastUpdateId` of its last `book`,
then the `finalUpdateId` of the last change you applied), check in this order:
1. the same `firstUpdateId` and `finalUpdateId` as the last change you applied: apply it
   too (one placement or cancel can send several events with the same ids);
2. `finalUpdateId <= v`: the book already has it, skip it;
3. `prevFinalUpdateId === v`, or `prevFinalUpdateId === null` with a `firstUpdateId` (the
   market's first change): apply it, and the book is at `finalUpdateId`;
4. otherwise (a later `prevFinalUpdateId`, ids that are all `null`, or no version held) a
   change was missed: read the book again with `fetchOrderBook`, whose `lastUpdateId` is
   the new `v`.

## Properties

### finalUpdateId

```ts
finalUpdateId: number | null;
```

The book version after the change; `null` when it has none.

***

### firstUpdateId

```ts
firstUpdateId: number | null;
```

The first book version of the change; `null` when it has none.

***

### market

```ts
market: ConditionId;
```

The id of the market.

***

### prevFinalUpdateId

```ts
prevFinalUpdateId: number | null;
```

The book version just before it; `null` when it has none.

***

### priceChanges

```ts
priceChanges: PriceChange[];
```

The levels that changed.

***

### timestamp

```ts
timestamp: number;
```

When the change happened, in Unix milliseconds.

***

### topic

```ts
topic: "market";
```

`'market'`.

***

### type

```ts
type: "price_change";
```

`'price_change'`.
