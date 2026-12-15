# Type Alias: ChainFamily

```ts
type ChainFamily = "evm" | "solana" | "bitcoin" | string & object;
```

A family of chains that share an address format: `evm` (Ethereum, Base, Arbitrum and the
other EVM chains), `solana`, `bitcoin`, and others the bridge may add.
