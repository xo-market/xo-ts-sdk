# Type Alias: StoryMarketState

```ts
type StoryMarketState = object;
```

How a story's market settled on chain.

## Properties

### closedAt

```ts
closedAt: string | null;
```

When it closed: a win can be claimed from then.

***

### refundPayout

```ts
refundPayout: 
  | {
  no: DecimalString;
  yes: DecimalString;
}
  | null;
```

On a refund, what one share of each side pays back, in USD.

***

### resolution

```ts
resolution: "yes" | "no" | "refund" | string & object | null;
```

How it settled once resolved or closed: `yes`, `no`, or `refund` at the match price.

***

### resolvedAt

```ts
resolvedAt: string | null;
```

When it resolved.

***

### status

```ts
status: string;
```

The market's status on chain, such as `ACTIVE`, `RESOLVED` or `CLOSED`.

***

### title

```ts
title: string | null;
```

The market's title.

***

### winningOutcome

```ts
winningOutcome: "yes" | "no" | null;
```

The side that won: `yes` (the story won) or `no`. `null` until resolved.
