# Type Alias: BridgeAsset

```ts
type BridgeAsset = object;
```

A token on one chain that a deposit can be sent in, or a withdrawal can deliver. Pass it, or
its `assetId`, to [SecureClient.withdraw](../interfaces/SecureClient.md#withdraw).

## Properties

### assetId

```ts
assetId: string;
```

The SDK's id for this token on this chain: `<chainFamily>:<chainId>:<tokenAddress>`.

***

### chain

```ts
chain: string;
```

The chain's short name, such as `base` or `solana`.

***

### chainFamily

```ts
chainFamily: ChainFamily;
```

***

### chainId

```ts
chainId: string;
```

The chain's id: a number for EVM chains (`8453`), a name for others (`mainnet`).

***

### decimals

```ts
decimals: number;
```

***

### estimatedSeconds

```ts
estimatedSeconds: number | null;
```

Roughly how long a deposit takes to land, in seconds. `null` when not known.

***

### minimumUsd

```ts
minimumUsd: DecimalString | null;
```

The smallest deposit, in dollars, for a deposit asset. `null` for a withdraw asset.

***

### name

```ts
name: string;
```

The token's name, such as `USD Coin`.

***

### symbol

```ts
symbol: string;
```

The token's symbol, such as `USDC`.

***

### tokenAddress

```ts
tokenAddress: string;
```

The token's address on that chain. EVM addresses are in lower case.
