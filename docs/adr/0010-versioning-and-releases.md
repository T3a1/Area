# 0010. Versioning and releases

- **Status**: Proposed
- **Date**: 2026-12-08
- **Why this deserves a record**: the version scheme, the release tool and the merge strategy change how every member merges a PR and what the evaluators see as the project's progress.

## Context
- Nothing is versioned today: no tag, no GitHub Release, no changelog. `server/package.json` says `0.0.1`, `web/package.json` `0.0.0`, `mobile/package.json` and `mobile/app.json` `1.0.0`: the numbers mean nothing.
- Commits already follow Conventional Commits with the issue number (`feat(server): persist hook cursor (#42)`), chosen in [project-management.md](../plan/project-management.md) "useful for changelogs". Release notes can therefore be generated instead of written.
- PRs are merged with merge commits: every intermediate commit of a branch ("wip", "fix typo") lands in `main`'s history, and would land in a generated changelog.
- The three parts ship together: server, web and mobile only work as a set, through the OpenAPI description (ADR-0009). The Compose stack (ADR-0006) builds them together; CI pushes the images to GHCR tagged with the commit SHA.
- Team rules: humans review and merge, Claudes never push to `main` or merge. A release must therefore go through a PR a human merges.
- Dates: MVP defense on 14/12, final defense on 18/01. Four students, little time for tooling.
- Tasks concerned: #86 (M21a, mobile release build), #94 (M25, APK build service), F17 (CD).

## Alternatives considered
- **semantic-release**: computes the version and publishes on every push to `main`. Mature, widely used (MIT). Rejected because a release happens with no human decision, against our "humans merge" rule, and it is built around npm packages (plugins needed for a monorepo without publishing).
- **changesets**: each PR adds a small file describing its change. Precise notes (MIT). Rejected: designed for npm workspaces publishing packages, and it adds a manual step to every PR when our commits already carry the information.
- **GitHub generated release notes** (`.github/release.yml`): notes grouped by PR labels, no tool to install. Rejected as the main tool: the release, the tag and the version number are made by hand, there is no `CHANGELOG.md` in the repo, and the notes depend on labels being set right.
- **git-cliff**: fast, configurable changelog generator (MIT/Apache-2.0). Rejected: it only writes the changelog; the tag, the version bump and the GitHub Release would be scripts we maintain.
- **One version per part** (`server-v0.3.0`, `mobile-v0.2.1`, release-please manifest mode): exact history per part. Rejected: the parts are delivered and evaluated together, per-part versions would need a compatibility table, and it triples the release PRs.
- **Calendar versions** (`2026.12.14`): no thinking about bumps. Rejected: says nothing about the size of the change, and SemVer is what the evaluators expect.
- **Release candidates** (`v0.2.0-rc.1`): a trial version before a defense. Rejected at our scale: the open release PR already shows what the next version will contain, and the stack can be tested from `main`.

## Decision
**One SemVer version for the whole repository, released with [release-please](https://github.com/googleapis/release-please) (Apache-2.0, maintained by Google) through a release PR that a human merges. PRs are squash-merged with a Conventional Commits title.**

- **Version scheme**: `vMAJOR.MINOR.PATCH`, one number for server, web and mobile. We stay in `0.x` until the final defense: `feat` bumps MINOR, `fix` and `perf` bump PATCH, a breaking change (`!` or `BREAKING CHANGE:`) bumps MINOR while in `0.x` (option `bump-minor-pre-major`). The manifest starts at `0.0.0`. Targets: **`v0.1.0` for the MVP defense (14/12)**, **`v1.0.0` for the final defense (18/01)** (forced with a `Release-As: 1.0.0` commit footer).
- **Release tool**: the `googleapis/release-please-action` GitHub Action, release type `simple`, one package at the repository root:
  - on every push to `main` it opens or updates one "Release PR" with the next version and the new `CHANGELOG.md` section;
  - **merging that PR is the release**: it creates the `vX.Y.Z` tag and the GitHub Release with the same notes;
  - we merge it when we want a release: before each defense, and for a fix worth shipping in between;
  - `bootstrap-sha` set to the commit where the tool is added, so the old merge-commit history stays out of the first changelog.
- **Merge strategy**: **squash merge only** for PRs into `main`; the PR title becomes the commit message and must be a Conventional Commit with the issue (`feat(mobile): server address screen (#86)`). A CI check (`amannn/action-semantic-pull-request`) rejects a PR whose title does not follow the format. Allowed types: `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `revert`; scopes: `server`, `web`, `mobile`, `auth`, `infra`, `docs`.
- **Changelog**: `CHANGELOG.md` at the root, in English, generated, never edited by hand. Sections shown: Features, Bug fixes, Performance, Reverts; `docs`, `test`, `chore`, `ci` are hidden. Each line links the PR and the commit.
- **Release notes**: after publication, the releaser adds a short hand-written **Highlights** section at the top of the GitHub Release (what a user can now do, in a few bullets). release-please does not rewrite a published release.
- **Release assets**: when a release is created, the workflow builds the release APK (as in ADR-0004, no EAS) and attaches it as `area-vX.Y.Z.apk`; the GHCR images of that commit also get the `vX.Y.Z` tag, besides the commit SHA (ADR-0006).
- **Version everywhere**: release-please also updates `server/package.json`, `web/package.json`, `mobile/package.json` and `mobile/app.json` (`expo.version`) in the release PR. The server reads its version from `package.json` for `info.version` in the OpenAPI description; both clients show it in their settings or about screen. Android's `versionCode` is computed at build time from the version (`MAJOR*10000 + MINOR*100 + PATCH`), so it always grows.
- **Milestones**: GitHub milestones match versions (Milestone 2: MVP → `v0.1.0`), so a release links to the issues it closes.
- **Protection**: a ruleset on `main` (PR required, CI green, squash only) and a tag ruleset on `v*` so only the release workflow creates version tags.
- **Who does what**: workflows, rulesets and repository settings are in David's area (`.github/`); image tags are in Léandre's (ADR-0006). They are requested with `/ask` once this ADR is accepted.

## Consequences
- ➕ Each defense shows a tagged release with a readable changelog, an APK to download and the issues it closed: progress is visible on GitHub without explanation.
- ➕ No one writes release notes by hand except the few Highlights lines; the Conventional Commits we already write are enough.
- ➕ Releases stay a human decision (merging a PR), compatible with our review rules.
- ➕ One version number to quote everywhere: APK, images, OpenAPI, bug reports.
- ➖ Squash merge removes the detailed history of a branch from `main` (it stays in the closed PR). Accepted: the PR is the unit we review and link to issues.
- ➖ PR titles need discipline; a bad title becomes a bad changelog line. Mitigated by the CI check; a title can be fixed before merging.
- ➖ A fix in one part bumps the version of all three. Accepted: the parts ship together anyway.
- ➖ A PR opened by the default `GITHUB_TOKEN` does not trigger other workflows, so the release PR would never get its CI checks and the `main` ruleset would block it. The release workflow needs a GitHub App token or a fine-grained personal token stored as a secret (David).
- ➖ The version numbers already in the `package.json` files and `app.json` are reset to the release-please version in the first release PR.
