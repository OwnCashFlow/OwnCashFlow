# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #219 Restore a backup
- **Branch:** `feat/219-restore-backup`
- **Updated:** 2026-12-30

## Steps

- [x] The action `BACKUP_RESTORED` in the backend, the API and the page "Log"
- [x] `backup.sh restore`, with checks in `scripts/smoke`
- [x] README: restoring, a new server, going back after an update
- [x] By hand: a backup of 0.6.0, which has no log, brought up to date by the current code
- [ ] `/code-review`, screenshots, PR description

## Next step

Run `/code-review` and screenshots of the page "Log".

## Notes for the next session

Tried by hand with the published 0.6.0 and 0.7.0: restoring the older backup, going back, every refusal, an empty database. All as designed. <!-- Failed attempts, open questions, anything not visible in the diff. -->
