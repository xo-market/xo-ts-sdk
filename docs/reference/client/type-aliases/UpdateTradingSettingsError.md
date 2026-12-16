# Type Alias: UpdateTradingSettingsError

```ts
type UpdateTradingSettingsError = AccountReadError;
```

The error union of [SecureClient.updateTradingSettings](../interfaces/SecureClient.md#updatetradingsettings): those of a read. An error says
`mayHaveLanded: true` when the settings may have been saved anyway.
