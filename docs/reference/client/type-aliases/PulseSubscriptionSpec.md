# Type Alias: PulseSubscriptionSpec

```ts
type PulseSubscriptionSpec = object;
```

The `pulse` topic: the rounds of the pulse series, as each one opens and resolves.

## Properties

### seriesSlugs?

```ts
seriesSlugs?: readonly string[];
```

The series to follow, by URL name, such as `btc-updown-5m`. Every series when it is left out.
A series that does not exist is not an error: no event comes for it.

***

### topic

```ts
topic: "pulse";
```

`'pulse'`.
