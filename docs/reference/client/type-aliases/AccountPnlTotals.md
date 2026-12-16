# Type Alias: AccountPnlTotals

```ts
type AccountPnlTotals = object;
```

The account-wide totals of an [AccountPnl](AccountPnl.md), in dollars. A figure XO does not know is `null`, never 0.

## Properties

### cash

```ts
cash: DecimalString | null;
```

Spendable USDC in the wallet.

***

### claimableAmount

```ts
claimableAmount: DecimalString;
```

Final payouts not claimed yet.

***

### complete

```ts
complete: boolean;
```

Every figure is known, and every position is valued by its book or its payout, none by mark.

***

### coverage

```ts
coverage: object;
```

How many open positions were valued, and how.

#### byBook

```ts
byBook: number;
```

#### byMark

```ts
byMark: number;
```

#### byPayout

```ts
byPayout: number;
```

#### positions

```ts
positions: number;
```

#### unvalued

```ts
unvalued: number;
```

***

### otherIncome

```ts
otherIncome: DecimalString | null;
```

Creator, refund and creator-fee income, kept out of the trading profit and loss.

***

### portfolioValue

```ts
portfolioValue: DecimalString | null;
```

`cash + positionsValue + claimableAmount`.

***

### positionsValue

```ts
positionsValue: DecimalString | null;
```

What the open positions are worth.

***

### realizedPnl

```ts
realizedPnl: DecimalString | null;
```

All the profit or loss taken by trading: sales and settlements.

***

### totalPnl

```ts
totalPnl: DecimalString | null;
```

`realizedPnl + unrealizedPnl`.

***

### unclaimedPnl

```ts
unclaimedPnl: DecimalString | null;
```

The result of won or voided holdings not claimed yet: the payout minus their cost. It is in
`unrealizedPnl`, and moves to `realizedPnl` when claimed, so `totalPnl` does not change.

***

### unrealizedPnl

```ts
unrealizedPnl: DecimalString | null;
```

The profit or loss on the open positions, plus `unclaimedPnl`.
