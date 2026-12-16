---
"@xomarket/client": patch
---

Stories fixes.

- A stake can be passed as XO writes money, such as the `minStake` of `fetchStoryLimits()` (`'1.000000'`): `placeStory` and `fetchStoryQuotePreview` accept zeros past the cents and send the stake to the cent (`'1.00'`). A stake with a fraction of a cent (`'1.005'`) is still refused with `invalid_input`.
- `placeStory` on a featured pack whose boost changed returns the requote (`{ placed: false, reason: 'requote' }`) instead of throwing `REQUOTE`. Its `quoteId` is then the new quote's, which can differ from the one placed.
- `placeStory` returns the story when it is in `FILL_AFTER_FAILURE`: it holds a filled position while XO reconciles it, so it was placed. Before, it waited out the 60 s and threw `story_pending`.
- After an accept whose outcome is not known, the quote is read for at most 60 s: a slow read, with its retries, is cut at that limit, so `story_pending` no longer comes up to a read's timeout late.
