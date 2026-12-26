# Flare & Tell

**Read a product's ingredient label, on your own device.**

[![CI](https://github.com/dpat0103/flare-and-tell/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dpat0103/flare-and-tell/actions/workflows/ci.yml)

[Open the live app](https://flare-and-tell.shy-shape-0b6c.workers.dev/)

People with eczema are often told to avoid ingredients with long names and many synonyms, printed in small type. Flare & Tell is being built to compare a product's ingredient list with eczema-relevant contact allergens and your own list.

![The label screen with buttons to take or choose a photo and a box to paste the ingredient list](docs/images/scan-label.png)

**Today** it reads the list: take or choose a photo, or paste the text, and get a numbered list you can check, edit and copy. Photos are read on your device and never uploaded. It does **not** check the list against allergens yet. See the [product brief](docs/PRODUCT.md) and [delivery plan](docs/DELIVERY.md).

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
