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
- [x] Measure `scripts/check` and `scripts/e2e` before the change
- [x] Break the code covered by likely duplicates, in throwaway copies, to see which tests notice
- [x] Remove or merge the duplicates
- [ ] Measure again, list each removed test in the PR

## Next step

Measure `scripts/check` and `scripts/e2e` after the change, then complete the PR description.

## Notes for the next session

- Before: 51 backend and 42 frontend test cases, 1 end-to-end test; `scripts/check` 45.4 s, `scripts/e2e` 13.5 s.
- The two simultaneous password changes and the change without a value stay: experiments showed that no other test covers them.

<!-- Failed attempts, open questions, anything not visible in the diff. -->
