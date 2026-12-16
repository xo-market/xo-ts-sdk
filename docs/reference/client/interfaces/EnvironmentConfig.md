# Interface: EnvironmentConfig

The typed configuration every client uses: URLs, chain id and contract addresses.

## Properties

### appUrl?

```ts
appUrl?: string;
```

The XO website of this environment, for example `https://app.example.com`: links the SDK
hands out, such as a shared story's page, are on it. Optional: without it, such a link is
`null`. [production](../variables/production.md) has none for now: the shared story page is not live on mainnet
yet, so a mainnet share link is `null` and the share id identifies the shared story.

***

### backendSocketUrl

```ts
backendSocketUrl: string;
```

***

### backendUrl

```ts
backendUrl: string;
```

***

### chainId

```ts
chainId: number;
```

***

### contracts

```ts
contracts: object;
```

#### clobMarketManager

```ts
clobMarketManager: `0x${string}`;
```

#### conditionalTokens

```ts
conditionalTokens: `0x${string}`;
```

#### ctfExchange

```ts
ctfExchange: `0x${string}`;
```

#### ecdsaValidator

```ts
ecdsaValidator: `0x${string}`;
```

#### kernelFactory

```ts
kernelFactory: `0x${string}`;
```

#### usdc

```ts
usdc: `0x${string}`;
```

***

### kernelVersion

```ts
kernelVersion: "0.3.1";
```

***

### name

```ts
name: string;
```

***

### orderbookMarketWsUrl

```ts
orderbookMarketWsUrl: string;
```

***

### orderbookUrl

```ts
orderbookUrl: string;
```

***

### orderbookUserWsUrl

```ts
orderbookUserWsUrl: string;
```

***

### rpcUrl

```ts
rpcUrl: string;
```

***

### siweDomain

```ts
siweDomain: string;
```

The `domain` of the SIWE (EIP-4361) message the backend issues for a wallet login,
for example `beta.xo.market`. The SDK signs a login message only if it names this
domain, so a compromised or look-alike server cannot get a signature for another site.

***

### siweUri

```ts
siweUri: string;
```

The `URI` of that message, for example `https://beta.xo.market`. Compared as written.

***

### sponsorUrl?

```ts
sponsorUrl?: string;
```

This environment's gas path is the sponsor: the service that pays the gas of sponsored
transactions, for plain wallets and smart wallets alike. [production](../variables/production.md) has one.
Without it, only `rail: 'direct'` (a plain wallet that pays its own gas) can send.
