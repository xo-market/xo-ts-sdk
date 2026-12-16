# Type Alias: StoryPackPick

```ts
type StoryPackPick = object;
```

A pick of a pack.

## Properties

### away

```ts
away: StoryTeam | null;
```

The away team.

***

### fixtureId

```ts
fixtureId: string;
```

The match.

***

### fixtureName

```ts
fixtureName: string | null;
```

The match, such as `Liverpool v AFC Bournemouth`.

***

### home

```ts
home: StoryTeam | null;
```

The home team.

***

### key

```ts
key: string;
```

The pick's key.

***

### kickoffAt

```ts
kickoffAt: string | null;
```

When the match starts.

***

### label

```ts
label: string | null;
```

What the pick says.

***

### playerImage

```ts
playerImage: string | null;
```

A picture of that player.

***

### playerSide

```ts
playerSide: "home" | "away" | string & object | null;
```

The side of the player a player pick names.

***

### sport

```ts
sport: StorySport | null;
```

The sport.
