# Type Alias: PulseBoardSeries

```ts
type PulseBoardSeries = PulseSeriesInfo & object;
```

A running pulse series, with the round that trades now and the one before it.

## Type Declaration

### liveRound

```ts
liveRound: PulseRound | null;
```

The round running now. `null` when none is, such as just before a series' first round.

### previousRound

```ts
previousRound: PulseRound | null;
```

The round that ended last. `null` when there is none.
