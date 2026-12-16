# Type Alias: StorySport

```ts
type StorySport = 
  | "soccer"
  | "basketball"
  | "cricket"
  | "american_football"
  | "tennis"
  | "esports"
  | "mma"
  | "crypto"
  | string & object;
```

A sport Stories offers: `soccer`, `basketball`, `cricket`, `american_football`, `tennis`,
`esports` or `mma`. A leg of a coin's price is `crypto`. A sport added later reads as its
own string.
