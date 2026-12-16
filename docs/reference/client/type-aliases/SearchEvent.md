# Type Alias: SearchEvent

```ts
type SearchEvent = object;
```

An event that matched the text, with the markets of it that matched.

## Properties

### id

```ts
id: string;
```

XO's id for the event.

***

### image

```ts
image: string | null;
```

The event's picture.

***

### marketCount

```ts
marketCount: number;
```

How many public markets the event has.

***

### matchedMarketCount

```ts
matchedMarketCount: number;
```

How many of them matched the text.

***

### matchedMarkets

```ts
matchedMarkets: SearchEventMarket[];
```

The markets that matched.

***

### slug

```ts
slug: string;
```

The event's URL name.

***

### status

```ts
status: MarketStatus | null;
```

The status every public market of the event shares, else `null`.

***

### title

```ts
title: string;
```

The event's name.

***

### volume

```ts
volume: DecimalString;
```

How much has traded on the event, in dollars.
