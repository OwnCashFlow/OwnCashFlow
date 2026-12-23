# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #24
- **Branch:** `feat/24-end-to-end-tests`
- **Updated:** 2026-12-23

## Steps

- [x] Move what `scripts/smoke` and the new script share into `scripts/app.sh`
- [x] `e2e/` with Playwright and the first test, run by `scripts/e2e`
- [x] Prove that a failure is understandable and that everything is removed
- [x] Dependabot, `CLAUDE.md`, `docs/WORKFLOW.md`, `docs/REPO_MAP.md`
- [ ] CI job for the maintainer and its duration in the PR

## Next step

The first unchecked step above.

## Notes for the next session

The Playwright image needs about 3.5 GB of disk space.
