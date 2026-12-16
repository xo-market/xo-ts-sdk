# Type Alias: AccountPnlPosition

```ts
type AccountPnlPosition = object;
```

One open position of an [AccountPnl](AccountPnl.md). Amounts are in dollars; a figure XO does not know is `null`.

## Properties

### conditionId

```ts
conditionId: ConditionId | null;
```

The market's id on the order book. `null` for a market of another kind.

***

### freeShares

```ts
freeShares: DecimalString | null;
```

The shares not held by open orders (markets of the order book only).

***

### marketStatus

```ts
marketStatus: MarketStatus | null;
```

Where the market is in its life.

***

### outcomeIndex

```ts
outcomeIndex: number | null;
```

The outcome's index in the market: 0 for Yes, 1 for No.

***

### positionId

```ts
positionId: string | null;
```

XO's id for the position (the `positionId` of a [Position](Position.md)).

***

### quote

```ts
quote: AccountPnlQuote | null;
```

What selling the holding now would return. `null` when XO did not read the book.

***

### realizedPnl

```ts
realizedPnl: DecimalString | null;
```

The profit or loss already taken on this holding.

***

### remainingCost

```ts
remainingCost: DecimalString | null;
```

What the shares held cost, buy fees included.

***

### shares

```ts
shares: DecimalString;
```

The shares held.

***

### totalPnl

```ts
totalPnl: DecimalString | null;
```

`realizedPnl + unrealizedPnl`.

***

### unrealizedPnl

```ts
unrealizedPnl: DecimalString | null;
```

`value - remainingCost`.

***

### valuation

```ts
valuation: PnlValuation;
```

How the position was valued.

***

### value

```ts
value: DecimalString | null;
```

What the shares are worth now: see `valuation`.

***

### valuedBy

```ts
valuedBy: "book" | "payout" | "mark" | string & object | null;
```

What the value is based on: the book, a payout or the mark price. `null` when unvalued.
