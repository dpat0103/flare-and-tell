# Allergen catalog

`src/checker/catalog.json` holds the ingredients the app checks for. Each entry has a name,
the other names it goes by, a family, whether it is an allergen or an irritant, a one-line
reason, a public source and a review date.

**No clinician has reviewed it.** Nothing in the app or its documents may say otherwise.

## What needs the owner's review

- `aliases` are meant to be names printed on the cited page. Confirm them when reviewing.
- Entry names use label (INCI) spellings, which can differ from the cited page: the page says
  "Lilial" where the entry is "Butylphenyl Methylpropional".
- `labelNames` are label (INCI) spellings that the cited page does not list, such as
  "Parfum" or "Chamomilla Recutita Flower Extract". They were written by hand and have not
  been checked against an ingredient name register.
- The reason lines are short summaries written for this app.

## Weaker sources

- Sodium lauryl sulfate cites a mouse study that calls it a known irritant.
- The surfactant entries cite journal articles, not patient guidance.
- Source pages were read on 2026-12-24.

## Known gaps

The catalog is a starting set, not a list of every contact allergen. It does not cover
natural rubber latex, metals, dyes, most of the fragrance substances added to EU labelling
in 2023, tocopherol or food allergens. A label with no match can still contain something
that affects a person.

## Changing it

Add or change an entry only with a source that names it. Update `reviewed` and the catalog
`version`. Never remove or rename an `id` once it has been released, because saved lists and
backups refer to it. `catalog.test.ts` rejects an entry with a missing field and a name claimed twice.
