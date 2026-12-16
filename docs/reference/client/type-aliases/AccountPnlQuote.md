# Type Alias: AccountPnlQuote

```ts
type AccountPnlQuote = object;
```

What selling a holding now would return, read from the order book. Amounts in dollars.

## Properties

### bookAsOf

```ts
bookAsOf: string | null;
```

When the book was read, as an ISO 8601 time. `null` when XO gave none.

***

### estimatedFees

```ts
estimatedFees: DecimalString | null;
```

The estimated taker fee of the sale. `null` when nothing can sell.

***

### fillableShares

```ts
fillableShares: DecimalString;
```

The shares the book can take now.

***

### grossProceeds

```ts
grossProceeds: DecimalString | null;
```

What the sale would bring before fees. `null` when nothing can sell.

***

### netProceeds

```ts
netProceeds: DecimalString | null;
```

What the sale would bring after fees. `null` when nothing can sell.

***

### onlyOwnBids

```ts
onlyOwnBids: boolean;
```

The book has bids, and all of them are the holder's own.

***

### partial

```ts
partial: 
  | {
  assignedCost: DecimalString;
  netProceeds: DecimalString;
  pnl: DecimalString;
  shares: DecimalString;
}
  | null;
```

When only part of the holding can sell now: the quote for that part, with the cost it is
assigned and its profit or loss. Never the profit or loss of the whole position.
