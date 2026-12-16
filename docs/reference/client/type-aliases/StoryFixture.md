# Type Alias: StoryFixture

```ts
type StoryFixture = object;
```

A match open to picks.

## Properties

### away

```ts
away: StoryTeam;
```

The away team.

***

### closesAt

```ts
closesAt: string | null;
```

When picks on this match close: a few minutes before kick-off. `null` in search results,
which do not say.

***

### fixtureId

```ts
fixtureId: string;
```

The match's id in Stories: the `fixtureId` of its legs.

***

### home

```ts
home: StoryTeam;
```

The home team.

***

### kickoffAt

```ts
kickoffAt: string;
```

When the match starts.

***

### league

```ts
league: string;
```

The league's id, such as `england_-_premier_league`.

***

### leagueName

```ts
leagueName: string | null;
```

The league's name, such as `England - Premier League`.

***

### sport

```ts
sport: StorySport;
```

The sport.
