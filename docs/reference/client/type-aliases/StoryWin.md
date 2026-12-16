# Type Alias: StoryWin

```ts
type StoryWin = object;
```

A won story, shown by its owner's public name.

## Properties

### legs

```ts
legs: StoryWinLeg[];
```

Its legs.

***

### odds

```ts
odds: DecimalString;
```

The odds it was placed at.

***

### payout

```ts
payout: DecimalString;
```

What it paid, in USD.

***

### stake

```ts
stake: DecimalString;
```

The stake, in USD.

***

### storyId

```ts
storyId: string;
```

The story's id.

***

### user

```ts
user: object;
```

Who won: their username and picture.

#### profileImage

```ts
profileImage: string | null;
```

#### username

```ts
username: string | null;
```

***

### wonAt

```ts
wonAt: string;
```

When it was decided.
