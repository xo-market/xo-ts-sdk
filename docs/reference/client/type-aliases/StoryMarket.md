# Type Alias: StoryMarket

```ts
type StoryMarket = object;
```

A pick of a match, with its indicative odds.

## Properties

### available

```ts
available: boolean;
```

Whether it can be picked now. A pick that cannot is listed for context.

***

### combinesOnSameMatch

```ts
combinesOnSameMatch: boolean;
```

`false` when it does not combine with another leg on the same match.

***

### key

```ts
key: string;
```

The pick's key: name it in a [StoryLeg](StoryLeg.md) with the match's `fixtureId`.

***

### label

```ts
label: string;
```

What the pick says, such as `Arsenal win`.

***

### line

```ts
line: number | null;
```

The line of an over/under or a handicap, such as `2.5`. `null` for a pick without one.

***

### market

```ts
market: string;
```

The kind of pick: `result`, `goals`, `btts`, `scorer`, `prop`, `points`, `spread`...

***

### odds

```ts
odds: DecimalString | null;
```

Indicative decimal odds, for display: a quote gives the price. `null` when not priced.

***

### period

```ts
period: "full" | "first" | string & object;
```

The part of the match it is about: `full` or `first` (the first half).

***

### player

```ts
player: StoryPlayer | null;
```

The player it names, on a scorer or player-stat pick.

***

### unavailableReason

```ts
unavailableReason: StoryUnavailableReason | null;
```

Why it cannot be picked; `null` while it can.
