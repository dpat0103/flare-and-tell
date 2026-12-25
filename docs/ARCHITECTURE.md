# Architecture and data rules

## Stack

A single React and TypeScript application built with Vite, using npm and a committed lockfile. The same Node major is pinned locally and in CI. Tests use Vitest, Testing Library and Playwright.

Static build assets are served by Cloudflare Workers Static Assets. There is no server-side code and no backend credential. Verify current terms before any change that could incur charges. Everything the app loads, including the label reader, comes from its own origin.

## Reading and checking a label

[ADR 0003](adr/0003-read-labels-with-paddleocr-on-onnx-runtime.md) covers how photos are read and [ADR 0004](adr/0004-refocus-on-ingredient-checking.md) the checker. The catalog is `src/checker/catalog.json` ([CATALOG](CATALOG.md)). The personal list is not built yet.

- Reading a label, splitting it into names and matching those names are separate steps. The catalog and the matcher are plain TypeScript modules with no React.
- The catalog is a versioned file served with the app. Matching compares whole normalized names and reviewed aliases. Any wider family rule lists its known false positives as tests.
- Every name read from a photo is compared with the catalog for near matches, regardless of the reader's confidence. A near match is shown as possible until the person confirms it.
- The result carries whether the list was complete, whether any names still need checking and whether active ingredients were left out. The page cannot lead with "No matches" in any of those cases.
- The personal list lives in its own IndexedDB database with its own schema version and backup format. It does not reuse the name of the removed journal's database, `flare-and-tell`.
- Photos, label text and the personal list never leave the browser, except for a list backup the person chooses to download.

## Privacy

- Use fictional fixtures in development and demonstrations.
- The browser tests block every request that is not a bundled asset.
