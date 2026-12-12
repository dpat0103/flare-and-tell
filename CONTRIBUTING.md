# Contributing to Flare & Tell

## Bootstrap a new repository

1. Verify the intended owner, repository, authenticated account, permissions, and visibility. Check the local history, worktree, and origin before creating anything. Use the connected GitHub integration for supported operations, or an authenticated GitHub CLI when needed. For a newly created empty remote, the one direct push to `main` is the initial, reviewed starter snapshot. For an established remote, start from its existing main branch and follow its current rules.
2. Use a private repository during the first build by default. Enable merge commits and automatic deletion of merged branches. Enable rebase and squash as optional methods when available. Leave the linear history requirement off where merge commits are the default. Keep the default branch clean of feature development. Verify what rulesets, private vulnerability reporting, and security features the current plan and repository visibility actually support. GitHub Free supports branch rulesets on public repositories. Use the same review procedure manually wherever enforcement is unavailable.
3. Create the labels below before using the issue forms. Compare what is already on GitHub and add missing labels. Preserve unrelated labels and any deliberate owner changes. Create the current milestone and only the issues the owner is ready to prioritize.
4. Run the initial CI workflow successfully before making the observed check names required. Use a branch rule that requires pull requests and the stable `quality` and `browser` jobs described in [DELIVERY](docs/DELIVERY.md). Block force pushes and deletion of the default branch. Configure approval requirements only if a real collaborator can satisfy them. For solo work, the owner reviews and merges each PR. Use GitHub enforcement where available and verify settings after activation.
5. When publishing, review the public content, fixture history, About description, and links. Enable applicable dependency and secret alerts and a private reporting path. Add only the topics that describe the shipped work, such as `eczema`, `typescript`, `react`, `indexeddb`, and `playwright`.

## Issues and labels

Open or reuse an issue before implementing each feature or bug fix. Write a short problem statement, the expected user outcome, and two to five acceptance criteria. Include fictional examples for bugs. One issue should fit one reviewable PR, or a small number of explicitly linked PRs. Use a milestone for the intended release.

| Label | Color | Meaning |
| --- | --- | --- |
| `type:feature` | `0E8A16` | New user capability |
| `type:bug` | `D73A4A` | Incorrect behavior or regression |
| `type:maintenance` | `6F42C1` | Tooling, dependencies, or repository upkeep |
| `type:docs` | `0075CA` | Documentation or public education content |
| `area:timeline` | `1D76DB` | Entry capture and timeline |
| `area:export` | `1D76DB` | Visit prep and reports |
| `area:privacy` | `1D76DB` | Storage, backup, deletion, or demo isolation |
| `area:learn` | `1D76DB` | Education and first-use guidance |
| `a11y` | `5319E7` | Accessibility improvement or regression |

Use one type label per PR whenever possible so release notes group it correctly. Attach an area label when it improves search. Reserve priority decisions for issues with a concrete impact.

## Branches, commits, and PRs

- Use `feat/<issue>-<short-slug>`, `fix/<issue>-<short-slug>`, `chore/<issue>-<short-slug>`, or `docs/<issue>-<short-slug>`. Keep related changes on one issue branch.
- Make one logical, independently revertible change per commit. Stage related hunks with `git add -p` when a larger edit spans several ideas and inspect `git diff --cached` before committing. Keep relevant tests with the behavior. Use the scope of the change to decide when to commit.
- Use Conventional Commits for both commit subjects and PR titles. For a non-trivial change, add a body that explains the problem, why this approach was chosen, and any observed result. For example:

  ```text
  fix(export): keep explicitly excluded entries out of the report

  Preview and PDF were selecting entries independently.
  Use the same selected-entry list so the download reflects the preview.
  ```

- Clean up temporary commits while the branch is still local. Use interactive rebase on an unpublished branch when a fixup belongs in an earlier commit, then rerun relevant checks. Once pushed, add follow-up commits and keep the published history intact.
- Link the PR with `Closes #42` when merging completes the issue and `Refs #42` when it ships only part. Apply the type label and attach before-and-after evidence for visible changes when it clarifies the result. Use fictional entries and give the actual commands and outcomes, including anything skipped or blocked.
- When the owner makes a follow-up correction, keep it as a focused commit when it stands on its own. Record important owner decisions or code-review observations in their own words, or summarize them as notes with clear attribution when asked. In solo work, write a maintainer note explaining why a tricky choice was made.
- After the owner approves the current head and CI passes, use a **merge commit by default** so the reviewed commits and their messages remain on `main`. Rebase and merge is an option for an intentionally linear history of clean commits. Use squash when the branch is mainly fixups and the useful history fits a single commit. For a squash, carry the meaningful rationale and any applicable attribution into the final message.
- Open an ADR under `docs/decisions/` for a durable, non-obvious decision. Include the status, context, considered options, decision, and consequences. Revisit it in a later PR if the decision changes.

## AI assistance and authorship

Use `Assisted-by: OpenAI Codex` for commits substantially assisted by Codex. Substitute the actual tool name when another tool contributed. Keep human-only changes free of AI trailers. Use the configured Git identity and verify commit footers before pushing. Include a short description of what the tool contributed and what the owner actually decided, changed, or verified in the PR. Mark owner review as pending until it happens. Update the README disclosure as the workflow evolves and link specific PRs when they illustrate a decision or correction.

## Releases and tags

- Use SemVer-style tags prefixed by `v`. Use `v0.1.0` for an approved hosted preview and mark its GitHub release as a prerelease. Use patch or minor releases for meaningful changes, then `v1.0.0` when the main workflows and compatibility are ready for a stable release. Tag releases only. The first build PR has no tag.
- Prepare the release from verified `main`. Link relevant PRs. Include what users can do, known limitations, upgrade or restore notes when needed, and the exact tested demo link when deployed. Review generated notes and publish an annotated tag for the reviewed commit with owner authorization. Use a new version to correct an already published release. Keep an actual release trail rather than backfilling tags.
- If a hosted release breaks, redeploy the prior known-good static build or revert the offending change through a focused PR. First assess whether the older build can read the newer browser schema. If it cannot, use a forward fix or a documented restore path. Rehearse that decision before releasing a destructive schema change.

## Maintenance

Review real reports, dependency updates, and failures periodically. Reproduce bugs with fictional fixtures. Link a regression test to behavior changes. Refresh guides when their sources change. Update one dependency group at a time if risk warrants, and verify user-facing behavior after upgrades. Record deployment and release evidence once it exists.

## Portfolio upkeep

Keep the current live demo and a green CI badge near the top of the README once verified. Add real screenshots, a short description of the problem, and links to decisions and releases. When the owner reviews their GitHub profile, favor three to six polished pinned projects. Treat any upstream contribution as separate work driven by a real issue in that repository. Use actual work, tests, and follow-up changes as evidence of progress.

[GitHub rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) · [GitHub merge methods](https://docs.github.com/en/pull-requests/reference/pull-request-merges) · [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) · [Generated release notes](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes)
