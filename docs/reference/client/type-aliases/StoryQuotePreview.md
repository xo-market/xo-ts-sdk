# Type Alias: StoryQuotePreview

```ts
type StoryQuotePreview = object;
```

An indicative price for legs still being picked: for display, not an offer.

## Properties

### baseOdds

```ts
baseOdds: DecimalString;
```

The odds before a boost. Equal to `odds` without one.

***

### boost

```ts
boost: DecimalString;
```

What a boost would add, as a fraction; `'0'` without one.

***

### capped

```ts
capped: boolean;
```

`true` when the odds were capped at the highest odds allowed.

***

### debit

```ts
debit: DecimalString | null;
```

What placing it would take from the account, with a stake.

***

### legs

```ts
legs: object[];
```

Each leg's odds.

#### fixtureId

```ts
fixtureId: string;
```

#### key

```ts
key: string;
```

#### label

```ts
label: string;
```

#### odds

```ts
odds: DecimalString;
```

***

### odds

```ts
odds: DecimalString;
```

The odds a story of these legs would be offered at now.

***

### payout

```ts
payout: DecimalString | null;
```

What a win would pay, with a stake.

***

### price

```ts
price: DecimalString | null;
```

The price of one share, with a stake.

***

### pricedAt

```ts
pricedAt: string;
```

When the legs were priced.

***

### shares

```ts
shares: DecimalString | null;
```

How many shares the stake buys, with a stake.

***

### warnings

```ts
warnings: (
  | "BELOW_MIN_CONDITIONS"
  | "CAPPED"
  | "BELOW_MIN_ODDS"
  | "EXPOSURE_LIMIT"
  | string & object)[];
```

Notes that do not stop a quote: `BELOW_MIN_CONDITIONS` (too few legs yet), `CAPPED`,
`BELOW_MIN_ODDS`, `EXPOSURE_LIMIT`.
