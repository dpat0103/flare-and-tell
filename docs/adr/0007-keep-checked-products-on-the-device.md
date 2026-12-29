# ADR 0007: Keep checked products on the device

**Status:** Accepted. [ADR 0008](0008-record-product-use-and-reactions.md) extends it: the dates of reactions may be recorded.
**Date:** 2026-12-26

## In plain language

Flare & Tell will let people save the products they check. When their list of ingredients to avoid changes, the app checks every saved product again and shows which ones contain it. Saved products stay on the device, like the personal list.

## Context

[ADR 0004](0004-refocus-on-ingredient-checking.md) made the app a checker for one label at a time and saved nothing about products. That answers "does this contain something I avoid?" but not "I have just been told I am allergic to this, so which of my products contain it?" Answering that needs saved ingredient lists.

ADR 0004 also retired the journal and Visit Prep. Saving products, testing a new one and preparing for an appointment come close to both, so the limits have to be written down.

## Options considered

1. **Keep checking one label at a time.** The simplest app, with the least health information stored. After a new test result, people have to find and check every product again.
2. **Save checked products on the device.** One new allergen can be applied to everything a person owns. The app has to look after more personal data, including its storage limits, backup and upgrades.
3. **Save products in an account.** Adds sync and recovery, but sends health information to a server and needs a backend.

## Decision

Option 2, with these limits:

- **On the device.** Saved products stay in the browser and leave it only in a backup the person downloads.
- **Results are calculated, not saved.** A check always uses the current list, catalog and ingredients, so an old result cannot look current.
- **Confirmed lists only.** "No match found" appears only when the person has confirmed that the ingredient list is complete and matches the package. Otherwise the app says that it could not fully check the product. This applies to a single label too, where a confident photo read or a pasted list can show "No matches" today ([#91](https://github.com/dpat0103/flare-and-tell/issues/91)).
- **Personal matches come first.** Other catalog allergens are still checked by default ([ADR 0006](0006-check-all-catalog-allergens-by-default.md)), in a separate and quieter section. Counts across saved products use the personal list only.
- **Medicated products can be checked** when the person has confirmed both the active and inactive ingredients. Full Drug Facts panels stay out of scope. The app never tells anyone to stop a prescription or medicated product.
- **Text only at first.** Photos are not saved. Whether to keep them until a product is reviewed is decided in [#103](https://github.com/dpat0103/flare-and-tell/issues/103).
- **No return of the journal.** Later work may add a test of one new product, a comparison of saved products and a one-page appointment summary. It may not add a general symptom, food or trigger diary. A comparison lists shared ingredients as questions for a dermatologist and never names a cause.

Looking up a product by barcode is not decided here. It would send data off the device, so it needs its own ADR ([#102](https://github.com/dpat0103/flare-and-tell/issues/102)).

## Reasoning

The core moment of the app is when someone gets patch test results, adds one allergen and immediately sees which products they own contain it. A missed ingredient is the most harmful failure, so results must be honest about what was not checked. Checking one label at a time cannot offer that moment. An account could, but it would send health information to a server, and the app is meant to be private and usable without one.

## Consequences

- The app stores more health information, so backup has to cover products before people are encouraged to add a full cabinet ([#98](https://github.com/dpat0103/flare-and-tell/issues/98)).
- Saved lists and products need versioned storage, upgrade tests and a plan for rolling back to an earlier build.
- The About page and the label screen must say what is saved once products can be.
- Confirming a list adds a step to every check that finds no match.
- One catalog mistake now affects every saved product, so the clinician review matters more. It must happen before the site is shared publicly ([#93](https://github.com/dpat0103/flare-and-tell/issues/93)).
