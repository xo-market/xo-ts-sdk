# Type Alias: PulseRound

```ts
type PulseRound = object;
```

One round of a pulse series: whether a price ends the round higher or lower than it began.

## Properties

### closingPrice

```ts
closingPrice: DecimalString | null;
```

The price at the end of the round. `null` until it is known.

***

### conditionId

```ts
conditionId: ConditionId | null;
```

The round's id on the order book. `null` for a round that does not trade yet.

***

### endDate

```ts
endDate: string;
```

When the round ends, as an ISO 8601 time.

***

### openingPrice

```ts
openingPrice: DecimalString | null;
```

The price at the start of the round, which the closing price is compared with. `null` until
it is known, about a second after the start.

***

### outcomes

```ts
outcomes: 
  | {
  down: PulseOutcome;
  up: PulseOutcome;
}
  | null;
```

The two outcomes. `null` for a round that does not trade yet.

***

### seriesSlug

```ts
seriesSlug: string;
```

The URL name of the series the round belongs to, such as `btc-updown-5m`.

***

### slug

```ts
slug: string;
```

The round's URL name, such as `btc-updown-5m-1798178400`.

***

### startDate

```ts
startDate: string;
```

When the round starts, as an ISO 8601 time.

***

### status

```ts
status: PulseRoundStatus;
```

Where the round is.

***

### winningOutcome

```ts
winningOutcome: "up" | "down" | null;
```

The side that won. `null` until the round has resolved.
