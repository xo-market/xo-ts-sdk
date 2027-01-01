# Type Alias: MarketSubscriptionSpec

```ts
type MarketSubscriptionSpec = object;
```

The `market` topic: the books, price changes and fills of outcome tokens or markets.

## Properties

### assetIds?

```ts
assetIds?: readonly string[];
```

Outcome tokens, by id (the `assetId` of an order book). Their events only, even though the
service sends their market's.

***

### deltasOnly?

```ts
deltasOnly?: boolean;
```

Receive only the level changes of placements and cancels, without the full `book` that
otherwise follows each one. Defaults to false. A `book` still arrives when the
subscription opens and after every reconnect, after every fill, and after the service fell
behind; in between, keep each book from the `price_change` events and their update ids
(see [PriceChangeEvent](PriceChangeEvent.md)). Every `market` spec of one call must agree on it.

***

### markets?

```ts
markets?: readonly string[];
```

Markets, by condition id: the events of every outcome token of each one.

***

### topic

```ts
topic: "market";
```

`'market'`.
