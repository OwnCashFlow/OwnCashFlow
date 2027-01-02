# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #266 Complete the hosting guide
- **Branch:** docs/266-hosting-guide
- **Updated:** 2027-01-02

## Steps

- [ ] Measure memory, disk, the size of the database and of backups
- [ ] Write the new sections and extend access, backups, updating and moving
- [ ] Run every command of the guide that needs no domain or second machine
- [ ] Update README, repo map and design where they differ
- [ ] `/code-review`, finish the PR

## Next step

Measure.

## Notes for the next session

- Run the guide's commands with `COMPOSE_PROJECT_NAME` set to a throwaway name, in a folder outside the repo.
