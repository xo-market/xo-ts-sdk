# Type Alias: PulseFeedPrices

```ts
type PulseFeedPrices = object;
```

The recent prices of one feed.

## Properties

### feedId

```ts
feedId: string;
```

The feed's id, such as `crypto.btc.usd`.

***

### method

```ts
method: PulsePriceMethod;
```

Which price of the feed these are.

***

### points

```ts
points: PulsePricePoint[] | null;
```

The prices, oldest first. `null` when XO has no such feed or price method, or could not read
it.
