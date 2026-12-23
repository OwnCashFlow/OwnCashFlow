# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #40
- **Branch:** `feat/40-replace-temporary-password`
- **Updated:** 2026-12-23

## Steps

- [x] Backend: `PUT /api/v1/account/password`; update the API description
- [x] Frontend: `/change-password`, and lead every other page there while a change is required
- [ ] Try it in the running app

## Next step

Try the flow in a browser, then `/code-review`.

## Notes for the next session

None. <!-- Failed attempts, open questions, anything not visible in the diff. -->
