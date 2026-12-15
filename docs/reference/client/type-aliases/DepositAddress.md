# Type Alias: DepositAddress

```ts
type DepositAddress = object;
```

An address that turns what is sent to it into USDC in your trading wallet. One per chain
family, and it stays the same: send to it as often as you like.

## Properties

### address

```ts
address: string;
```

***

### chainFamily

```ts
chainFamily: ChainFamily;
```

The chains this address takes funds on: every chain of the family.
