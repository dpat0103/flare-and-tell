# ADR 0005: Remove the journal without an export

**Status:** Accepted
**Date:** 2026-12-24

## In plain language

The journal, Visit Prep and the reading pages are removed in one step, with no export. Nothing already saved in a browser is deleted, but the app no longer shows it.

## Context

[ADR 0004](0004-refocus-on-ingredient-checking.md) planned to retire the journal last, and said no entry would be deleted without a way to export it first. The owner has since said that no saved entry needs to be kept. Carrying the journal until the checker ships would mean maintaining and testing code that nobody uses.

## Options considered

1. **Remove everything now.** One clear app and much less code. Entries saved in a browser can no longer be viewed or exported.
2. **Keep a temporary export page.** Safer for anyone with entries, but keeps the storage, backup and PDF code and their tests.

## Decision

Option 1. This replaces the export rule in ADR 0004, and the journal parts of [ADR 0001](0001-keep-journal-on-device.md). Personal data still stays in the browser.

## Reasoning

There is nothing to export, so an export path would protect no one.

## Consequences

- The journal's IndexedDB database (`flare-and-tell`) is neither opened nor deleted. It stays until the person clears the site's data, and About says so.
- A later personal list uses its own database name, so it cannot collide with the old one.
- Rolling back to an earlier build shows the old journal again, since its data is untouched.
