# Flare & Tell

**Check the products you own against your own list of ingredients to avoid, on your own device.**

[![CI](https://github.com/dpat0103/flare-and-tell/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dpat0103/flare-and-tell/actions/workflows/ci.yml)

[Open the live app](https://flare-and-tell.shy-shape-0b6c.workers.dev/)

Flare & Tell is for anyone who checks the products in their routine, with eczema, a contact allergy or neither. Ingredients to avoid often have long names and many synonyms, printed in small type. The app compares a product's ingredient list with your own list and with common contact allergens, and remembers the products you checked. When a patch test adds an allergen, you see at once which of your products contain it.

| Check a label | Add an allergen |
| --- | --- |
| ![The label screen with buttons to take or choose a photo and a box to paste the ingredient list](docs/images/scan-label.png) | ![My list after adding Lanolin: two of four fictional products contain it, with the wording on each label](docs/images/recheck.png) |

Take or choose a photo of the list, or paste it. See which ingredients match, why, and where that comes from. Keep your own list, and its matches come first. Save the products you use, search them by ingredient, and back everything up to one file.

Photos, ingredient lists and everything you save stay on your device. There are no accounts and no tracking.

It checks the ingredient lists of personal care products. It does not check for food or drug allergies.

The [catalog](docs/CATALOG.md) is a starting set that no clinician has reviewed, so no match does not mean a product is safe for you.

Flare & Tell does not give medical advice and does not say whether a product is safe for you.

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

`npm run build` creates the static site in `dist`. The live app serves that output from Cloudflare Workers Static Assets, with security headers from `public/_headers`. Only builds of `main` are deployed to the public URL. Unmerged work is tested on a separate Cloudflare version URL. See [Deploy](docs/DELIVERY.md#deploy) for the steps and checks. [Cloudflare Static Assets documentation](https://developers.cloudflare.com/workers/static-assets/)

## Project documentation

- [Product scope](docs/PRODUCT.md)
- [Allergen catalog and its sources](docs/CATALOG.md)
- [Architecture and data rules](docs/ARCHITECTURE.md)
- [Milestones and verification](docs/DELIVERY.md)
- [GitHub workflow](CONTRIBUTING.md)

## How AI was used

Codex assisted with implementation, tests and the starter documentation. The owner directs the project and reviews changes. Implementation PRs record the actual contribution and verification for each change.
