# ADR 0006: Check every catalog allergen by default, with irritants off

**Status:** Accepted. The open question about a qualified review was answered in [#32](https://github.com/dpat0103/flare-and-tell/issues/32): it is needed before the site is shared publicly ([#93](https://github.com/dpat0103/flare-and-tell/issues/93)).
**Date:** 2026-12-24

## In plain language

A label is checked for every allergen in the catalog unless the person says they tolerate it.
Irritants are checked only when the person adds them to their list.

## Context

The checker has to decide what to look for before someone has built a list of their own
([#33](https://github.com/dpat0103/flare-and-tell/issues/33)). The catalog holds allergens,
some of them common base ingredients such as propylene glycol, and irritants such as sodium
lauryl sulfate.

## Options considered

1. **All allergens on, irritants off:** a first check is useful with no setup, but common base
   ingredients can produce matches the person does not care about.
2. **A narrower starting set:** fewer matches, but a label can show none while it holds an
   allergen in the catalog.
3. **Nothing on until added:** only the person's own list is checked, so the app says nothing
   useful to someone without one.

## Decision

Option 1. No family starts switched off.

## Reasoning

The owner chose to keep this default.

## Consequences

- A result names irritants and tolerated entries that are on a label but were not checked.
- Adding a catalog allergen turns it on for everyone who has not muted it.
- Whether a qualified reviewer must check the catalog before release is still open
  ([#32](https://github.com/dpat0103/flare-and-tell/issues/32)).
