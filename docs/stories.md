# Stories

A story is one bet on several picks, called legs, across matches. XO prices the legs as one set
of decimal odds, and the story pays the stake times the odds if every leg wins. Browsing needs no
key. Placing and sharing a story need a secure client signed in with your wallet, and an API key
with the `account:write` scope, which a key the SDK signs in for has. See
[Wallets and authentication](authentication.md).

## Browse fixtures

A fixture is a match that is open to picks. `fetchStoryLimits` says what a story must keep to:
its stake, its number of legs and its odds.

<!-- snippet: docs/snippets/stories.ts#fixtures -->
```ts
const limits = await client.fetchStoryLimits();
console.log(`Stake ${limits.minStake} to ${limits.maxStake} USD`);

const { items: fixtures } = await client.listStoryFixtures().firstPage();
for (const fixture of fixtures) {
  console.log(
    `${fixture.fixtureId}: ${fixture.home.name} v ${fixture.away.name}`,
  );
}
```

`fetchStoryFixturePrices` reads the main prices of every open fixture at once, and
`fetchStorySearchResults({ query })` finds fixtures and players by name.

## Pick legs

A leg is a fixture and the key of one of its outcomes. `fetchStoryFixtureMarkets` lists them with
their odds. Only an outcome with `available: true` can be picked.

<!-- snippet: docs/snippets/stories.ts#picks -->
```ts
const { markets } = await client.fetchStoryFixtureMarkets({ fixtureId });
const open = markets.filter((market) => market.available);
for (const market of open) {
  console.log(`${market.key}: ${market.label} at ${market.odds}`);
}

const legs: StoryLeg[] = [
  { fixtureId, key: 'full:result:home' },
  { fixtureId: otherFixtureId, key: 'full:result:home' },
];
```

Two legs of one match are allowed only in the sports `fetchStoryLimits` lists as
`sameMatchSports`, and only for outcomes that can win together.

## Preview a price

`fetchStoryQuotePreview` prices the legs without a quote. The price is indicative: a quote fixes
it.

<!-- snippet: docs/snippets/stories.ts#preview -->
```ts
const preview = await client.fetchStoryQuotePreview({ legs, stake: '5' });
console.log(`Odds ${preview.odds}, pays ${preview.payout}`, preview.warnings);
```

## Place a story

`placeStory` asks for a quote, signs the buy order the quote describes, and accepts the quote
with it, in one call. Give it a stake in USD and the legs, or the `packId` of a featured pack.

<!-- snippet: docs/snippets/stories.ts#place -->
```ts
try {
  const result = await client.placeStory({ stake: 5, legs });

  if (result.placed) {
    console.log(`Placed at odds ${result.story.odds}`);
  } else {
    // The price moved. Nothing was placed: decide whether to try again.
    console.log(`New price ${result.price}, until ${result.expiresAt}`);
  }
} catch (error) {
  if (!PlaceStoryError.isError(error)) {
    throw error;
  }
  if (error.mayHaveLanded) {
    // Read the quote before you place anything again.
    if (error.quoteId) {
      const quote = await client.fetchStoryQuote({
        quoteId: error.quoteId,
      });
      console.log(quote.state, quote.story?.status);
    }
  } else {
    console.log(`${error.code}: ${error.message}`);
  }
}
```

Two outcomes are not errors:

- **The price moved.** The result is `{ placed: false, reason: 'requote' }` with the new `price`
  and its `quoteId`. For a featured pack whose boost changed, the `quoteId` can be a new quote's.
  Nothing was placed. Call `placeStory` again if you still want the story at that price.
- **The story was placed.** The result is `{ placed: true, story }`.

The accept is sent once and never retried. If it times out or its connection drops, the SDK reads
the quote for up to 60 seconds. A `CANCELLED` story was not placed: the error is `story_not_placed`
with `mayHaveLanded: false`. A `FAILED` story is read again, because XO can still find a fill after
a failure (`FILL_AFTER_FAILURE`, returned as placed). If the 60 seconds cannot tell whether the
story was placed, or it is still `FAILED`, the error is `story_pending` with `mayHaveLanded: true`
and the `quoteId`. Read `fetchStoryQuote({ quoteId })`
before you place anything again, or you may place the story twice. See [Errors](errors.md#stories)
for every code.

## Read your stories

<!-- snippet: docs/snippets/stories.ts#my-stories -->
```ts
const { items } = await client.listMyStories({ status: 'open' }).firstPage();
for (const story of items) {
  console.log(
    `${story.status}: ${story.legs.length} legs, pays ${story.payout}`,
  );
}

const boosts = await client.fetchStoryBoosts();
console.log(`${boosts.left} boosted stories left today`);
```

`status` is `open` (being placed, live or waiting for a refund), `settled`, or `all`.

## Share a story

`shareStory` makes the share id of a placed story, and returns the same one on later calls. Anyone
can read the story with `fetchSharedStory`, with no key. On mainnet `url` is `null` for now: the
shared story page is not live there yet, and the `shareId` identifies the shared story.

<!-- snippet: docs/snippets/stories.ts#share -->
```ts
const { shareId, url } = await client.shareStory({ quoteId });
console.log(url ?? shareId);

const shared = await publicClient.fetchSharedStory({ shareId });
console.log(shared.status, shared.odds);
```

## Packs and wins

A pack is a ready-made story with a boosted price and a limited number of seats. Pass its
`packId` to `placeStory` instead of `legs`. `listStoryWins` lists the stories that won.

<!-- snippet: docs/snippets/stories.ts#packs -->
```ts
const { items: packs } = await client.listStoryPacks().firstPage();
for (const pack of packs) {
  console.log(`${pack.name}: ${pack.seatsLeft} seats left at ${pack.odds}`);
}

const wins = await client.listStoryWins({ sort: 'payout' }).firstPage();
console.log(wins.items.length);
```

## Next steps

- [Errors](errors.md#stories)
- [Read market data](markets.md)
