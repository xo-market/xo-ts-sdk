# Type Alias: StoryFixturePrices

```ts
type StoryFixturePrices = object;
```

The main prices of the open matches.

## Properties

### fixtures

```ts
fixtures: StoryFixturePrice[];
```

One entry per match with a price; a match with none is left out.

***

### pricedAt

```ts
pricedAt: string | null;
```

When XO read the prices. `null` when it has not yet.

***

### truncated

```ts
truncated: boolean;
```

`true` when more matches are open than were priced.
