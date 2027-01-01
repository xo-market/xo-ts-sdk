# Type Alias: PublicSubscriptionSpec

```ts
type PublicSubscriptionSpec = 
  | MarketSubscriptionSpec
  | ActivitySubscriptionSpec
  | PulseSubscriptionSpec
  | PulsePricesSubscriptionSpec;
```

The topics a client without a wallet can subscribe to: `market`, `activity`, `pulse` and
`pulse_prices`.
