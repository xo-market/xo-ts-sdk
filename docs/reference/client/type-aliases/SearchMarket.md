# Type Alias: SearchMarket

```ts
type SearchMarket = object;
```

A market that stands alone and matched the text.

## Properties

### conditionId

```ts
conditionId: ConditionId | null;
```

The market's id on the order book. `null` for a market that does not trade on it.

***

### image

```ts
image: string | null;
```

The market's picture.

***

### slug

```ts
slug: string;
```

The market's URL name.

***

### status

```ts
status: MarketStatus | null;
```

Where the market is in its life.

***

### title

```ts
title: string;
```

What the market asks.

***

### volume

```ts
volume: DecimalString;
```

How much has traded, in dollars.
