# Start Flare & Tell with Codex

> **Historical:** the kickoff and portfolio preview prompts below built the original journal. For current work, use [AGENTS.md](AGENTS.md) and the milestone in [DELIVERY](docs/DELIVERY.md#milestones).

Extract the ZIP. Open the extracted `flare-and-tell` folder as the workspace in Codex. Keep `AGENTS.md` and `.github` at the project root. On Windows, open the folder in your editor or run Codex from that folder in PowerShell. No app dependencies are included in this starter because Codex will scaffold the app in the first implementation PR.

Copy the kickoff prompt below in a Codex session with this folder open. The default destination is the private repository `dpat0103/flare-and-tell`. You can change the name or owner in the prompt before sending. If GitHub requires its app to be granted access to the new repository, complete that connection when prompted.

## Kickoff prompt

```text
Build Flare & Tell as my long-term portfolio project. I own the product and headline engineering decisions. Work through the current objective and prepare a reviewable handoff.

Read AGENTS.md, docs/PRODUCT.md, docs/ARCHITECTURE.md, docs/DELIVERY.md, CONTRIBUTING.md and SECURITY.md. Treat these files as the starting decisions, and use official documentation to verify tool versions and current service limits when needed.

For this session I authorize you to initialize this local workspace, create or use the intended private GitHub repository dpat0103/flare-and-tell, bootstrap its main branch if it is empty, create the agreed labels and milestone, open the first implementation issue, and push a feature branch and draft PR when its checks pass locally. On a newly created repository I also authorize the merge method (squash only), merged-branch deletion, and branch-rule settings in the shared standards' repository baseline. Wait for CI to report its check names before making checks required. Follow the repository baseline in section 11 of the shared standards. Verify the destination and visibility before writing. If the destination exists with independent history or another owner's changes, inspect and report the mismatch before integrating. Never overwrite remote work. Keep publication, merging, deployment, or tag creation for a separate owner instruction.

Implement only the first vertical slice in docs/DELIVERY.md. Make the plain-language starter guide, one product event, and preview of the visit summary actually work together. Set up the real test and CI commands in that PR. Work in small, independently revertible commits and follow the AI attribution rules in AGENTS.md. Capture decisions I actually make and keep owner review pending until it happens. Run the relevant checks locally before pushing, then watch GitHub CI through completion and fix in-scope failures. Keep the PR draft and link the issue with `Closes #N` as the shared standards direct. If GitHub access or hosted CI is genuinely blocked, finish the local feature, checks, and PR draft text and report the exact blocker. For the handoff, give me the issue and PR links, the tests you actually ran, and the things I should verify myself.
```

## Continue a feature or bug

```text
Continue Flare & Tell from GitHub issue <number or URL>. Read AGENTS.md, issue acceptance criteria, existing tests, and the current release milestone. Verify the repository and branch, and preserve local work. I authorize a feature-branch push and draft PR in this repository for this issue. Implement the smallest complete change, run local checks before pushing, verify the GitHub checks, then give me the actual results and PR link. Ask me for a product decision only if it changes the intended behavior or meaningfully expands the issue.
```

## Maintain the repository

```text
Do a maintenance pass on dpat0103/flare-and-tell. Read AGENTS.md and CONTRIBUTING.md. Check open issues and PRs, failed workflows, dependency alerts you are authorized to read, and the current public demo if one exists. Find the highest-priority actionable item. I authorize a scoped issue when none exists, plus a feature-branch push and draft PR for one verifiable fix. Reuse existing issues, keep history factual, and verify checks before handoff. Record owner decisions accurately in the PR and follow the AI attribution rules in AGENTS.md. Leave settings, visibility, deployments, merges, and releases for separate owner authorization. Summarize what worked, what remains, and any alert or workflow you could not inspect.
```

## Review and merge a completed PR

```text
Review Flare & Tell PR <number or URL> for its linked acceptance criteria, browser test evidence, data handling, and actual CI results. Verify its current head and that it targets main. Surface anything that would block my review. If I have explicitly said I reviewed and approved this PR, and all requirements still pass at its current head, I authorize marking it ready and squash merging it as described in AGENTS.md. Report the merged commit and the result of CI on main. Otherwise leave the PR open with a review summary.
```

## Publish and deploy the portfolio preview

```text
Prepare the portfolio preview for Flare & Tell. Inspect the repository history and public content for private notes, personal data, or credentials and verify publication readiness from docs/DELIVERY.md. Document any genuine blocker. After I explicitly authorize making the repository public and deploying, change visibility and publish only the tested static build to the selected Cloudflare free plan. Confirm requests for the app do not invoke a paid server-side handler and verify the live guide, reporting flow, and fictional demo. Record the deployed commit and tested URL. Handle GitHub releases using the separate release instructions.
```

## Cut a release after approval

```text
Prepare release <version> for dpat0103/flare-and-tell using CONTRIBUTING.md. Verify that main is green, the intended changes are merged, the app and documentation advertise the actual behavior, and the release notes link the relevant PRs. Perform relevant upgrade and demo checks described in docs/DELIVERY.md. I authorize publishing the matching annotated Git tag and GitHub release only after these checks pass. This instruction does not authorize a visibility change or deployment. Report the tag, release link, commit, and test evidence.
```
