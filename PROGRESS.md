# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** awaiting approval <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #23 Use the published images in the reference Compose setup
- **Branch:** feat/23-published-images
- **Updated:** 2026-12-22

## Steps

- [x] Write the approach in the draft PR
- [ ] `deploy/compose.yaml` uses the published images, `deploy/compose.build.yaml` builds them, `scripts/smoke` uses both
- [ ] README: setup and updating without a clone, verified in an empty folder; setup for contributors
- [ ] Update the repo map, `CLAUDE.md`, the workflow and the decisions (28 is superseded)
- [ ] Definition of done, `/code-review`, reset this file, mark the PR ready

## Next step

Wait for the maintainer to approve the approach in the draft PR, in particular whether the version defaults to `latest` or is pinned.

## Notes for the next session

- Chosen before #9 although its number is higher: test optimisation is the last issue of a milestone (`docs/WORKFLOW.md`).
- `image: !reset null` in the override works with Compose 5.8.1: the local builds are named after the project, so `down --rmi local` in the smoke test still removes them.
- Only `0.1.0-rc.1` is on Docker Hub. `latest` appears with the first stable release, so test with `APP_VERSION=0.1.0-rc.1`.
