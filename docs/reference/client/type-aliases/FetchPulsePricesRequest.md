# Type Alias: FetchPulsePricesRequest

```ts
type FetchPulsePricesRequest = object;
```

What [PublicClient.fetchPulsePrices](../interfaces/PublicClient.md#fetchpulseprices) takes.

## Properties

### feedIds

```ts
feedIds: readonly string[];
```

The feeds to read, from 1 to 20: the `feedId` of each series.

***

### method?

```ts
method?: "spot" | "twap_60s";
```

Which price of the feeds to read: the `priceMethod` of the series, so that the prices are the
ones its rounds settle on. `spot` when it is left out.

***

### startAfter?

```ts
startAfter?: Date;
```

The first time to read, at most 25 hours ago for one feed and 55 minutes ago for several. 90
seconds ago when it is left out.
