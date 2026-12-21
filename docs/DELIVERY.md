# Delivery plan

## Milestones

The current milestone is [v0.2 ingredient checker](https://github.com/dpat0103/flare-and-tell/milestone/9), tracked in [#29](https://github.com/dpat0103/flare-and-tell/issues/29). Reading a label (#63, #64) finishes under the Phase 4 milestone, and the v0.1.0 public preview milestone is still open. Whether v0.1.0 ships first is an owner decision. [ADR 0004](adr/0004-refocus-on-ingredient-checking.md) explains the change of direction.

| Step | Issues | Done when |
| --- | --- | --- |
| **Read a label** | #63, #64 | A photo or pasted list becomes editable ingredient names on `main`. |
| **First phone check** | #30 | Speed and accuracy are recorded on a real iPhone and Android phone with real packaging, and the owner has decided whether photo reading goes ahead. |
| **Fix the parser** | #72, #73 | Names with commas stay whole, joined names are separated, and medicine-style labels say what was not checked. |
| **Catalog and matching** | #32, #74 | Fictional labels give the expected matches, including lookalikes, misread names and "may contain". |
| **Results** | #33 | A pasted or photographed label shows its matches and why. This is the first version that checks ingredients. |
| **My List** | #75, #76 | A personal list survives a reload, shapes the results and can be backed up and restored. |
| **Retire the journal** | #77 | The checker is the home page, and saved entries can still be exported. |
| **Polish** | #25, #27, #67 | Volunteers can use it unassisted, it opens from the home screen, and other misread names get suggestions. |

Deleting the journal's stores and code follows in a later release.

## Issue 1 acceptance criteria (completed)

Kept as a record of the first journal release.

**Suggested title**  
Save a first product update and preview it for a visit

- Add one short, sourced Start Here page that lets a user save a single editable question.
- Implement product-start as the first entry type. Require a product name and a precise, approximate, or explicitly unknown observed date. Show exactly the precision saved.
- Persist both the event and question in IndexedDB. Reloading preserves the data. Use minimal navigation between Start Here, Timeline, and Visit Prep, plus clear empty states.
- Build a readable summary preview showing the event and question. Use fictional defaults only in test or an explicitly isolated demo.
- Document commands for development and tests. Add real CI, the npm Dependabot entry, and one end-to-end test for this workflow. Link the issue and evidence in its PR. Keep later event types, downloadable PDFs, and backup controls for their own development issues.

## Local and CI commands

The first implementation PR adds these scripts to `package.json`. Until then they are acceptance criteria. Verify them from a clean checkout.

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
   - In a private window, open Start Here, save a fictional question, record a fictional entry, reload, and download a Visit Prep PDF.
   - Open the fictional demo from Start Here.
5. Record the deployed commit and the Cloudflare version ID in the release pull request or the pull request that asked for the deploy.

To roll back, redeploy the last known-good build of `main` (`npx wrangler@4 rollback` returns to the previous version). First check whether the older build can read the current browser schema, as described in [CONTRIBUTING](../CONTRIBUTING.md#releases-and-rollback).

### Testing unmerged work on a phone

Build the branch, then upload it as a version without deploying it:

```sh
npm run build
npx wrangler@4 versions upload --preview-alias pr-<number>
```

Wrangler prints a version URL, and the alias gives a stable address, `pr-<number>-flare-and-tell.<subdomain>.workers.dev`. Production traffic is unaffected. Version URLs exist only on `workers.dev` while it is enabled for the Worker (the default). Each version URL is a different origin, so its journal storage is separate from the production journal. Use fictional data there. Confirm that version URLs work for this assets-only Worker the first time you use one, and record the result here.

[Cloudflare version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) · [Wrangler commands](https://developers.cloudflare.com/workers/wrangler/commands/)

## Tests that earn their place

| Level | Cover |
| --- | --- |
| Unit | Date precision, calendar window overlaps, stable ordering for ties, product history, report selection, and malformed or unsupported backups. |
| Component | Keyboard-friendly form controls, error feedback, empty and filtered views, and confirmations. |
| Browser | Start Here → save question → record product → reload → preview. Extend later with edit/delete behavior, personal/demo separation, and downloading the real PDF. Use isolated browser contexts and synthetic records. |
| Release | Test the current desktop Chrome-class browser and WebKit flow. Run manual spot checks in iPhone Safari and Android Chrome for on-device storage and PDF download when devices are available. Identify checks you could run only in emulation. Test backup/restore and migrations on previously shipped schema fixtures. |

For PDF coverage, inspect document contents or equivalent output from a real test download for representative dates, characters, and excluded notes. Check wrapping and multi-page behavior visually. For privacy, exercise the real app in a clean browser context and confirm that saving, previewing, and exporting send no recorded entry content off-device.

## Portfolio evidence after the first hosted preview

Put the verified live demo link and CI badge near the top of the README. Include the problem, current feature scope, a screenshot with fictional data, run instructions, a simple architecture overview, and links to one meaningful design decision, PR, and release. Keep the README's AI disclosure factual and link examples when available. Record observed results and say whether they came from a manual check, CI, or user testing. Before featuring the project in place of IntegrationOps for software applications, review the linked PRs and practice explaining why a design was chosen, what broke, how it changed, and how it was verified.

[Codex repository instructions](https://developers.openai.com/codex/guides/agents-md) · [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use) · [Playwright practices](https://playwright.dev/docs/best-practices)
