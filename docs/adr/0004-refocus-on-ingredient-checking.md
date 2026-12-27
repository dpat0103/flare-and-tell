# ADR 0004: Refocus Flare & Tell on ingredient checking

**Status:** Accepted. The export rule and staged removal of the journal are superseded by [ADR 0005](0005-remove-the-journal-without-an-export.md). [ADR 0007](0007-keep-checked-products-on-the-device.md) extends the scope to saved products.
**Date:** 2026-12-21

## In plain language

Flare & Tell becomes one tool: it checks a product's ingredient list against contact allergens that matter for eczema, and against your own list. The journal, Visit Prep and most of the reading material are retired. Everything still happens on your own device.

## Context

The app was built as an eczema journal, and a label scanner was added later as a pilot. The owner found that a notes app already does the journal's job. Comparing a long ingredient list with a set of allergens and their many names is much harder to do by hand, and it comes up every time someone buys or uses a product.

The scanner can already turn a photo or pasted text into ingredient names on the device ([#65](https://github.com/dpat0103/flare-and-tell/pull/65), [#66](https://github.com/dpat0103/flare-and-tell/pull/66), [#68](https://github.com/dpat0103/flare-and-tell/pull/68) and [#69](https://github.com/dpat0103/flare-and-tell/pull/69), not yet merged). Nothing checks those names yet. The live site may hold journal entries that people want to keep.

## Options considered

1. **Keep the journal and add the checker.** Nothing is lost, but two unrelated tools share one app, and both need upkeep, testing and explanation.
2. **Refocus on the checker and retire the journal.** The app has one clear purpose and less code. Existing entries need a way out before anything is deleted.
3. **Start a new project for the checker.** The journal is untouched, but hosting, tests, privacy checks and the scanner have to be moved or copied, and two projects need upkeep.

## Decision

Option 2. The checker has three parts: reading an ingredient list, matching it against a reviewed catalog, and a personal list. [PRODUCT](../PRODUCT.md) holds the scope.

Four rules follow from it:

- **The app reports matches. It does not judge products.** It gives no safety score, never calls a product safe or unsafe, and does not say what caused a flare.
- **A doubtful read must not look like a clean result.** Every name read from a photo is compared with the catalog for near matches, whether or not the reader was confident. On the fictional test photos, a third of misread names were not marked as doubtful. Some names were missing from the reading altogether, which near matching cannot catch, so the app must also detect and say when a read looks incomplete. An incomplete list never leads with "No matches".
- **The personal list gets its own browser database.** The current build can open only version 1 of the journal's database. Raising that version would stop an earlier build from opening the journal after a rollback.
- **No journal entry is deleted without a way to export it first.** Deleting the stores is a separate, later release.

## Reasoning

People can already keep a journal in a notes app. They cannot easily check a label for allergens with long chemical names, and that is something the owner would use every day. One tool that does this well is worth more than several that overlap with apps people already have.

## Consequences

- The scanner, its privacy checks, the hosting and the test setup carry over. The PDF library and its font can go when the journal code is deleted.
- [ADR 0001](0001-keep-journal-on-device.md) still applies: personal data stays in the browser. It will be superseded when the journal is deleted.
- The catalog is health-related content that needs sources, review dates and upkeep. No clinician has reviewed it, and the app must not suggest otherwise.
- People may read "no matches" as "safe". The wording has to prevent that, and [#25](https://github.com/dpat0103/flare-and-tell/issues/25) tests it with volunteers.
- Until the checker ships, the live site remains a journal, so the docs have to say what is available now and what is planned.
