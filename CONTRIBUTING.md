# Contributing to Flare & Tell

Flare & Tell follows the shared
[engineering standards](https://github.com/dpat0103/.github/blob/main/STANDARDS.md) and the
[shared contributing guide](https://github.com/dpat0103/.github/blob/main/CONTRIBUTING.md).
Issue forms and the pull request template also come from that repository. This page covers
only what is specific to this project.

## Before you start

- Open or comment on an issue first, and use fictional data everywhere: in issues, tests,
  fixtures, screenshots and backups you attach. Never share a real journal export.
- Report privacy or security problems privately, as described in [SECURITY.md](SECURITY.md).
- Read [PRODUCT](docs/PRODUCT.md), [ARCHITECTURE](docs/ARCHITECTURE.md) and
  [DELIVERY](docs/DELIVERY.md) for the product scope, data rules and test levels.

## Labels

Every issue gets one `type:` label and a milestone. Add an area label when it helps:

| Label | Meaning |
| --- | --- |
| `area:timeline` | Entry capture and timeline |
| `area:export` | Visit Prep and reports |
| `area:privacy` | Storage, backup, deletion or demo isolation |
| `area:learn` | Start Here and Explore |
| `area:hosting` | Static hosting, headers, offline support and deployment |
| `area:a11y` | Accessibility improvement or regression |

## Checks

Run lint, typecheck, unit tests, the production build and the Playwright suite before
pushing a change to the core flow. The commands are in [AGENTS.md](AGENTS.md) and the
README. CI requires the `quality` and `browser` jobs on every pull request.

## Releases and rollback

Releases follow section 9 of the standards. If a hosted release breaks, redeploy the last
known-good build of `main` or revert the change in a focused pull request. First check
whether the older build can read the newer browser schema. If it cannot, ship a forward fix
or document a restore path.
