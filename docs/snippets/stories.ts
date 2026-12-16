// Code that docs/stories.md quotes: type-checked, never run.

import {
  PlaceStoryError,
  type PublicClient,
  type SecureClient,
  type StoryLeg,
} from '@xomarket/client';

export async function browseFixtures(client: PublicClient) {
  // #region fixtures
  const limits = await client.fetchStoryLimits();
  console.log(`Stake ${limits.minStake} to ${limits.maxStake} USD`);

  const { items: fixtures } = await client.listStoryFixtures().firstPage();
  for (const fixture of fixtures) {
    console.log(
      `${fixture.fixtureId}: ${fixture.home.name} v ${fixture.away.name}`,
    );
  }
  // #endregion fixtures
}

export async function pickLegs(
  client: PublicClient,
  fixtureId: string,
  otherFixtureId: string,
) {
  // #region picks
  const { markets } = await client.fetchStoryFixtureMarkets({ fixtureId });
  const open = markets.filter((market) => market.available);
  for (const market of open) {
    console.log(`${market.key}: ${market.label} at ${market.odds}`);
  }

  const legs: StoryLeg[] = [
    { fixtureId, key: 'full:result:home' },
    { fixtureId: otherFixtureId, key: 'full:result:home' },
  ];
  // #endregion picks
  return legs;
}

export async function previewStory(client: PublicClient, legs: StoryLeg[]) {
  // #region preview
  const preview = await client.fetchStoryQuotePreview({ legs, stake: '5' });
  console.log(`Odds ${preview.odds}, pays ${preview.payout}`, preview.warnings);
  // #endregion preview
}

export async function placeStory(client: SecureClient, legs: StoryLeg[]) {
  // #region place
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
  // #endregion place
}

export async function myStories(client: SecureClient) {
  // #region my-stories
  const { items } = await client.listMyStories({ status: 'open' }).firstPage();
  for (const story of items) {
    console.log(
      `${story.status}: ${story.legs.length} legs, pays ${story.payout}`,
    );
  }

  const boosts = await client.fetchStoryBoosts();
  console.log(`${boosts.left} boosted stories left today`);
  // #endregion my-stories
}

export async function shareStory(
  client: SecureClient,
  publicClient: PublicClient,
  quoteId: string,
) {
  // #region share
  const { shareId, url } = await client.shareStory({ quoteId });
  console.log(url ?? shareId);

  const shared = await publicClient.fetchSharedStory({ shareId });
  console.log(shared.status, shared.odds);
  // #endregion share
}

export async function packsAndWins(client: PublicClient) {
  // #region packs
  const { items: packs } = await client.listStoryPacks().firstPage();
  for (const pack of packs) {
    console.log(`${pack.name}: ${pack.seatsLeft} seats left at ${pack.odds}`);
  }

  const wins = await client.listStoryWins({ sort: 'payout' }).firstPage();
  console.log(wins.items.length);
  // #endregion packs
}
