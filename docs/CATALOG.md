# Allergen catalog

`src/checker/catalog.json` holds the ingredients the app checks for. Each entry has a name,
the other names it goes by, a family, whether it is an allergen or an irritant, a one-line
reason, a public source and a review date.

Links between entries are in `relations`, apart from the names an entry goes by. Each has its
own reason, source and review date. A link says that two ingredients are related, never that
a person will react to both.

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

## Related ingredients

- An ingredient linked to something on a person's list is shown as related, and is never
  counted as a match. If it is a cataloged allergen it moves there from the common allergens.
- The wider family rules (names ending in "paraben" or "isothiazolinone", and names that start
  with a daisy-family genus) also give a related ingredient. They judge by the shape of a name,
  so they cannot say that it is an ingredient on the list. A misread name is offered as a
  possible match first.
- Another extract of a plant that is on the person's list is still a match, because it may well
  be the same plant. Another species, such as wormwood for mugwort, is a related ingredient. An
  extract of a tolerated plant is listed as not checked for.
- Links were written only where the cited page states them. The page on balsam of Peru does
  not name benzyl cinnamate, so it is left out. The MI page speaks of the isothiazolinone
  group as a whole and names no other member.
- Neomycin and bacitracin are linked because people can react to both. The source says that
  they are chemically unrelated, and so does the app.
- Source pages for links were read on 2026-12-27.

## Known gaps

The catalog is a starting set, not a list of every contact allergen. It does not cover
natural rubber latex, metals, dyes, most of the fragrance substances added to EU labelling
in 2023, tocopherol or food allergens. A label with no match can still contain something
that affects a person.

## Changing it

Add or change an entry only with a source that names it. Update `reviewed` and the catalog
`version`. Never remove or rename an `id` once it has been released, because saved lists and
backups refer to it. `catalog.test.ts` rejects an entry with a missing field and a name claimed twice, and a link without a
source or review date.
