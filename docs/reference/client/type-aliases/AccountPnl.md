# Type Alias: AccountPnl

```ts
type AccountPnl = object;
```

The profit and loss of an account: its cash, portfolio value, realized and unrealized profit
and loss, and each open position valued at what selling it now would return after estimated
fees.

## Properties

### asOf

```ts
asOf: string;
```

When XO read the figures, as an ISO 8601 time. They can lag the live state by a few seconds.

***

### policy

```ts
policy: "mark" | "strict" | string & object;
```

How a position that cannot sell now is valued: `mark`, at the mark price, or `strict`, not
at all.

***

### positions

```ts
positions: AccountPnlPosition[];
```

The open positions.

***

### totals

```ts
totals: AccountPnlTotals;
```

The totals, always of the whole account.
