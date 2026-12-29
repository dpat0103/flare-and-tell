# ADR 0008: Record product use and reaction dates

**Status:** Proposed
**Date:** 2026-12-28

## In plain language

Flare & Tell will keep when each saved product was started and stopped, and the dates of reactions or flares. For any reaction it shows what was in use around that time. It does not say what caused it.

## Context

My products keeps ingredient lists and a status, but no history. Someone who reacts cannot see what they had recently started or how long they had used something. [ADR 0007](0007-keep-checked-products-on-the-device.md) ruled out a symptom, food or trigger diary after the journal was removed, so keeping reaction dates needs its own decision.

A contact allergy can begin after years of using a product without trouble ([DermNet](https://dermnetnz.org/topics/allergic-contact-dermatitis)). Anything that pointed only at new products would mislead.

## Options considered

1. **Usage dates only.** The least new health information. It cannot answer "what changed before this?".
2. **Usage dates and reaction dates.** Answers that question with very little logging. It stores more health information and can be read as naming a cause.
3. **A diary of symptoms, food and triggers.** More to compare, much more to log, and it brings back the journal.

## Decision

Option 2, with these limits:

- **Dates only for reactions:** a start date and an optional end date. No symptoms, severity, photos, notes or food. This replaces only the part of ADR 0007 that would rule out reaction dates.
- **Nothing is assumed.** A date that was not entered stays unknown. The day a product was saved is not the day it was started.
- **No cause, ranking or advice to stop.** Products around a reaction are listed alphabetically in groups, none is left out without saying so, and the page says that a long-used product can still be involved.
- **On the device**, and in the backup the person downloads.

The owner also decided, on 2026-12-28:

- Usage dates and reaction dates are both built, without waiting for user testing first.
- The section keeps the name My products.
- The app is described as for anyone checking the products in their routine, not only for people with eczema. The catalog stays one of contact allergens.
- This comes before adding products by photo or barcode.

## Reasoning

People who try many products often cannot say what they started or when. Two dates per product and one per reaction are little to enter and can be taken to an appointment.

## Consequences

- More health information is stored, so warning about lost data and backup come first.
- A build from before this can open the products but drops their history when it saves one. It does not show reactions, its backups hold neither, and it refuses a newer backup file.
- Restoring an older file with Replace removes history. Restoring with Add does not merge history into a product that is already here.
- Reaction wording is health content and belongs in the clinician review ([#93](https://github.com/dpat0103/flare-and-tell/issues/93)).
- A wider audience raises the chance that someone expects food or drug allergy checks. The app has to say that it does not do them.
