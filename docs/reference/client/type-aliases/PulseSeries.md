# Type Alias: PulseSeries

```ts
type PulseSeries = PulseSeriesInfo & object;
```

One pulse series, with its recent, live and next rounds.

## Type Declaration

### liveRound

```ts
liveRound: PulseRound | null;
```

The round running now. `null` when none is.

### name

```ts
name: string;
```

The series' name, such as `BTC Up or Down 5m`.

### pastRounds

```ts
pastRounds: PulseRound[];
```

The rounds that ended in the last 24 hours, newest first, 10 at most.

### status

```ts
status: "active" | "paused" | "disabled" | string & object;
```

Whether new rounds are opened: only while the series is `active`.

### upcomingRounds

```ts
upcomingRounds: PulseRound[];
```

The next rounds, soonest first. The last ones may not trade yet.
