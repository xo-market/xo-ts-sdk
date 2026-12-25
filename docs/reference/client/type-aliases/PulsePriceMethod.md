# Type Alias: PulsePriceMethod

```ts
type PulsePriceMethod = "spot" | "twap_60s" | string & object;
```

The price a series settles on: `spot` is the latest price, and `twap_60s` is the average of
the last 60 seconds.
