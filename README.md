# Flare & Tell

**Track what changed. Bring it to your next visit.**

Flare & Tell is a browser-based tool for people living with eczema. It includes a short guide for people who were recently diagnosed, a timeline of product use, and a visit summary preview.

Save one editable question in **Start Here**, record product changes in **My Timeline**, and open **Visit Prep** to see both. Reuse a saved product to record when you started, stopped, resumed, or were already using it. Filter the timeline by product to see its history. Approximate dates keep their month precision. Entries with unknown dates can be included in the preview by request.

Data is stored in IndexedDB in the browser. Clearing site data can remove your entries. All repository examples and test fixtures use fictional data.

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

## Project documentation

- [Start the Codex build](START_HERE.md)
- [Product scope](docs/PRODUCT.md)
- [Architecture and data rules](docs/ARCHITECTURE.md)
- [Milestones and verification](docs/DELIVERY.md)
- [GitHub workflow](CONTRIBUTING.md)

## How AI was used

Codex helped draft the starter documentation and GitHub workflow and implemented the first milestone, including its tests and a generated guide photograph. Implementation PRs record material assistance, verification results, and owner review.
