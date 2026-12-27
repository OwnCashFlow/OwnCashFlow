# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #174 Rename spendings to entries in the database, API and code
- **Branch:** feat/174-rename-to-entries
- **Updated:** 2026-12-27

## Steps

- [x] Backend: migration V1_6 with its test, package `entry`, API, `openapi.json` and the generated client
- [ ] Frontend: `src/entries/`, pages at `/entries`, end-to-end tests, `docs/REPO_MAP.md`
- [ ] Finish: `/code-review`, all checks, PR description

## Next step

The frontend, which does not build until then.

## Notes for the next session

Texts on pages stay, also error messages of the backend that say "spending". #177 and #178 change them.
