# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #46
- **Branch:** test/46-test-optimisation
- **Updated:** 2026-12-23

## Steps

- [x] Review every test
- [ ] Measure `scripts/check` and `scripts/e2e` before the change
- [ ] Break the code covered by likely duplicates, in throwaway copies, to see which tests notice
- [ ] Remove or merge the duplicates
- [ ] Measure again, list each removed test in the PR

## Next step

Run the experiments for the candidates listed in the PR's approach.

## Notes for the next session

None. <!-- Failed attempts, open questions, anything not visible in the diff. -->
