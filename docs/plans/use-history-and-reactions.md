# Plan: use history and reactions (v0.4)

Epic [#128](https://github.com/dpat0103/flare-and-tell/issues/128), decision [ADR 0008](../adr/0008-record-product-use-and-reactions.md), milestone [v0.4](https://github.com/dpat0103/flare-and-tell/milestone/13). Written against `main` at `11c5a37`. This file, the files it links and the issues are enough to start work in a new session.

## Start here

1. Read [AGENTS.md](../../AGENTS.md), [PRODUCT](../PRODUCT.md), [ARCHITECTURE](../ARCHITECTURE.md), [DELIVERY](../DELIVERY.md), ADR 0007 and ADR 0008.
2. ADR 0008 must say **Accepted** before any code. If it says Proposed, its pull request is still open: ask the owner to approve it. On approval, in that pull request, set it to Accepted, add to ADR 0007's status line that ADR 0008 allows reaction dates, and merge.
3. See what is done: `gh issue list --milestone "v0.4 Use history and reactions" --state all`. Take the first open step below. Read the code before changing it, since it may have moved since `11c5a37`.

## Order

| Step | Issue | Branch | PR title | Needs |
| --- | --- | --- | --- | --- |
| 1 | [#130](https://github.com/dpat0103/flare-and-tell/issues/130) Data loss warning | `feat/130-storage-warning` | `feat(backup): warn when Safari may delete saved data` | none |
| 2 | [#131](https://github.com/dpat0103/flare-and-tell/issues/131) Start and stop dates | `feat/131-use-dates` | `feat(products): record when a product was started and stopped` | 1 |
| 3 | [#132](https://github.com/dpat0103/flare-and-tell/issues/132) Edit history, how often | `feat/132-use-history` | `feat(products): correct use dates and record how often` | 2 |
| 4a | [#133](https://github.com/dpat0103/flare-and-tell/issues/133) Reaction dates | `feat/133-reactions` | `feat(reactions): record the dates of reactions` | 2 |
| 4b | [#136](https://github.com/dpat0103/flare-and-tell/issues/136) Reaction backup | `feat/136-reaction-backup`, stacked on 4a | `feat(backup): back up and restore reaction dates` | 4a |
| 5 | [#134](https://github.com/dpat0103/flare-and-tell/issues/134) Around a reaction | `feat/134-around-reaction` | `feat(reactions): show what was in use around a reaction` | 3, 4b |
| 6 | [#135](https://github.com/dpat0103/flare-and-tell/issues/135) Wider audience | `feat/135-audience` | `feat(about): describe the app for anyone with a routine` | 5 |

After step 6, check the criteria on #128, then close it and the v0.4 milestone. Next come v0.5 (adding products quickly: #100 to #104, #118, #123) and v0.6 (tests and appointments: #105 to #108).

## Rules for every step

- **Nothing invented.** An unknown date stays unknown. No date field is filled in for the person.
- **Matches, not conclusions.** No cause, score, ranking, "safe" or advice to stop. A product that was not fully checked never looks clean. Medicated products keep `MEDICATED_ADVICE`.
- **On the device.** No new network request, dependency or server code. Everything stays free to run.
- **No silent loss.** A new kind of saved data joins backup and restore before it can reach the public site.
- Fictional data only. No AI attribution anywhere.

## Workflow for each step

1. `git switch main && git pull`, then create the branch from the table. Step 4b instead branches from the 4a branch, and both PR descriptions say they are stacked. After 4a is squash merged, merge `main` into the 4b branch (do not rebase, which would need a force push) and point its PR at `main`.
2. Write tests with the behavior. Conventional Commits, one logical change each.
3. `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, `npx playwright install --only-shell chromium webkit`, `npm run test:e2e`.
4. Add a line under Unreleased in `CHANGELOG.md`, and update ARCHITECTURE, PRODUCT and DELIVERY where behavior changes.
5. Open a draft PR with `Closes #N`, every section of the [shared template](https://github.com/dpat0103/.github/blob/main/.github/pull_request_template.md), the commands run with their real results, and before and after screenshots at phone width.
6. Run an independent review (`reviewer` agent or `/code-review`) and fix what it finds. For storage and matching changes, review again after the fixes.
7. Squash merge when CI passes and nothing is open. Aim for about 400 changed lines; if a step grows well past that, propose a split.
8. Do not deploy unless the owner asks. [DELIVERY](../DELIVERY.md#deploy) has the steps.

## Step 1: data loss warning (#130)

- The app already asks to keep its storage: `announce` in `src/browserStorage.ts` calls `navigator.storage.persist()`. Do not add a second call.
- Safari's seven-day rule covers IndexedDB and `localStorage` and exempts home screen web apps ([WebKit](https://webkit.org/tracking-prevention/)). Whether `persist()` lifts it is not stated, so do not rely on it.
- **Notice:** on My products (`MyProducts.tsx`) and My list (`MyList.tsx`), when `navigator.standalone === false` and a list entry or product exists. That property is Safari's on iPhone and iPad. Check what other iOS browsers report before wording it for them. Mac Safari is not covered; tell the owner.
- **Text to cover:** Safari can delete what this site saved if you do not use it for a while. Download a backup, add the app to your home screen, then restore the backup there. A home screen copy may start empty (#27 confirms this).
- **Last backup:** keep the date in `localStorage`, set in `download()` in `src/backup/BackupPage.tsx`, and show it on My products (by the backup link) and on Backup. It records only that a download started. If it is missing or unreadable, say "No backup download is recorded here."
- **Tests:** component tests for each condition and a browser test that sets `navigator.standalone`.

## Step 2: start and stop dates (#131)

### Data

```ts
export const oftenNames = { daily: 'Daily', 'most-days': 'Most days', weekly: 'Weekly', sometimes: 'Now and then' } as const
export interface Use { id: string, from?: string, to?: string, often?: keyof typeof oftenNames }
// `current` is the use going on now and never has `to`. `past` has ended, in no particular order.
export interface History { current?: Use, past: Use[] }
// Product gains: history?: unknown
```

- Put the types, a `readHistory(value): History | 'unreadable' | undefined` reader and the transitions in a pure module, `src/products/use.ts`.
- `validProduct` **passes `history` through untouched**, whatever it holds. A bad history must never hide a product from allergen checks, and saving another field must not erase it. Where it is `unreadable`, say so on the product and do not write over it.
- `readHistory` requires: real calendar dates (compare with an ISO round trip, since `Date.parse` alone is not enough), `from` not after `to`, no `to` on `current`, a string `id`, a known `often` or none. A use with no dates is valid.
- The database schema number stays 1.

### Transitions

`status` says whether a product is in use (`using` or `testing`). Apply these inside `changeProduct`, against the stored product:

| Change of status | Effect on history |
| --- | --- |
| Not in use to in use | `current = { from: date }` |
| In use to not in use | Move `current` to `past` with `to: date`; if there is no `current`, add `{ to: date }` to `past` |
| Using and Testing, or On hand and Stopped | None |

- A leftover `current` on a product that is not in use (not produced by this app) is moved to `past` without a `to` on the next change.
- **A history is never written unless it reads back.** Inside `changeProduct`, check the refusals below against the stored history and save nothing unless `readHistory` accepts the result. A second tab may have changed it since the form opened.
- Show the reason for a refusal. Capture it in the change function, because an aborted change otherwise ends in the "check site storage" message from `saveProblem`. Test it with two tabs.
- Where the history is unreadable, hide the date field, so that a typed date is not silently dropped. There is no way to reset such a history; say that it cannot be read.
- **The date field starts blank**, with a "Today" button. Blank means unknown. Existing products often say Using by default, so a prefilled date would invent history.
- Refuse, naming the problem: a future date, a stop before the start, and a start before a known stop of an earlier use.
- `SaveProduct.tsx` gets an optional "Started using" field, blank, when the status is Using or Testing. Left blank, a product in use stores `current` with no `from`; one not in use stores no history.
- The product page and My products show "Using since", "Stopped" or "start date not recorded".

### Backup

- Set `VERSION` to 2 in `src/backup/backup.ts` and read 1 and 2. The bump makes an older build refuse the file instead of dropping the history.
- A file is not rejected for an unreadable history: it is carried as it is, so that a backup of this device can always be restored.
- State in the PR: an older build, including a tab left open across a deploy, drops history when it saves a product.

## Step 3: edit history and how often (#132)

- A history section on the product page (`ProductView.tsx`): the current use, then past uses, newest first with undated last.
- Add and remove past uses; edit their dates and how often. On the current use, edit only the start and how often: ending it is a change of status. Removing it leaves the start unrecorded.
- **A product in use with no `current`** (saved before step 2, or after removing it) offers "Add start date" and how often, which creates `current` without a change of status. Test this on a product with no history.
- Every edit runs inside `changeProduct`, keeps the rule above about reading back, and finds the use by `id`. If the stored use differs from what the form opened with, or is gone, refuse and say that it changed in another tab.
- Refuse, naming the problem: a future date, `to` before `from`, two dated past uses that overlap (touching on a day is fine), and a current start before a known past `to`. Uses with a missing date are not tested for overlap.
- Add to the delete confirmation that the history goes too and that Stopped keeps it.

## Step 4a: record reactions (#133)

- `src/reactions/reaction.ts`: `{ id: string, began: string, ended?: string }`. Real dates, not in the future, `ended` not before `began`. No `ended` means not recorded.
- `src/reactions/storage.ts`: database `flare-and-tell-reactions`, store `reactions`, schema 1, key `id`, using `transact` and `announce`. Count damaged records and never remove them. Apply edits to the stored record.
- `App.tsx` loads reactions and follows their `BroadcastChannel`, as it does for products. Add route `#reactions` to `titles` and `currentRoute`, linked from My products, with no fourth tab; keep the My products tab marked current.
- Word it "reaction or flare". Update the About page.
- Do not deploy between 4a and 4b.

## Step 4b: back up reactions (#136)

- `VERSION` 3 adds `reactions`; read 1, 2 and 3. A version 2 reader would ignore the new field, so the bump is required.
- `readBackup`: the check that a file has `list` or `products` must also accept `reactions`. Reject a file with an unreadable reaction or a repeated id.
- `restore.ts`: add reactions to `how`; match by id, keep the one already here when adding, never remove damaged records; if a later database fails, undo the earlier ones. Reword `HalfRestored`.
- `BackupPage.tsx`: the `pending` line (today it would drop reactions when products cannot be opened; handle reactions that cannot be opened too), the empty check, the file summary, `RecoverList` and unreadable-data texts, and the download button's conditions.
- A file without reactions leaves them alone. Update ARCHITECTURE "Backup".

## Step 5: around a reaction (#134)

A pure function in `src/reactions/around.ts` puts every readable product in exactly one group for a reaction that began on day R. The window is the 14 days before R, plus R. Do date arithmetic with `Date.UTC`, so daylight saving cannot shift a day.

Apply the first rule that fits:

1. **Started or stopped recently:** any known `from` or `to` from R−14 to R.
2. **Already in use:** `current` with `from` before R−14, or a past use with `from` before R−14 and `to` after R.
3. **Dates not recorded:** no history, unreadable history or no uses; a product in use with no `current`; `current` without `from`; a past use without `from` whose `to` is missing or not before R−14; or a past use without `to` that began by R.
4. **Outside:** everything else. Show the count and let the person list them.

- Alphabetical within each group.
- Show each product's result from `checkProduct` as My products does. `Outcome` in `MyProducts.tsx` is not exported yet; export it rather than copy it.
- The page also needs what My products has: the count of saved products that could not be read (and so are in no group), `listDoubt`, the empty-list note (without it a row looks clean) and loading and error states.
- Page text must say: this lists what you recorded; it cannot tell what caused a reaction; a product used for a long time can still be involved; things not recorded here matter too; a dermatologist can patch test.
- The 14 days is a display choice, not a medical fact. Say so in a code comment, and add it and the wording to the clinician review (#93).
- Unit tests: R, R−14, R−15, after R, no history, unreadable history, unknown start, unknown end, started again, and every product appearing once.

## Step 6: wider audience (#135)

- Change `README.md`, the description in `index.html` and `public/manifest.webmanifest`, `src/About.tsx`, `src/scanner/ScanLabel.tsx`, `AGENTS.md` ("This project") and `docs/PRODUCT.md`.
- On About and on the label screen: it checks ingredient lists of personal care products for contact allergens and your own list, and not food or drug allergies.
- Keep eczema named. Add no claim about other conditions.

## Waiting on the owner

- Approving ADR 0008, including two choices made while planning: reactions hold dates only, and the window is 14 days.
- Physical phone checks: [#30](https://github.com/dpat0103/flare-and-tell/issues/30) (photo reading) any time, and [#27](https://github.com/dpat0103/flare-and-tell/issues/27) (home screen and storage), best after step 1.
- Clinician review [#93](https://github.com/dpat0103/flare-and-tell/issues/93), needed before the site is shared publicly. It may cost money; no free reviewer has been confirmed.
- Testers [#25](https://github.com/dpat0103/flare-and-tell/issues/25), after step 6, including some people without eczema. Nobody has yet tested whether people will record dates.

## Not planned

Reminders, sync and accounts (they need a server and would send health data off the device), a symptom or food diary, food and drug allergies, scores, predictions and AI interpretation.
