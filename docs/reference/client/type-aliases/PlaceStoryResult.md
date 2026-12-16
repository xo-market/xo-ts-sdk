# Type Alias: PlaceStoryResult

```ts
type PlaceStoryResult = 
  | {
  placed: true;
  story: Story;
}
  | {
  expiresAt: string;
  placed: false;
  price: DecimalString;
  quoteId: string;
  reason: "requote";
};
```

What [SecureClient.placeStory](../interfaces/SecureClient.md#placestory) ends with: the placed story, or a refusal because the
price moved (`'requote'`), with the new price and when it ends. Nothing was placed then, and
nothing was signed again: to take the new price, place the story again.

## Union Members

### Type Literal

```ts
{
  placed: true;
  story: Story;
}
```

***

### Type Literal

```ts
{
  expiresAt: string;
  placed: false;
  price: DecimalString;
  quoteId: string;
  reason: "requote";
}
```

#### expiresAt

```ts
expiresAt: string;
```

When the new price ends (ISO 8601).

#### placed

```ts
placed: false;
```

#### price

```ts
price: DecimalString;
```

The new price of a share, from 0 to 1.

#### quoteId

```ts
quoteId: string;
```

The id of the quote with the new price. For legs it is the quote that was placed. For a
featured pack whose boost changed it can be a new quote's id.

#### reason

```ts
reason: "requote";
```
