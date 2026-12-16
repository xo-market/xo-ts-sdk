# Type Alias: StoryPlayer

```ts
type StoryPlayer = object;
```

A player a pick names.

## Properties

### image

```ts
image: string | null;
```

A picture of the player.

***

### name

```ts
name: string;
```

The player's name.

***

### playerId

```ts
playerId: string;
```

The player's id in Stories.

***

### shortName

```ts
shortName: string | null;
```

The short name, such as the surname.

***

### side

```ts
side: "home" | "away" | string & object;
```

The player's side of the match: `home` or `away`.
