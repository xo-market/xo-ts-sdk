# Type Alias: StoryQuote

```ts
type StoryQuote = 
  | {
  debit: DecimalString | null;
  expired: boolean;
  expiresAt: string | null;
  legs: StoryLeg[];
  packId: string | null;
  payout: DecimalString | null;
  price: DecimalString | null;
  quoteId: string;
  stake: DecimalString;
  state: "QUOTED";
  story: null;
}
  | {
  failureReason: string | null;
  packId: string | null;
  quoteId: string;
  state: StoryQuoteState;
  story: Story;
};
```

A quote of the account: before it is accepted, its price and legs (`story: null`); after,
the story's state and the story. Tell them apart by `story`: `state` stays open to states
added later, so it does not narrow the type.

## Union Members

### Type Literal

```ts
{
  debit: DecimalString | null;
  expired: boolean;
  expiresAt: string | null;
  legs: StoryLeg[];
  packId: string | null;
  payout: DecimalString | null;
  price: DecimalString | null;
  quoteId: string;
  stake: DecimalString;
  state: "QUOTED";
  story: null;
}
```

#### debit

```ts
debit: DecimalString | null;
```

What placing it would take from the account, in USD.

#### expired

```ts
expired: boolean;
```

Whether that time has passed.

#### expiresAt

```ts
expiresAt: string | null;
```

When the quote stops being accepted.

#### legs

```ts
legs: StoryLeg[];
```

The legs it prices.

#### packId

```ts
packId: string | null;
```

The pack it prices; `null` for a story the user built.

#### payout

```ts
payout: DecimalString | null;
```

What a win would pay, in USD.

#### price

```ts
price: DecimalString | null;
```

The price of one share, from 0 to 1.

#### quoteId

```ts
quoteId: string;
```

The quote's id.

#### stake

```ts
stake: DecimalString;
```

The stake, in USD.

#### state

```ts
state: "QUOTED";
```

Not accepted yet.

#### story

```ts
story: null;
```

No story yet.

***

### Type Literal

```ts
{
  failureReason: string | null;
  packId: string | null;
  quoteId: string;
  state: StoryQuoteState;
  story: Story;
}
```

#### failureReason

```ts
failureReason: string | null;
```

Why it failed, when `state` is `FAILED`.

#### packId

```ts
packId: string | null;
```

The pack it was bought from.

#### quoteId

```ts
quoteId: string;
```

The quote's id.

#### state

```ts
state: StoryQuoteState;
```

The story's state.

#### story

```ts
story: Story;
```

The story.
