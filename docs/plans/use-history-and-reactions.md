# Plan: use history and reactions (v0.4)

Epic [#128](https://github.com/dpat0103/flare-and-tell/issues/128), decision [ADR 0008](../adr/0008-record-product-use-and-reactions.md), milestone [v0.4](https://github.com/dpat0103/flare-and-tell/milestone/13). Written against `main` at `11c5a37`. This file is enough to start work in a new session.

## Start here

1. Read [AGENTS.md](../../AGENTS.md), [PRODUCT](../PRODUCT.md), [ARCHITECTURE](../ARCHITECTURE.md), [DELIVERY](../DELIVERY.md), ADR 0007 and ADR 0008.
2. Check that ADR 0008 says **Accepted**. If it says Proposed, ask the owner before writing code.
3. See what is already done: `gh issue list --milestone "v0.4 Use history and reactions" --state all`. Take the first open step below. Code may have moved since `11c5a37`, so read the files before changing them.

## Order

| Step | Issue | Branch | PR title | Needs |
| --- | --- | --- | --- | --- |
| 1 | [#130](https://github.com/dpat0103/flare-and-tell/issues/130) Data loss warning | `feat/130-storage-warning` | `feat(backup): warn when Safari may delete saved data` | none |
| 2 | [#131](https://github.com/dpat0103/flare-and-tell/issues/131) Start and stop dates | `feat/131-use-dates` | `feat(products): record when a product was started and stopped` | 1 |
| 3 | [#132](https://github.com/dpat0103/flare-and-tell/issues/132) Edit history, how often | `feat/132-use-history` | `feat(products): correct use dates and record how often` | 2 |
| 4 | [#133](https://github.com/dpat0103/flare-and-tell/issues/133) Reaction dates | `feat/133-reactions` | `feat(reactions): record the dates of reactions` | 2 |
| 5 | [#134](https://github.com/dpat0103/flare-and-tell/issues/134) Around a reaction | `feat/134-around-reaction` | `feat(reactions): show what was in use around a reaction` | 3, 4 |
| 6 | [#135](https://github.com/dpat0103/flare-and-tell/issues/135) Wider audience | `feat/135-audience` | `feat(about): describe the app for anyone with a routine` | 5 |

After v0.4 come v0.5 (adding products quickly, #100 to #104) and v0.6 (tests and appointments, #105 to #108).

## Rules that apply to every step

- **Nothing invented.** An unknown date stays unknown.
- **Matches, not conclusions.** No cause, score, ranking, "safe" or advice to stop. A product that was not fully checked never looks clean. Medicated products keep `MEDICATED_ADVICE`.
- **On the device.** No new network request, dependency or server code. Everything stays free to run.
- **No silent loss.** A new kind of saved data joins backup and restore in the same pull request.
- Fictional data only. No AI attribution anywhere.

## Workflow for each step

1. `git switch main && git pull`, then create the branch from the table.
2. Write tests with the behavior. Conventional Commits, one logical change each.
3. `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, `npm run test:e2e`.
4. Add a line under Unreleased in `CHANGELOG.md`, and update ARCHITECTURE, PRODUCT and DELIVERY where behavior changes.
5. Open a draft PR with `Closes #N`, every section of the [shared template](https://github.com/dpat0103/.github/blob/main/.github/pull_request_template.md), the commands run with their real results, and before and after screenshots at phone width.
6. Run an independent review (`reviewer` agent or `/code-review`) and fix what it finds. For storage and matching changes, review again after the fixes.
7. Squash merge when CI passes and nothing is open. Aim for about 400 changed lines; if a step grows well past that, propose a split.
8. Do not deploy unless the owner asks. [DELIVERY](../DELIVERY.md#deploy) has the steps.

## Step 1: data loss warning (#130)

- The app already asks to keep its storage: `announce` in `src/browserStorage.ts` calls `navigator.storage.persist()`. Do not add a second call.
- Safari's seven-day rule covers IndexedDB and exempts home screen web apps ([WebKit](https://webkit.org/tracking-prevention/)). Whether `persist()` lifts it is not stated, so do not rely on it.
- Show the notice when `navigator.standalone === false` (defined by Safari on iPhone and iPad) and a list entry or product exists. Check what other iOS browsers report before wording it for them.
- Text to cover: Safari can delete what this site saved if you do not use it for a while. Download a backup, add the app to your home screen, then restore the backup there. A home screen copy may start empty (to be confirmed in #27).
- Keep the date of the last downloaded backup in `localStorage`, set in `download()` in `src/backup/BackupPage.tsx`. It only records that a download was started, so word it that way. If it is missing or unreadable, say that no backup has been made from this browser.
- Tests: component tests for each condition and a browser test that sets `navigator.standalone`.

## Step 2: start and stop dates (#131)

Data, in `src/products/product.ts`:

```ts
export const oftenNames = { daily: 'Daily', 'most-days': 'Most days', weekly: 'Weekly', sometimes: 'Now and then' } as const
export interface Use { from?: string, to?: string, often?: keyof typeof oftenNames }
// Product gains: uses?: Use[], oldest first.
```

- `validProduct` accepts a missing `uses`. Each date must be a real calendar date (compare it with its own ISO round trip, since `Date.parse` alone is not enough) and `from` must not be after `to`. A bad value makes the record damaged, like any other field. The database schema number stays 1.
- `status` alone says whether a product is in use (`using` or `testing`). A last period without `to` is current only then; otherwise its end is unknown.
- Put the transitions in a pure module, `src/products/use.ts`, and apply them inside `changeProduct` against the stored product, so that a second tab cannot lose a period:

| Change | Effect |
| --- | --- |
| On hand or Stopped to Using or Testing | Append `{ from: date }` |
| Using or Testing to On hand or Stopped | Set `to` on the current period; if there is none, append `{ to: date }` |
| Between Using and Testing, or between On hand and Stopped | No change |

- The date field shows today and can be changed or cleared; cleared means unknown. Future dates are not accepted.
- `SaveProduct.tsx` gets an optional "Started using" field, blank by default.
- Backup: set `VERSION` to 2 in `src/backup/backup.ts` and read 1 and 2. The bump makes an older build refuse the file instead of dropping the history.
- Known limit to state in the PR: an older build, including a tab left open across a deploy, drops history when it saves a product.

## Step 3: edit history and how often (#132)

- A history section on the product page (`ProductView.tsx`): list periods, add, edit, remove.
- Refuse, naming the problem: a future date, `to` before `from`, two periods that overlap, and a second period without an end on a product in use. Periods may touch on the same day.
- Add to the delete confirmation that the history goes too and that Stopped keeps it.

## Step 4: reaction dates (#133)

- `src/reactions/reaction.ts`: `{ id: string, began: string, ended?: string }`, validated like a product.
- `src/reactions/storage.ts`: database `flare-and-tell-reactions`, store `reactions`, schema 1, key `id`, using `transact` and `announce`. Count damaged records and never remove them.
- Route `#reactions`, linked from My products, with no fourth tab. Keep the My products tab marked current. Update `titles` and `currentRoute` in `App.tsx`.
- Word it "reaction or flare".
- Backup: version 3 adds `reactions`; read 1, 2 and 3. A version 2 reader would ignore the new field, so the bump is required. Extend `readBackup`, `restore.ts` (three databases, undo the earlier ones when a later one fails), `mergeLists` callers, and in `BackupPage.tsx` the empty check, the file summary, the unreadable-data messages and the download button's conditions. A file without reactions leaves them alone.
- Update the About page.

## Step 5: around a reaction (#134)

A pure function in `src/reactions/around.ts` puts every product in exactly one group for a reaction that began on day R. The window is the 14 days before R, including R. Do date arithmetic on `Date.UTC`, so daylight saving cannot shift a day.

Apply the first rule that fits:

1. **Started or stopped recently:** any `from` or `to` from R−14 to R.
2. **Already in use:** a period with a known `from` before R−14 that ends after R, or has no `to` and is current.
3. **Dates not recorded:** no periods; a product in use with no current period; a period with no `from` whose `to` is missing or not before R−14; or a period that began by R with a missing `to` that is not current.
4. **Outside:** everything else. Show the count and let the person list them.

- Alphabetical within each group. Show each product's result from `checkProduct`, with the same doubt wording as My products (`Outcome` in `MyProducts.tsx`).
- Page text must say: this lists what you recorded; it cannot tell what caused a reaction; a product used for a long time can still be involved; things not recorded here matter too; a dermatologist can patch test.
- The 14 days is a display choice, not a medical fact. Say so in the code and include it in the clinician review (#93).
- Unit tests: R, R−14, R−15, after R, no dates, unknown start, unknown end, started again, and every product appearing once.

## Step 6: wider audience (#135)

- Change `README.md`, the description in `index.html` and `public/manifest.webmanifest`, `src/About.tsx`, `AGENTS.md` ("This project") and `docs/PRODUCT.md`.
- Say that it checks ingredient lists of personal care products for contact allergens and your own list, and not food or drug allergies.
- Keep eczema named. Add no claim about other conditions.

## Waiting on the owner

- Approving ADR 0008, including two choices made while planning: reactions hold dates only, and the window is 14 days.
- Physical phone checks: [#30](https://github.com/dpat0103/flare-and-tell/issues/30) (photo reading) and [#27](https://github.com/dpat0103/flare-and-tell/issues/27) (home screen and storage). They can happen any time; #27 is best done after step 1.
- Clinician review [#93](https://github.com/dpat0103/flare-and-tell/issues/93), needed before the site is shared publicly. It may cost money; no free reviewer has been confirmed.
- Testers [#25](https://github.com/dpat0103/flare-and-tell/issues/25), after step 6, including some people without eczema. Nobody has yet tested whether people will record dates.

## Not planned

Reminders, sync and accounts (they need a server and would send health data off the device), a symptom or food diary, food and drug allergies, scores, predictions and AI interpretation.
