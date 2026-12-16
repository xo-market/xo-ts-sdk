# Type Alias: StoryLeg

```ts
type StoryLeg = object;
```

A pick, by its match and its key: the `fixtureId` of a [StoryFixture](StoryFixture.md) and the `key`
of one of its [StoryMarket](StoryMarket.md)s or [StoryPrice](StoryPrice.md)s.

## Example

```ts
const leg: StoryLeg = { fixtureId: '202612192C381E1A', key: 'full:result:home' };
```

## Properties

### fixtureId

```ts
fixtureId: string;
```

***

### key

```ts
key: string;
```
