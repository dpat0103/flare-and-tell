# Architecture and data rules

## Initial stack

Use a single React and TypeScript application with Vite, npm, and a committed lockfile. Use an active Node LTS version supported by the chosen tools and pin the same major in the local version file and CI. Use IndexedDB through a small application-owned storage boundary and a maintained wrapper if useful. Keep timeline and report logic in testable TypeScript modules outside React components. Use Vitest, Testing Library, and Playwright.

Deploy static build assets to Cloudflare Workers Static Assets when authorized. Use the included address and confirm the build invokes no server-side handler. Verify current terms before any change that could incur charges. The first version requires no backend credentials. Bundle assets and fonts used by records or reports so those workflows do not invoke third-party services.

## The ingredient checker (planned)

These rules apply as the checker is built ([ADR 0004](adr/0004-refocus-on-ingredient-checking.md)). The sections after this one describe the journal that is still live.

- Reading a label, splitting it into names and matching those names are separate steps. The catalog and the matcher are plain TypeScript modules with no React.
- The catalog is a versioned file served with the app. Matching compares whole normalized names and reviewed aliases. Any wider family rule lists its known false positives as tests.
- Every name read from a photo is compared with the catalog for near matches, regardless of the reader's confidence. A near match is shown as possible until the person confirms it.
- The result carries whether the list was complete, whether any names still need checking and whether active ingredients were left out. The page cannot lead with "No matches" in any of those cases.
- The personal list lives in its own IndexedDB database with its own schema version and backup format. The journal database stays at version 1, so an earlier build can still open it.
- Photos, label text and the personal list never leave the browser, except for a list backup the person chooses to download.

## Data model

- Keep stable IDs and explicit relationships for a product, a timeline event, and a saved question. An event has a category, an observed date or precision, a title, and optional notes. Use category-specific fields where they improve the workflow.
- Separate observed time from saved or edited timestamps. Store a day as a local calendar date and a month as a month. Support an explicit unknown date. Display the precision entered and use a stable tie-breaker for ordering, without substituting a made-up day for a month.
- Define report filtering and sorting in the same pure module used by preview and export. A month-precision event can match a date window when its possible calendar range overlaps that window. Show it as approximate. Unknown dates require explicit inclusion and appear separately.
- Keep historical product events when a product is stopped or used again. When recorded start and stop information is incomplete or ambiguous, show the status as uncertain or display the underlying history.
- Use versioned IndexedDB migrations. Backups have an explicit format version. Validate the full import, including field lengths and record references, before writes. Reject corrupt or unsupported versions with a readable message. Require an explicit replace confirmation and commit the restore in one transaction so a failed restore leaves existing data intact. Provide an upgrade test from the earliest shipped schema when it changes.

## Export and privacy

- Use a single report model for preview and PDF. Generate the downloadable PDF in the browser with a maintained library once direct export is implemented. Produce selectable text and cover wrapping, pagination, supported characters, and mobile download behavior.
- Include the date window, selected events, and selected questions in the report. Build only the export the user previewed. Keep JSON backup distinct since it contains the full personal record.
- Tell users where their data lives and that clearing browser storage may remove it. Provide manual backup and restore rather than implying automatic sync. Disclose when a downloaded copy has left app storage.
- Use fictional fixtures across development and demonstrations. Give demo mode its own in-memory or isolated storage and explicit reset. Keep its actions from altering personal entries.
- Keep public education pages readable and the core recording and export flow accessible using labels, visible focus, software keyboard and viewport testing, and meaningful error messages.

[React on Cloudflare Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/) · [Static assets pricing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [MDN on browser storage](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
