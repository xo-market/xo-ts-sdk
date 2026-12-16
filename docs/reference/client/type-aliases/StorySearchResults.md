# Type Alias: StorySearchResults

```ts
type StorySearchResults = object;
```

What a Stories search found.

## Properties

### coins

```ts
coins: string[];
```

The coins whose symbol or name matches, such as `BTC`.

***

### fixtures

```ts
fixtures: StoryFixture[];
```

The matches whose teams or league match, and those of the players found.

***

### players

```ts
players: object[];
```

The players whose name matches, each on a match of `fixtures`.

#### fixtureId

```ts
fixtureId: string;
```

#### name

```ts
name: string;
```
