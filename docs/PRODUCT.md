# Product brief

Flare & Tell checks a product's ingredients against eczema-relevant contact allergens and your own list, on your phone. [ADR 0004](adr/0004-refocus-on-ingredient-checking.md) explains the change from the earlier journal, which has been removed ([ADR 0005](adr/0005-remove-the-journal-without-an-export.md)).

**What exists today:** reading a label from a photo or pasted text, matching it against the catalog and your own list, and showing the results. The list can be backed up and restored. [DELIVERY](DELIVERY.md#milestones) lists the order.

## Who it serves

- **People who have been patch tested** and leave with a list of allergens that have long names and many synonyms.
- **People with eczema who have not been tested** and want to know which common allergens and irritants a product contains.

## The core workflow

In a store aisle or at the bathroom counter, photograph the ingredient list or paste it. Correct anything that was misread. See which ingredients match, why each one is listed, and what could not be read.

## Scope for v0.2

| Feature | What it does |
| --- | --- |
| Read a label | Take or choose a photo, or paste a list. The text is read on the device and split into names that can be edited. |
| Allergen catalog | Reviewed entries grouped by family. Each has its label names, whether it is an allergen or an irritant, a one-line reason, a source and a review date. |
| Matching | Compares whole names and reviewed aliases, never parts of words. Near matches from a photo are shown as possible matches to confirm. |
| Results | A short headline, then matches with their family and reason, then the full list in label order. |
| My List | Add catalog entries, whole families or your own terms, and mute entries you tolerate. Back up and restore the list. |
| About | What the app checks, what it cannot tell you, and where data is kept. |

## Starting catalog families

- Declared fragrance
- Named fragrance allergens
- Balsams and resins
- Isothiazolinone preservatives
- Formaldehyde and formaldehyde releasers
- Other preservatives
- Lanolin
- Surfactants
- Compositae plants
- Topical medicine ingredients
- Vehicles and emollients
- Irritants

Entries come from public dermatology and patient sources, and each entry names its own. The sources are checked when an entry is written, in [#32](https://github.com/dpat0103/flare-and-tell/issues/32).

## What the app does not claim

- It gives no safety score and never calls a product safe or unsafe.
- It does not diagnose, name the cause of a flare or recommend treatment.
- "No matches" means only that nothing in the names it read matched the catalog or your list. The result says so.
- An incomplete list, or one with names still to check, never leads with "No matches".
- "Fragrance" can hide individual chemicals. The result says that the label does not name them.
- Allergens and irritants are different and are always labeled as such.
- Only a patch test shows which allergens apply to a person. The app points people to one.

## Out of scope

- Food labels, full Drug Facts panels, accounts, sync and any AI that interprets results.
- Barcode lookup in v0.2. It would send a product's barcode to another service, so it needs its own decision.

## Content sources and review

Write short original summaries with a source link and a last-reviewed date. The owner reviews every entry and all result wording. No clinician review has taken place, and nothing in the app may say otherwise.
