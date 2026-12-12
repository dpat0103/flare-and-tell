# Flare & Tell repository instructions

## Before making changes

- Read the issue, the relevant parts of [PRODUCT](docs/PRODUCT.md), [ARCHITECTURE](docs/ARCHITECTURE.md), and [DELIVERY](docs/DELIVERY.md), and the [GitHub workflow](CONTRIBUTING.md).
- Check the branch, worktree, and intended remote. Preserve the owner's changes and resume existing work when possible. Start new issues or PRs only for real work.
- Keep the owner in charge of product scope, changes to privacy or data handling, merges, public visibility, production deployment, and releases. Follow authorization from the active conversation. Honor an explicit instruction to keep work local.

## Product and data

- Use fictional data in tests, screenshots, issues, demos, external services, and AI prompts. The app keeps personal entries and report generation in the browser. Keep personal entries out of telemetry, analytics, error reports, URLs, and server calls.
- Keep a self-reported timeline of events. Store uncertainty explicitly and preserve it in reports. The app organizes what users observed for discussion with their clinicians. It does not infer medical causes, score triggers, or recommend treatment.
- Use the existing stack and keep the architecture simple. Add a dependency only when it solves a concrete requirement and verify its maintenance status and license. Record actual tradeoffs in an ADR when they materially affect data, privacy, or future maintenance.
- Maintain both entry points, Start Here and My Timeline. Make the core actions usable by touch and keyboard and provide clear errors and empty states.

## Implementation and checks

- Treat changes as small, testable user outcomes. Add tests for the behavior and failure modes changed in the issue. Reuse existing test helpers and keep test data fictional.
- Run the relevant local commands from [DELIVERY](docs/DELIVERY.md) before pushing. For changes affecting the core user flow, run browser tests against the built app. Then wait for GitHub checks and investigate failures.
- Open or reuse an issue before implementation. Work on an issue branch and commit one independently revertible change at a time. Use Conventional Commits, explain the reason in the body when the change is non-trivial, and tidy only unpublished commits. Record test outcomes and skipped or blocked checks in the issue-linked PR.
- Use the owner's configured Git identity. Use an accurate `Assisted-by` trailer for material assistance and describe the tool's role in the PR. Attribute only actual owner decisions, changes, and reviews. Preserve genuine owner follow-up commits. Keep authorship, review, timelines, and test evidence factual.
- Preserve meaningful branch commits on `main` using a merge commit by default. Follow the merge exceptions in [CONTRIBUTING.md](CONTRIBUTING.md) and the owner's authorization for the current PR.
- Use the public issue forms for general work. Follow [SECURITY](SECURITY.md) for sensitive reports. No public support action should request real records or exports.
