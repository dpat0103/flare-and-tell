# Delivery plan

## Milestones

The whole plan is tracked in [#29](https://github.com/dpat0103/flare-and-tell/issues/29). The current milestone is [v0.2 ingredient checker](https://github.com/dpat0103/flare-and-tell/milestone/9). [ADR 0004](adr/0004-refocus-on-ingredient-checking.md) explains the move from the journal and [ADR 0007](adr/0007-keep-checked-products-on-the-device.md) the addition of saved products.

**Done:** reading a label ([#63](https://github.com/dpat0103/flare-and-tell/issues/63), [#64](https://github.com/dpat0103/flare-and-tell/issues/64)), removing the journal ([#77](https://github.com/dpat0103/flare-and-tell/issues/77)), the redesign ([#81](https://github.com/dpat0103/flare-and-tell/issues/81)), the catalog and matching ([#32](https://github.com/dpat0103/flare-and-tell/issues/32), [#74](https://github.com/dpat0103/flare-and-tell/issues/74)), results ([#33](https://github.com/dpat0103/flare-and-tell/issues/33)), My List with its backup ([#75](https://github.com/dpat0103/flare-and-tell/issues/75), [#76](https://github.com/dpat0103/flare-and-tell/issues/76)), list details and personal results ([#90](https://github.com/dpat0103/flare-and-tell/issues/90), [#91](https://github.com/dpat0103/flare-and-tell/issues/91), [#92](https://github.com/dpat0103/flare-and-tell/issues/92)), and all of v0.3 My Products ([#94](https://github.com/dpat0103/flare-and-tell/issues/94), [#95](https://github.com/dpat0103/flare-and-tell/issues/95), [#96](https://github.com/dpat0103/flare-and-tell/issues/96), [#97](https://github.com/dpat0103/flare-and-tell/issues/97), [#98](https://github.com/dpat0103/flare-and-tell/issues/98), [#99](https://github.com/dpat0103/flare-and-tell/issues/99)).

| Step | Issues | Done when |
| --- | --- | --- |
| **v0.2 ingredient checker** | | |
| **Phone check** | [#30](https://github.com/dpat0103/flare-and-tell/issues/30) | Speed and accuracy are recorded on a real iPhone and Android phone with real packaging, and the owner has decided whether photo reading continues. |
| **Clinician review** | [#93](https://github.com/dpat0103/flare-and-tell/issues/93) | The catalog and result wording have been reviewed. Needed before the site is shared publicly. |
| **Polish** | [#25](https://github.com/dpat0103/flare-and-tell/issues/25), [#27](https://github.com/dpat0103/flare-and-tell/issues/27), [#67](https://github.com/dpat0103/flare-and-tell/issues/67) | About five people have tried it and the results are recorded, it opens from the home screen, and other misread names get suggestions. |
| **v0.4 Use history and reactions** | | |
| **History and reactions** | [#128](https://github.com/dpat0103/flare-and-tell/issues/128) | The steps in the [plan](plans/use-history-and-reactions.md) are done. |
| **v0.5 Add products quickly** | | |
| **Identification test** | [#100](https://github.com/dpat0103/flare-and-tell/issues/100) | Twenty real products have been tried and the owner has chosen the main way to add products. |
| **Faster adding** | [#101](https://github.com/dpat0103/flare-and-tell/issues/101), [#102](https://github.com/dpat0103/flare-and-tell/issues/102), [#103](https://github.com/dpat0103/flare-and-tell/issues/103), [#104](https://github.com/dpat0103/flare-and-tell/issues/104) | Details come from a photo, several products can be added at once and a changed label can be compared. Barcode lookup needs its own ADR. |
| **v0.6 Tests and appointments** | | |
| **Tests and summary** | [#105](https://github.com/dpat0103/flare-and-tell/issues/105), [#106](https://github.com/dpat0103/flare-and-tell/issues/106), [#107](https://github.com/dpat0103/flare-and-tell/issues/107) | A new product test can be tracked, products compared and a one-page summary printed. |
| **Later ideas** | [#108](https://github.com/dpat0103/flare-and-tell/issues/108) | Each idea has its own issue or a reason for not doing it. |

**Build order:** v0.4, user testing, then v0.5 and v0.6. The phone and home-screen checks can start now, and correcting misread names waits for the choice of name list. The outreach for the clinician review runs alongside. The v0.2 milestone stays open until user testing ([#25](https://github.com/dpat0103/flare-and-tell/issues/25)) is done.

## Local and CI commands

| Command | What it should do |
| --- | --- |
| `npm ci` | Install the committed dependency tree |
| `npm run dev` | Run the app locally |
| `npm run lint` | Run the configured linter |
| `npm run typecheck` | Check TypeScript without emitting build artifacts |
| `npm run test:unit` | Run non-interactive unit and component tests |
| `npm run build` | Build production static assets |
| `npm run test:e2e` | Run Playwright against a locally served production build |

Run lint, type checks, unit tests, a production build, and relevant browser scenarios before pushing a core flow. Install Playwright browsers as documented for the project. CI runs on pull requests and pushes to `main`, with stable job names `quality` and `browser`. Both are required for core PRs. Give CI read-only repository permissions by default. Pin third-party actions to full commit SHAs after checking the upstream source and release. Keep PR code away from deployment credentials and avoid privileged PR workflows. Upload failure artifacts only from fictional test data. Set a bounded artifact retention period. Verify actions and package versions when implementing. If a required check is unavailable, report that status and evidence, never replace it with a no-op.

## Deploy

The public URL always serves a tested build of `main`. Never deploy a feature branch or draft pull request there, even briefly. People may already be using the app, and a prototype build can change what they see or what is stored.

### Production

Wrangler is not a project dependency, so each command names its major version (`wrangler@4`, current at the time of writing) to avoid picking up a new major release with different flags unnoticed.

1. Check out the latest `main` and confirm its CI run passed.
2. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build` and `npm run test:e2e`.
3. Run `npx wrangler@4 deploy`. It uploads `dist/`, including `_headers`, as a new version and sends all traffic to it.
4. Check the live site:
   - `curl -sI https://flare-and-tell.shy-shape-0b6c.workers.dev/` lists the headers from `public/_headers`.
   - In a private window, paste a fictional ingredient list, then read a photo of a fictional label. Save a fictional product, add one of its ingredients to My list, and reload.
5. Record the deployed commit and the Cloudflare version ID in the release pull request or the pull request that asked for the deploy.

To roll back, redeploy the last known-good build of `main` (`npx wrangler@4 rollback` returns to the previous version). The browser may hold a personal list, so first check whether the older build can read its schema, as described in [CONTRIBUTING](../CONTRIBUTING.md#releases-and-rollback).

### Testing unmerged work on a phone

Build the branch, then upload it as a version without deploying it:

```sh
npm run build
npx wrangler@4 versions upload --preview-alias pr-<number>
```

Wrangler prints a version URL, and the alias gives a stable address, `pr-<number>-flare-and-tell.<subdomain>.workers.dev`. Production traffic is unaffected. Version URLs exist only on `workers.dev` while it is enabled for the Worker (the default). Each version URL is a different origin, so its browser storage is separate from production. Use fictional data there. Confirm that version URLs work for this assets-only Worker the first time you use one, and record the result here.

[Cloudflare version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) · [Wrangler commands](https://developers.cloudflare.com/workers/wrangler/commands/)

## Tests that earn their place

| Level | Cover |
| --- | --- |
| Unit | Splitting label text into names, layout order, reading photos, catalog entries, matching, the personal list, saved products, and the backup. |
| Component | Keyboard-friendly controls, error feedback, and incomplete or uncertain reads. |
| Browser | Paste and photo flows on desktop Chromium and emulated iPhone WebKit, offline use, security headers, and no request outside the app's own files. |
| Release | Manual checks in iPhone Safari and Android Chrome when devices are available. Say which checks ran only in emulation. |

[GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use) · [Playwright practices](https://playwright.dev/docs/best-practices)
