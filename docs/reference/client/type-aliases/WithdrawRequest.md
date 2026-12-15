# Type Alias: WithdrawRequest

```ts
type WithdrawRequest = object;
```

What [SecureClient.withdraw](../interfaces/SecureClient.md#withdraw) takes.

## Properties

### amount

```ts
amount: string;
```

How much USDC leaves the trading wallet, such as `'25'`: at most 6 decimals.

***

### asset

```ts
asset: BridgeAsset | string;
```

What the recipient gets: an asset from `listWithdrawAssets`, or its `assetId`.

***

### recipient

```ts
recipient: string;
```

Who receives it, as the asset's chain writes addresses. A valid address that is wrong
cannot be undone: check it before you withdraw.
