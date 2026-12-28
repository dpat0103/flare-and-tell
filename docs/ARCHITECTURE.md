# Architecture and data rules

## Stack

A single React and TypeScript application built with Vite, using npm and a committed lockfile. The same Node major is pinned locally and in CI. Tests use Vitest, Testing Library and Playwright.

Static build assets are served by Cloudflare Workers Static Assets. There is no server-side code and no backend credential. Verify current terms before any change that could incur charges. Everything the app loads, including the label reader, comes from its own origin.

## Reading and checking a label

[ADR 0003](adr/0003-read-labels-with-paddleocr-on-onnx-runtime.md) covers how photos are read and [ADR 0004](adr/0004-refocus-on-ingredient-checking.md) the checker. The catalog is `src/checker/catalog.json` ([CATALOG](CATALOG.md)).

- Reading a label, splitting it into names and matching those names are separate steps. The catalog and the matcher are plain TypeScript modules with no React.
- The catalog is a versioned file served with the app. Matching compares whole normalized names and listed aliases. Sourced links between entries, and wider family rules, give related ingredients instead of matches. The one exception is another extract of a plant on the person's list, which is a match. Each family rule lists its known false positives as tests.
- Every name is compared with the catalog and the person's own terms for near matches, regardless of the reader's confidence. A near match is shown as possible until the person settles it. Ruling one out is recorded against that allergen only, so an allergen added later is still raised.
- `src/scanner/label.ts` holds an ingredient list and what is in doubt about it: whether the person confirmed it, names still to check and a part of the label that was not read. "No match found" is allowed only when `isFullyChecked` is true. Any change to the names clears the confirmation. Label text outside the list is kept, and when it may mention something on the person's list, the label is not fully checked.
- When a label lists active ingredients separately, the person adds them before the list can be confirmed. Only ingredient names are taken; the rest of a Drug Facts panel is not read.
- The personal list lives in its own IndexedDB database with its own schema version and backup format. It does not reuse the name of the removed journal's database, `flare-and-tell`.
- Each list entry can have details: its origin, test type, date and notes. They sit beside the entries in an optional field, so the database version did not change. A build from before details existed can still open the list, but it drops the details the next time it saves. List backups are version 2, and version 1 is still read.
- Photos, label text, saved products and the personal list never leave the browser, except for a list backup the person chooses to download.

## Saved products

[ADR 0007](adr/0007-keep-checked-products-on-the-device.md) covers My Products. Products live in their own IndexedDB database, `flare-and-tell-products`, one record each. An older build ignores that database, so a rollback leaves products untouched but not shown.

- **Product** (`src/products/product.ts`): brand, name, type, label claims, size, status, whether it is prescription or medicated, and the dates it was added and last checked. Photos are not saved.
- **Ingredient record** (`SavedLabel` in `src/scanner/label.ts`): the original text, the names as corrected, where the text came from, whether the person confirmed the list and what is still missing or in doubt. The corrected text is the corrected names, so it is not stored twice.
- **Check result** (`src/products/check.ts`): calculated by the matcher from the current list, catalog and ingredient record, and never saved. After an addition to the list, `recheck` checks every product for the new entries alone, so the summary is about them. The ingredient search (`src/products/search.ts`) uses the same matcher, with what was typed as the only entry on the list.
- An unconfirmed or incomplete ingredient record can never give "no match found".
- Each record is checked in full when it is written and when it is read. One that cannot be read is counted and reported, and the others are still shown.
- `src/browserStorage.ts` opens the databases. A write counts as saved only once it is committed.

## Privacy

- Use fictional fixtures in development and demonstrations.
- The browser tests block every request that is not a bundled asset.
