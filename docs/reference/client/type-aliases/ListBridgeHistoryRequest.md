# Type Alias: ListBridgeHistoryRequest

```ts
type ListBridgeHistoryRequest = object;
```

What [SecureClient.listBridgeHistory](../interfaces/SecureClient.md#listbridgehistory) takes.

## Properties

### dateFrom?

```ts
dateFrom?: string;
```

Finished on or after this time (ISO 8601).

***

### dateTo?

```ts
dateTo?: string;
```

Finished on or before this time; a bare date (`2026-12-31`) covers the whole UTC day.
