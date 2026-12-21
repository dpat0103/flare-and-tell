# Flare & Tell

**Track what changed. Bring it to your next visit.**

[![CI](https://github.com/dpat0103/flare-and-tell/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dpat0103/flare-and-tell/actions/workflows/ci.yml)

[Try the live fictional demo](https://flare-and-tell.shy-shape-0b6c.workers.dev/#demo/visit-prep)

Flare & Tell is a browser-based eczema journal that helps people organize what they noticed and choose what to bring to a clinical visit.

- Read the sourced **Start Here** guides or look up a term in **Explore** and save a question for a clinician. Explore also includes CDC survey estimates for diagnosed eczema in the United States.
- Record product use, environment and routine changes, and skin observations in **My Timeline**. Review monthly entry counts and product history, including entries with approximate or unknown dates.
- Select a date window, entries, questions, and optional product summaries in **Visit Prep**. Review the summary before downloading a selectable-text PDF.
- Photograph or paste a product's ingredient panel in **Scan a Label** to get a numbered list you can check and edit. Photos are read on your device and never uploaded.
- Export a full JSON backup from **My Data**. Review and confirm any restore or clear-data action.

> **Where this is heading:** Flare & Tell is being refocused into an ingredient checker that compares a product label with eczema-relevant contact allergens and your own list, on your device. The journal described here is still the live app and will be retired, with a way to export your entries first. See the [product brief](docs/PRODUCT.md) and [the decision](docs/adr/0004-refocus-on-ingredient-checking.md).

In the fictional demo, try choosing which entries and product summaries appear in your sample PDF. Reset the demo to start again. Demo changes stay in memory, separate from the personal journal.

![Visit Prep showing the fictional demo’s timeline and selected visit summary](docs/images/mvp-visit-prep.png)

## How records and reports work

React renders the app. IndexedDB stores records within the current browser and origin. Timeline filtering and report selection use the original calendar precision. Visit Prep and jsPDF consume the same selected report, and its font is served with the app. Backup replacement runs in one transaction after full validation. [On-device storage decision](docs/adr/0001-keep-journal-on-device.md)

Clearing site data can remove your journal. Store downloaded backups privately. For PDF export, the bundled font supports common Latin, Greek, and Cyrillic text. If a character cannot be rendered, use the text in the preview or keep it in a JSON backup.

## Run locally

Use Node.js 24 and npm from the repository root.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite.

## Verify the application

```sh
npm run lint
npm run typecheck
npm run test:unit
npx playwright install --only-shell chromium webkit
npm run build
npm run test:e2e
```

On Linux, add `--with-deps` to the Playwright installation command if the browser system dependencies are missing. The browser tests serve the production build and exercise desktop Chromium and WebKit with an emulated iPhone viewport.

## Static hosting

`npm run build` creates the static site in `dist`. The live demo serves that output from Cloudflare Workers Static Assets, with security headers from `public/_headers`. Only builds of `main` are deployed to the public URL. Unmerged work is tested on a separate Cloudflare version URL. See [Deploy](docs/DELIVERY.md#deploy) for the steps and checks. [Cloudflare Static Assets documentation](https://developers.cloudflare.com/workers/static-assets/)

## Project documentation

- [Start the Codex build](START_HERE.md)
- [Product scope](docs/PRODUCT.md)
- [Explore sources](docs/EXPLORE.md)
- [CDC survey data and definitions](docs/NHIS.md)
- [Architecture and data rules](docs/ARCHITECTURE.md)
- [Milestones and verification](docs/DELIVERY.md)
- [GitHub workflow](CONTRIBUTING.md)

## How AI was used

Codex assisted with implementation, tests, the starter documentation, and the generated guide photograph. The owner directs the project and reviews changes. Implementation PRs record the actual contribution and verification for each change.
