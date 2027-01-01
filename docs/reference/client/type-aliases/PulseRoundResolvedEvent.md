# Type Alias: PulseRoundResolvedEvent

```ts
type PulseRoundResolvedEvent = object;
```

`round_resolved`: the winner of a pulse round is known. The winnings can be redeemed once the
market has settled, a few seconds later.

## Properties

### round

```ts
round: PulseRound;
```

The round. It is the `previousRound` of its series now.

***

### timestamp

```ts
timestamp: number;
```

When the round ended, in Unix milliseconds.

***

### topic

```ts
topic: "pulse";
```

`'pulse'`.

***

### type

```ts
type: "round_resolved";
```

`'round_resolved'`.
