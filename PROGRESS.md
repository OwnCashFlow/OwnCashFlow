# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #256
- **Branch:** chore/256-scan-images
- **Updated:** 2027-01-01

## Steps

- [x] Images: updates of the base system, no npm
- [x] `scripts/scan-images` with Grype and the ignore file for PostgreSQL
- [ ] Prove it: 0.9.0 fails, new images pass, a wrong or old ignore entry fails; `scripts/smoke`, `scripts/e2e`, `scripts/check`
- [ ] Docs, Dependabot, proposed YAML in the PR
- [ ] `/code-review`, PR description

## Next step

Prove it.

## Notes for the next session

Grype's list takes 4 GB in `.cache/grype`. <!-- Failed attempts, open questions, anything not visible in the diff. -->
