# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #45
- **Branch:** feat/45-reset-owner-password
- **Updated:** 2026-12-23

## Steps

- [ ] Command in the backend, with its test
- [ ] README, design and a check in `scripts/smoke`
- [ ] Verify with Docker Compose, review, finish the PR

## Next step

Write `account/ResetOwnerPasswordCommand` and call it from `BackendApplication`.

## Notes for the next session

None. <!-- Failed attempts, open questions, anything not visible in the diff. -->
