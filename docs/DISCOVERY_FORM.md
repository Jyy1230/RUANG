# Product equipment finder

The homepage finder retains one natural-language description, quick examples,
explicit external-AI consent, loading/error handling and editable description.
Requests use `text` and `discoveryMode: "products"`; this also separates cached
product results from former category results. No inferred room, budget or rental
values are fabricated into structured inputs.

The provider receives every active catalogue product with its ID, name, category,
description and research (dimensions, supplier, prices, rental offers, features and
uncertainties). Discovery instructions ask for up to three relevant, ranked IDs,
a short situation summary and at most two qualitative explanation sentences per
product. No-match responses remain empty. Other AI workflows are unchanged.

The generation schema bounds the response. Server validation rejects unsafe
clinical/fit claims and numerical product claims in explanations. Unknown IDs
are omitted, duplicates removed and results capped. Client presentation also
resolves only active catalogue IDs. Names, suppliers, full price/rental terms,
transparent thumbnails and Morandi backgrounds come directly from local data.
The AI cannot supply those card fields or navigation URLs.

Cards link directly to `/equipment/{id}`. Edit description preserves the input
and clears consent. The redundant Browse equipment action is removed; the global
Equipment navigation remains available.
No comparison AI entry point is restored.

Verification uses deterministic provider/browser fixtures, without paid requests:
- `node --conditions=react-server --import tsx --test tests/discovery-intent.test.ts tests/discovery-finder.test.ts tests/ai-reliability.test.ts`
- `node scripts/verify-discovery.mjs` against a running production build.
Fixtures cover rental-bed, bathroom, mobility and no-match responses, ID/data
integrity, consent/loading, all result links, manual fit checking, retained edits,
empty/error responses and A/A+/A++ layouts at mobile and desktop widths. They
verify the application contract, not live-model recommendation quality.
