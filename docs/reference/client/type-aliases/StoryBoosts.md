# Type Alias: StoryBoosts

```ts
type StoryBoosts = object;
```

The boosted stories the account can still place today.

## Properties

### budgetExhausted

```ts
budgetExhausted: boolean;
```

`true` when XO's boost budget for the day is spent: no boost even with some `left`.

***

### curve

```ts
curve: StoryBoostCurve | null;
```

The curve in force. `null` when XO does not say.

***

### enabled

```ts
enabled: boolean;
```

`false` when boosts are off.

***

### left

```ts
left: number;
```

How many are left today.

***

### perDay

```ts
perDay: number;
```

How many a day.

***

### resetsAt

```ts
resetsAt: string;
```

The next UTC midnight, when the count starts again.

***

### usedToday

```ts
usedToday: number;
```

How many were used today, an accept in progress included.
