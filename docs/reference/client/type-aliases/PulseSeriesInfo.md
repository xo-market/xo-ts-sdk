# Type Alias: PulseSeriesInfo

```ts
type PulseSeriesInfo = object;
```

What a pulse series is about: one asset and one round length, such as BTC every 5 minutes.

## Properties

### asset

```ts
asset: string | null;
```

The asset whose price the rounds are on, such as `BTC`.

***

### categoryId

```ts
categoryId: string | null;
```

The id of the category the series is filed under.

***

### feedId

```ts
feedId: string;
```

The id of the price feed the rounds settle on, for `fetchPulsePrices`.

***

### imageUrl

```ts
imageUrl: string | null;
```

The URL of the series' image.

***

### priceMethod

```ts
priceMethod: PulsePriceMethod | null;
```

The price of the feed that the rounds settle on. Show this one on a chart.

***

### slug

```ts
slug: string;
```

The series' URL name, such as `btc-updown-5m`.

***

### window

```ts
window: string | null;
```

The length of a round, as a label, such as `5m`.

***

### windowSeconds

```ts
windowSeconds: number;
```

The length of a round, in seconds.
