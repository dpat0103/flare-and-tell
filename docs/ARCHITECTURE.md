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
- The personal list lives in its own IndexedDB database with its own schema version. It does not reuse the name of the removed journal's database, `flare-and-tell`.
- Each list entry can have details: its origin, test type, date and notes. They sit beside the entries in an optional field, so the database version did not change. A build from before details existed can still open the list, but it drops the details the next time it saves.
- Photos, label text, saved products and the personal list never leave the browser, except in a backup file the person chooses to download.

## Backup

One JSON file, `flare-and-tell-backup` version 3, holds the list and every product and reaction that can be read (`src/backup/`). It has no photos, because none are saved. A product with 30 ingredients takes about 2.5 KB, so 100 products are about 250 KB. List backups from before products, versions 1 and 2 of `flare-and-tell-list`, are still read, and so are version 1, from before products had a history, and version 2, from before reactions. A file without reactions leaves the ones here alone.

- **Checked first.** The whole file is validated with the same code that reads stored data. One product or reaction that cannot be read rejects the file, because leaving it out quietly would lose it. The one exception is a product's history: one that cannot be read is carried as it is, so that a backup of this device can always be restored.
- **Add or replace.** Adding keeps what is here. A product or reaction in both is matched by its id and stays as it is here. An ingredient that one side lists and the other tolerates is checked for.
- **Three databases.** No transaction can cover them all, so the products are written first, then the reactions and last the list. When one fails, the ones before it are put back. Putting them back touches only what the restore changed.
- **Unreadable data.** When the list, the products or the reactions cannot be opened, the file has the rest. A product or reaction record that cannot be read is never removed by a restore.
- **Last download.** The date a backup download was last started is kept in `localStorage`, under `flare-and-tell-last-backup`, and shown on My products and Backup. The app cannot tell whether the file was kept. A file without the list, the products or the reactions, because one could not be opened, is not recorded.
- **Deletion by the browser.** WebKit deletes what a site saved after [seven days without the person interacting with it](https://webkit.org/tracking-prevention/), except for home screen apps. The app asks for persistent storage, but WebKit does not say that this lifts the rule. So My products and My list show a notice (`src/backup/StorageWarning.tsx`) when something is saved, `navigator.standalone` is `false` and there is a touch screen. The touch screen matters because Safari on a Mac has `standalone` too; it gets no notice.

## Saved products

[ADR 0007](adr/0007-keep-checked-products-on-the-device.md) covers My Products. Products live in their own IndexedDB database, `flare-and-tell-products`, one record each. An older build ignores that database, so a rollback leaves products untouched but not shown.

- **Product** (`src/products/product.ts`): brand, name, type, label claims, size, status, whether it is prescription or medicated, and the dates it was added and last checked. Photos are not saved.
- **History** (`src/products/use.ts`): the use going on now and the ones that ended, each with a start, an end and how often, all optional ([ADR 0008](adr/0008-record-product-use-and-reactions.md)). A change of status starts or ends a use, against the product as it is stored at that moment. An edit of one use is refused when the stored use is no longer the one the form showed. So are a date in the future, an end before the start, two uses with full dates that overlap, and a current start before an earlier use ended. It is an optional field that `validProduct` passes through unread, so a history that cannot be read never hides a product from the checks, is reported on the product and is not written over. A build from before it drops the history when it saves a product, including a tab left open across a deploy.
- **Ingredient record** (`SavedLabel` in `src/scanner/label.ts`): the original text, the names as corrected, where the text came from, whether the person confirmed the list and what is still missing or in doubt. The corrected text is the corrected names, so it is not stored twice.
- **Check result** (`src/products/check.ts`): calculated by the matcher from the current list, catalog and ingredient record, and never saved. After an addition to the list, `recheck` checks every product for the new entries alone, so the summary is about them. The ingredient search (`src/products/search.ts`) uses the same matcher, with what was typed as the only entry on the list.
- An unconfirmed or incomplete ingredient record can never give "no match found".
- Each record is checked in full when it is written and when it is read. One that cannot be read is counted and reported, and the others are still shown.
- `src/browserStorage.ts` opens the databases. A write counts as saved only once it is committed.

## Reactions

The dates of reactions or flares live in their own IndexedDB database, `flare-and-tell-reactions`, one record each with a start and an optional end (`src/reactions/`). Nothing else about a reaction is stored ([ADR 0008](adr/0008-record-product-use-and-reactions.md)). A record that cannot be read is counted, reported and never removed. An edit is refused when another tab has changed the reaction since the form was opened.

`src/reactions/around.ts` puts every readable product in exactly one group for a reaction: started or stopped in the 14 days before it or on the day itself, already in use, dates not recorded, or outside that time. Whatever the recorded dates leave open counts as not recorded. The groups are worked out each time and never saved. They are alphabetical, and products outside the time or that could not be read are counted, so that nothing is ranked or left out silently. The 14 days are a choice about what to show first, not a medical fact.

## Privacy

- Use fictional fixtures in development and demonstrations.
- The browser tests block every request that is not a bundled asset.
