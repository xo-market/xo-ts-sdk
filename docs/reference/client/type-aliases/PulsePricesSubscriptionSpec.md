# Type Alias: PulsePricesSubscriptionSpec

```ts
type PulsePricesSubscriptionSpec = object;
```

The `pulse_prices` topic: the live prices of the feeds the pulse rounds settle on.

## Properties

### feedIds

```ts
feedIds: readonly string[];
```

The feeds, by id: the `feedId` of a pulse series. The series of one asset share a feed. A
feed that does not exist is not an error: no price comes for it.

***

### method?

```ts
method?: "spot" | "twap_60s";
```

Which price of the feeds: the `priceMethod` of the series. `spot` when it is left out.

***

### topic

```ts
topic: "pulse_prices";
```

`'pulse_prices'`.
