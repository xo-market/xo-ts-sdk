# Type Alias: PulseRoundDetails

```ts
type PulseRoundDetails = PulseRound & object;
```

One round of a pulse series, with the series it belongs to.

## Type Declaration

### series

```ts
series: PulseSeriesInfo | null;
```

The series of the round. `null` when the series no longer exists.
