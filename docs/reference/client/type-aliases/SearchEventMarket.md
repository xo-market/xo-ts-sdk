# Type Alias: SearchEventMarket

```ts
type SearchEventMarket = object;
```

A market of an event that matched the text.

## Properties

### conditionId

```ts
conditionId: ConditionId | null;
```

The market's id on the order book. `null` for a market that does not trade on it.

***

### groupTitle

```ts
groupTitle: string | null;
```

The group the market sits under in the event.

***

### slug

```ts
slug: string | null;
```

The market's URL name. `null` while it has none yet.

***

### sortOrder

```ts
sortOrder: number;
```

Where the market comes in its event, from 0.

***

### status

```ts
status: MarketStatus | null;
```

Where the market is in its life.

***

### subeventSlug

```ts
subeventSlug: string | null;
```

The URL name of the sub-event the market belongs to, if any.

***

### title

```ts
title: string;
```

The market's title, such as `Above $100,000`.
