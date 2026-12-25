# Type Alias: PulseRoundOpenedEvent

```ts
type PulseRoundOpenedEvent = object;
```

`round_opened`: a pulse round began to run, and its `openingPrice` is known.

## Properties

### round

```ts
round: PulseRound;
```

The round. It is the `liveRound` of its series now.

***

### timestamp

```ts
timestamp: number;
```

When the round started, in Unix milliseconds.

***

### topic

```ts
topic: "pulse";
```

`'pulse'`.

***

### type

```ts
type: "round_opened";
```

`'round_opened'`.
