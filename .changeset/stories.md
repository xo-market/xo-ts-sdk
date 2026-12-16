---
"@xomarket/client": minor
---

Read Stories. On both clients, with no credentials: `listStoryFixtures()` lists the sports fixtures open to picks, `fetchStoryLimits()` reads the stake, leg, odds and payout limits, `fetchStoryFixtureMarkets({ fixtureId })` the outcomes a story can pick on one fixture, `fetchStoryFixturePrices()` the main prices of every open fixture, `fetchStorySearchResults({ query })` the fixtures and players whose names match, `listStoryPacks()` the featured packs on sale, `listStoryWins()` the public wins feed a page at a time, `fetchSharedStory({ shareId })` a story shared by link, and `fetchStoryQuotePreview({ legs, stake })` an indicative price for legs. On the secure client, with its key: `listMyStories()` lists the account's stories with their market, position and claim, `fetchStoryBoosts()` the boosted stories left today, and `fetchStoryQuote({ quoteId })` a quote, or the story placed from it with the state of the placing.
