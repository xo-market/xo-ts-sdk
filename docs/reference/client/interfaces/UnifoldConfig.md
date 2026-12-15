# Interface: UnifoldConfig

Where deposits and withdrawals go: Unifold's API and a publishable key for it.

## Properties

### apiUrl

```ts
apiUrl: string;
```

Unifold's API, `https://api.unifold.io` on mainnet.

***

### publishableKey

```ts
publishableKey: string;
```

A Unifold publishable key: `pk_` and the rest. Safe to ship; never a secret `sk_` key.
