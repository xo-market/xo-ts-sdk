# Type Alias: BridgeLeg

```ts
type BridgeLeg = object;
```

One end of a transfer.

## Properties

### address

```ts
address: string | null;
```

Who received the funds, on the destination. `null` when not known.

***

### chain

```ts
chain: string | null;
```

The chain's display name, such as `Base`, when the bridge gave it.

***

### chainId

```ts
chainId: string | null;
```

`null` when this end is not a chain.

***

### tokenAddress

```ts
tokenAddress: string | null;
```

***

### transactionHash

```ts
transactionHash: string | null;
```

The transaction on this chain, once there is one.
