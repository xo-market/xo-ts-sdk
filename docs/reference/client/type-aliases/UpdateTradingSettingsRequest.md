# Type Alias: UpdateTradingSettingsRequest

```ts
type UpdateTradingSettingsRequest = object;
```

What [SecureClient.updateTradingSettings](../interfaces/SecureClient.md#updatetradingsettings) takes.

## Properties

### maxSlippagePercent

```ts
maxSlippagePercent: object;
```

The most a market order may slip, in percent, per family of markets: from 0.1 to 100, with
at most one decimal, such as `5` or `'2.5'`. The settings are replaced as a whole: a family
left out is cleared, and XO's default applies to it. `{}` clears them all.

#### convictions?

```ts
convictions?: SlippagePercent;
```

Conviction markets.

#### predictions?

```ts
predictions?: SlippagePercent;
```

Prediction markets: the markets of the order book.

#### pulse?

```ts
pulse?: SlippagePercent;
```

Pulse markets.
