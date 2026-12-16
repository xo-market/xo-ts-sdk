# Type Alias: Story

```ts
type Story = object;
```

One of the account's stories, with its market on chain.

## Properties

### baseOdds

```ts
baseOdds: DecimalString | null;
```

The odds before a boost; `null` without one.

***

### boost

```ts
boost: DecimalString | null;
```

What a boost added, as a fraction; `null` without one.

***

### claim

```ts
claim: object;
```

Whether a payout can be claimed, and the claim once made.

#### claimable

```ts
claimable: boolean;
```

#### claimed

```ts
claimed: boolean;
```

#### claimedAmount

```ts
claimedAmount: DecimalString | null;
```

#### claimedAt

```ts
claimedAt: string | null;
```

#### txHash

```ts
txHash: string | null;
```

***

### closedAt

```ts
closedAt: string | null;
```

When its market closed.

***

### collateral

```ts
collateral: Address;
```

The address of the collateral token the market pays out in.

***

### conditionId

```ts
conditionId: ConditionId | null;
```

The story's market on chain. `null` before it exists.

***

### createdAt

```ts
createdAt: string;
```

When it was placed.

***

### debit

```ts
debit: DecimalString;
```

What was taken from the account: the stake less XO's rounding, in USD.

***

### indexedAt

```ts
indexedAt: string | null;
```

When the market was last indexed.

***

### legs

```ts
legs: StoryPick[];
```

Its legs.

***

### market

```ts
market: StoryMarketState | null;
```

The market on chain; `null` until it is indexed.

***

### odds

```ts
odds: DecimalString;
```

The odds it was placed at.

***

### packId

```ts
packId: string | null;
```

The pack it was bought from; `null` for a story the user built.

***

### packName

```ts
packName: string | null;
```

The pack's name.

***

### payout

```ts
payout: DecimalString;
```

What a win pays, in USD.

***

### pnl

```ts
pnl: object;
```

Profit and loss on the market, in USD: realised by claims, and the open position's value.

#### realised

```ts
realised: DecimalString | null;
```

#### unrealised

```ts
unrealised: DecimalString | null;
```

***

### position

```ts
position: 
  | {
  avgPrice: DecimalString | null;
  costBasis: DecimalString;
  status: string;
  yesShares: DecimalString;
}
  | null;
```

The account's Yes position on the market.

***

### proposed

```ts
proposed: boolean;
```

`true` while its outcome is proposed and waits to be confirmed.

***

### quoteId

```ts
quoteId: string;
```

The id of the quote the story was placed from: the id to read it with.

***

### refundAmount

```ts
refundAmount: DecimalString;
```

What a refund returns, in USD: meaningful when `status` is a refund.

***

### resolvedAt

```ts
resolvedAt: string | null;
```

When it was decided.

***

### stake

```ts
stake: DecimalString;
```

The stake, in USD.

***

### status

```ts
status: StoryStatus;
```

Where the story stands.

***

### tokenIds

```ts
tokenIds: 
  | {
  no: TokenId;
  yes: TokenId;
}
  | null;
```

The outcome tokens of its market: Yes is the story's side.
