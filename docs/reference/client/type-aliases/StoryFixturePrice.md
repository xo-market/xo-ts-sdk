# Type Alias: StoryFixturePrice

```ts
type StoryFixturePrice = object;
```

The main prices of one match: who wins, the main total and the main handicap.

## Properties

### fixtureId

```ts
fixtureId: string;
```

The match.

***

### phase

```ts
phase: "pre" | "live" | string & object;
```

`pre` before kick-off, `live` while it is played.

***

### spread

```ts
spread: 
  | {
  away: StoryPrice;
  home: StoryPrice;
  line: number;
}
  | null;
```

The main handicap: `line` is the home side's (`-1.5`: home gives 1.5). `null` when not
priced, and on soccer and cricket.

***

### total

```ts
total: 
  | {
  line: number;
  over: StoryPrice;
  under: StoryPrice;
}
  | null;
```

The main total (goals, points, runs...): over and under its `line`. `null` when not priced.

***

### winner

```ts
winner: (StoryPrice & object)[];
```

The full-match winner: home, the draw where there is one, away.
