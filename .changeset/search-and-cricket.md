---
"@xomarket/client": minor
---

Search XO and read cricket scorecards. `listSearchResults({ query })` finds the events and markets, the convictions and the user profiles that match a text, a page at a time, with up to `pageSize` results of each section on a page; `sections` narrows it. A market off the order book has `conditionId: null`, and a section that matched nothing can offer the closest live results instead, marked `suggested: true`. `fetchCricketMatchFacts({ eventId })` reads the latest facts of a cricket match: teams, toss, venue, lineups and the scorecard of each innings; an event XO has none for is a 404. Both are on the public and the secure client and send no credentials.
