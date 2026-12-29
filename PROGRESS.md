# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #202 Turn the log off with a setting
- **Branch:** `feat/202-log-setting`
- **Updated:** 2026-12-29

## Steps

- [x] Backend: read `ACTION_LOG`, record nothing while off, 404 `log-off`, `logEnabled` in the session, record a change of the setting at the start
- [x] Frontend: hide "Log" and `/log` while off, texts for the two new actions
- [x] `compose.yaml`, `.env.example`, README, `scripts/smoke`
- [ ] Review and finish the PR

## Next step

The first open step.

## Notes for the next session

None. <!-- Failed attempts, open questions, anything not visible in the diff. -->
