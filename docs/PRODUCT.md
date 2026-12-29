# Product brief

Flare & Tell helps people with eczema check the products they own, or are thinking of buying, against their own list of ingredients to avoid. It is free, private, needs no account and is useful without medical knowledge. [ADR 0004](adr/0004-refocus-on-ingredient-checking.md) explains the change from the earlier journal, which has been removed ([ADR 0005](adr/0005-remove-the-journal-without-an-export.md)). [ADR 0007](adr/0007-keep-checked-products-on-the-device.md) covers saved products.

<<<<<<< HEAD
**What exists today:** reading a label from a photo or pasted text, matching it against the catalog and your own list, and showing the results. A checked product can be saved, and is checked again whenever the list changes: adding an allergen shows at once which products contain it. A product can keep when it was started and stopped; a date that was not entered stays unknown. Earlier dates can be added, corrected and removed, with how often it was used. The dates of reactions or flares can be recorded too, and nothing else about them ([ADR 0008](adr/0008-record-product-use-and-reactions.md)). Saved products can be edited, filtered, searched by ingredient and deleted. The list, products and reactions can be backed up to one file and restored. On an iPhone or iPad, the app warns that the browser may delete saved data and explains how to keep it. [DELIVERY](DELIVERY.md#milestones) lists the order.
=======
**What exists today:** reading a label from a photo or pasted text, matching it against the catalog and your own list, and showing the results. A checked product can be saved, and is checked again whenever the list changes: adding an allergen shows at once which products contain it. A product can keep when it was started and stopped; a date that was not entered stays unknown. Earlier dates can be added, corrected and removed, with how often it was used. The dates of reactions or flares can be recorded too, and nothing else about them ([ADR 0008](adr/0008-record-product-use-and-reactions.md)). Saved products can be edited, filtered, searched by ingredient and deleted. The list and products can be backed up to one file and restored. On an iPhone or iPad, the app warns that the browser may delete saved data and explains how to keep it. [DELIVERY](DELIVERY.md#milestones) lists the order.
>>>>>>> main

## Who it serves

- **People who have been patch tested** and leave with a list of allergens that have long names and many synonyms.
- **People with eczema who have not been tested** and want to know which common allergens and irritants a product contains.

## The core moment

Someone gets patch test results, adds one allergen and at once sees which products they own contain it.

## Checking one product

In a store aisle or at the bathroom counter, photograph the ingredient list or paste it. Correct anything that was misread. See which ingredients match, why each one is listed, and what could not be read.

## Scope for v0.2

| Feature | What it does |
| --- | --- |
| Read a label | Take or choose a photo, or paste a list. The text is read on the device and split into names that can be edited. |
| Allergen catalog | Sourced entries grouped by family. Each has its label names, whether it is an allergen or an irritant, a one-line reason, a source and a review date. |
| Matching | Compares whole names and listed aliases, not parts of words. Related ingredients are shown separately and never counted as matches, including names that only look like a family member, such as any other name ending in "paraben". Near matches are shown as possible matches to confirm. |
| Results | A short headline, then matches with your own list, then other common allergens in a quieter section, each with the label wording and the reason. "No match found" needs a list you have confirmed. |
| My List | Add catalog entries, whole families or your own terms, record where each came from, and mute entries you tolerate. Back up and restore the list. |
| About | What the app checks, what it cannot tell you, and where data is kept. |

## Planned after v0.2

| Version | What it adds |
| --- | --- |
| v0.3 My Products | Save checked products, recheck them all when the list changes, search them by ingredient and back them up. |
| v0.4 Use history and reactions | Record when products were started and stopped and when reactions happened, and show what was in use around one. [ADR 0008](adr/0008-record-product-use-and-reactions.md) and the [plan](plans/use-history-and-reactions.md) have the limits, including the wider audience. |
| v0.5 Add products quickly | Fill in details from a front photo, add several products at once and compare a new label with the saved one. Barcode lookup, if approved. |
| v0.6 Tests and appointments | Track a small-area test of a new product, list what problem products share and make a one-page appointment summary. |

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
- "No match found" means only that nothing in the names it read matched the catalog or your list. The result says so.
- A list the app can tell is incomplete, or one with names still to check, never leads with "No match found". Neither does a list the person has not confirmed.
- It never tells anyone to stop a prescription or medicated product. When saved products are rechecked, it suggests asking a doctor or pharmacist first.
- Related ingredients are never counted as matches, and the app does not predict whether a person will react to one.
- "Fragrance" can hide individual chemicals. The result says that the label does not name them.
- Allergens and irritants are different and are always labeled as such.
- Only a patch test shows which allergens apply to a person. The app points people to one.

## Out of scope

- Food labels, full Drug Facts panels, accounts, sync, community features and affiliate links.
- AI chat, and any AI that interprets results or supplies ingredients.
- Safety scores, flare predictions and a full symptom, food or trigger diary.
- Saving photos, until [#103](https://github.com/dpat0103/flare-and-tell/issues/103) decides otherwise.
- Barcode lookup, until it has its own ADR ([#102](https://github.com/dpat0103/flare-and-tell/issues/102)). It would send a product's barcode to another service.

## Content sources and review

Write short original summaries with a source link and a last-reviewed date. The owner reviews every entry and all result wording. No clinician review has taken place, and nothing in the app may say otherwise. A review is needed before the site is shared publicly ([#93](https://github.com/dpat0103/flare-and-tell/issues/93)).
