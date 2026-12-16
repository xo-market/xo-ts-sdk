# Type Alias: StoryBoostCurve

```ts
type StoryBoostCurve = object;
```

The boost curve: how much a boost adds, by the story's odds and stake.

## Properties

### boostAtFlat

```ts
boostAtFlat: DecimalString;
```

The boost from `flatFromOdds`, as a fraction.

***

### boostAtStart

```ts
boostAtStart: DecimalString;
```

The boost at `startsAtOdds`, as a fraction.

***

### endsAtOdds

```ts
endsAtOdds: DecimalString | null;
```

From these odds there is no boost; `null` when it never ends.

***

### flatFromOdds

```ts
flatFromOdds: DecimalString;
```

From these odds the boost stays flat.

***

### fullStake

```ts
fullStake: DecimalString;
```

Stakes up to this get the full boost, in USD.

***

### maxBoost

```ts
maxBoost: DecimalString;
```

The largest boost.

***

### maxBoostAtOdds

```ts
maxBoostAtOdds: DecimalString;
```

The lowest odds that get it.

***

### stakeCurve

```ts
stakeCurve: DecimalString;
```

Above `fullStake` the boost shrinks by `stakeCurve / (stakeCurve + stake - fullStake)`.

***

### startsAtOdds

```ts
startsAtOdds: DecimalString;
```

Below these odds there is no boost.
