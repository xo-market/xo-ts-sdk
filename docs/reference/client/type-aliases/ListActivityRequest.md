# Type Alias: ListActivityRequest

```ts
type ListActivityRequest = object;
```

What [SecureClient.listActivity](../interfaces/SecureClient.md#listactivity) takes. Every key is optional.

## Properties

### categoryId?

```ts
categoryId?: string;
```

Only the activity in markets of this category, or of one below it: digits, such as the `categoryId` of a
pulse series ([PublicClient.fetchPulseSeries](../interfaces/PublicClient.md#fetchpulseseries)).

***

### marketId?

```ts
marketId?: string;
```

Only the activity of this market: XO's id for it, the `id` of a `Market`.

***

### pageSize?

```ts
pageSize?: number;
```

How many rows XO reads for a page, from 1 to 50.

***

### type?

```ts
type?: typeof ACTIVITY_TYPES[number];
```

Only rows of this kind, such as `TRADE` (buys and sells) or `REDEEM`.
