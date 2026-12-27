# Architecture and data rules

## Stack

A single React and TypeScript application built with Vite, using npm and a committed lockfile. The same Node major is pinned locally and in CI. Tests use Vitest, Testing Library and Playwright.

Static build assets are served by Cloudflare Workers Static Assets. There is no server-side code and no backend credential. Verify current terms before any change that could incur charges. Everything the app loads, including the label reader, comes from its own origin.

## Reading and checking a label

[ADR 0003](adr/0003-read-labels-with-paddleocr-on-onnx-runtime.md) covers how photos are read and [ADR 0004](adr/0004-refocus-on-ingredient-checking.md) the checker. The catalog is `src/checker/catalog.json` ([CATALOG](CATALOG.md)).

- Reading a label, splitting it into names and matching those names are separate steps. The catalog and the matcher are plain TypeScript modules with no React.
- The catalog is a versioned file served with the app. Matching compares whole normalized names and listed aliases. Sourced links between entries, and wider family rules, give related ingredients instead of matches. The one exception is another extract of a plant on the person's list, which is a match. Each family rule lists its known false positives as tests.
- Every name is compared with the catalog and the person's own terms for near matches, regardless of the reader's confidence. A near match is shown as possible until the person settles it. Ruling one out is recorded against that allergen only, so an allergen added later is still raised.
- `src/scanner/label.ts` holds an ingredient list and what is in doubt about it: whether the person confirmed it, names still to check and a part of the label that was not read. "No match found" is allowed only when `isFullyChecked` is true. Any change to the names clears the confirmation.
- When a label lists active ingredients separately, the person adds them before the list can be confirmed. Only ingredient names are taken; the rest of a Drug Facts panel is not read.
- The personal list lives in its own IndexedDB database with its own schema version and backup format. It does not reuse the name of the removed journal's database, `flare-and-tell`.
- Each list entry can have details: its origin, test type, date and notes. They sit beside the entries in an optional field, so the database version did not change. A build from before details existed can still open the list, but it drops the details the next time it saves. List backups are version 2, and version 1 is still read.
- Photos, label text and the personal list never leave the browser, except for a list backup the person chooses to download.

## Planned: saved products

[ADR 0007](adr/0007-keep-checked-products-on-the-device.md) covers My Products. None of this is built yet, and the names of fields and stores are settled in the pull requests that add them.

- **Product** ([#94](https://github.com/dpat0103/flare-and-tell/issues/94)): brand, name, type, label claims, size, status (using, testing, on hand or stopped), and the dates it was added and checked. A barcode is added only if lookup is approved. Photos are not saved.
- **Ingredient record:** the original text, corrected text, parsed names, where the text came from (the person's label photo, pasted text, or a named database if lookup is approved), and whether the person confirmed it and whether it is complete.
- **Check result:** calculated by the matcher from the current list, catalog and ingredient record, and never saved. A change to any of them means a new check.
- An unconfirmed or incomplete ingredient record can never give "no match found", wherever its text came from.
- Saved products stay in the browser, except in a backup the person chooses to download.

## Privacy

- Use fictional fixtures in development and demonstrations.
- The browser tests block every request that is not a bundled asset.
