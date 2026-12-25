# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #103
- **Branch:** test/103-test-optimisation
- **Updated:** 2026-12-25

## Steps

- [x] Measure tests and durations before the change, and read every test
- [x] Remove or merge backend tests
- [x] Remove or merge frontend and end-to-end tests
- [ ] Break the covered code on purpose, before and after, and measure again

## Next step

Run `scripts/check` and `scripts/e2e`, record the numbers, then `/code-review`.

## Notes for the next session

Before: 161 backend tests in 35 s, 119 frontend tests in 23 s, 1 end-to-end test. No production code changes.
The Back, date field and open dialog steps in `e2e/` prove bugs fixed in #114, #117 and #118, so they stay.
