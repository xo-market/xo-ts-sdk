# Type Alias: PulsePriceEvent

```ts
type PulsePriceEvent = object;
```

`price`: a new price of a feed the pulse rounds settle on, about one a second.

## Properties

### feedId

```ts
feedId: string;
```

The feed's id, such as `crypto.btc.usd`.

***

### method

```ts
method: PulsePriceMethod;
```

Which price of the feed it is.

***

### price

```ts
price: DecimalString;
```

The price in dollars.

***

### timestamp

```ts
timestamp: number;
```

When the price was taken, in Unix milliseconds.

***

### topic

```ts
topic: "pulse_prices";
```

`'pulse_prices'`.

***

### type

```ts
type: "price";
```

`'price'`.
