# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #266 Complete the hosting guide
- **Branch:** docs/266-hosting-guide
- **Updated:** 2027-01-02

## Steps

- [x] Measure memory, disk, the size of the database and of backups
- [x] Write the new sections and extend access, backups, updating and moving
- [x] Run every command of the guide that needs no domain or second machine
- [x] Update README, repo map and design where they differ
- [ ] `/code-review`, finish the PR

## Next step

`/code-review`.

## Notes for the next session

- Run the guide's commands with `COMPOSE_PROJECT_NAME` set to a throwaway name, in a folder outside the repo.
- Measured with the images of 0.9.0: download 334 MB, on disk 1.25 GB. Idle 280 to 650 MB of memory. Four people clicking non-stop with exports of ten years: 870 MB when each container is limited to 1 GB and 1 CPU, up to 2.7 GB on a PC with 15 GB, because Java uses what is free. With 728 MB in total, 2 of 144 requests failed.
- Ten years with ten entries a day, each in the log: database 37 MB, backup 2.5 MB. Whole database folder 125 MB.
