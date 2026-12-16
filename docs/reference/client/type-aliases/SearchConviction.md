# Type Alias: SearchConviction

```ts
type SearchConviction = object;
```

A conviction that matched the text: a market a user created and backs.

## Properties

### creator

```ts
creator: 
  | {
  profileImage: string | null;
  username: string;
}
  | null;
```

Who created it. `null` when no user did.

***

### id

```ts
id: string;
```

XO's id for the conviction's event.

***

### image

```ts
image: string | null;
```

The conviction's picture.

***

### slug

```ts
slug: string;
```

The conviction's URL name.

***

### status

```ts
status: MarketStatus | null;
```

The status of the market behind it.

***

### title

```ts
title: string;
```

What the conviction asks.

***

### volume

```ts
volume: DecimalString;
```

How much has traded, in dollars.
