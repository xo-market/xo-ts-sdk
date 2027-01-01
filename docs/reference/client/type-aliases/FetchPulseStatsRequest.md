# Type Alias: FetchPulseStatsRequest

```ts
type FetchPulseStatsRequest = object;
```

What [PublicClient.fetchPulseStats](../interfaces/PublicClient.md#fetchpulsestats) takes.

## Properties

### categoryId?

```ts
categoryId?: string;
```

Only the markets of this category, or of one below it: digits, such as the `categoryId` of a
pulse series ([PublicClient.fetchPulseSeries](../interfaces/PublicClient.md#fetchpulseseries)).
