# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #197
- **Branch:** `feat/197-record-entry-actions`
- **Updated:** 2026-12-28

## Steps

- [x] Migration `V1_8`, `ActionLog`, and recording of added, changed and deleted entries, with tests
- [x] `GET /actions` for the owner, generated API, with tests
- [x] Test over every endpoint that changes something
- [ ] Checks, smoke, end-to-end test, code review, PR description

## Next step

Smoke, end-to-end test, code review, then the PR description. `scripts/check` passed for both modules.

## Notes for the next session

None. <!-- Failed attempts, open questions, anything not visible in the diff. -->
