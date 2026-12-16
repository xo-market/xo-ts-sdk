# Type Alias: TradingSettings

```ts
type TradingSettings = object;
```

The account's trading settings: the most a market order may slip, in percent, for each
family of markets. A family with nothing saved is `null`, and XO's default applies to it.

## Properties

### maxSlippagePercent

```ts
maxSlippagePercent: object;
```

#### convictions

```ts
convictions: DecimalString | null;
```

Conviction markets.

#### predictions

```ts
predictions: DecimalString | null;
```

Prediction markets: the markets of the order book.

#### pulse

```ts
pulse: DecimalString | null;
```

Pulse markets.
