# Delivery plan

## Milestones

The current milestone is [v0.2 ingredient checker](https://github.com/dpat0103/flare-and-tell/milestone/9), tracked in [#29](https://github.com/dpat0103/flare-and-tell/issues/29). The journal and its earlier milestones are closed. [ADR 0004](adr/0004-refocus-on-ingredient-checking.md) explains the change of direction.

| Step | Issues | Done when |
| --- | --- | --- |
| **Read a label** (done) | #63, #64 | A photo or pasted list becomes editable ingredient names on `main`. |
| **First phone check** | #30 | Speed and accuracy are recorded on a real iPhone and Android phone with real packaging, and the owner has decided whether photo reading goes ahead. |
| **Remove the journal** | #77 | The label screen is the home page and the journal is gone. |
| **Redesign** | #81 | The app has one phone-first design. |
| **Catalog and matching** | #32, #74 | Fictional labels give the expected matches, including lookalikes, misread names and "may contain". |
| **Results** | #33 | A pasted or photographed label shows its matches and why. This is the first version that checks ingredients. |
| **My List** | #75, #76 | A personal list survives a reload, shapes the results and can be backed up and restored. |
| **Polish** | #25, #27, #67 | Volunteers can use it unassisted, it opens from the home screen, and other misread names get suggestions. |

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
   - In a private window, paste a fictional ingredient list, then read a photo of a fictional label.
5. Record the deployed commit and the Cloudflare version ID in the release pull request or the pull request that asked for the deploy.

To roll back, redeploy the last known-good build of `main` (`npx wrangler@4 rollback` returns to the previous version). If a personal list exists by then, first check whether the older build can read its schema, as described in [CONTRIBUTING](../CONTRIBUTING.md#releases-and-rollback).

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
| Unit | Splitting label text into names, layout order, reading photos, and later catalog entries and matching. |
| Component | Keyboard-friendly controls, error feedback, and incomplete or uncertain reads. |
| Browser | Paste and photo flows on desktop Chromium and emulated iPhone WebKit, offline use, security headers, and no request outside the app's own files. |
| Release | Manual checks in iPhone Safari and Android Chrome when devices are available. Say which checks ran only in emulation. |

[GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use) · [Playwright practices](https://playwright.dev/docs/best-practices)
