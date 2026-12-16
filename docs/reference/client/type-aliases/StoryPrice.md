# Type Alias: StoryPrice

```ts
type StoryPrice = object;
```

One main price of a match.

## Properties

### available

```ts
available: boolean;
```

Whether it can be picked now.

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

What the pick says.

***

### odds

```ts
odds: DecimalString;
```

Indicative decimal odds, for display: a quote gives the price.

***

### unavailableReason

```ts
unavailableReason: StoryUnavailableReason | null;
```

Why it cannot be picked; `null` while it can.
