# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #239
- **Branch:** `feat/239-two-factor-account`
- **Updated:** 2026-12-31

## Steps

- [x] Page `/account/two-factor`: password, app, recovery codes, with tests
- [x] Section on the account page, with the dialogs "Turn off" and "New recovery codes", with tests
- [x] End-to-end test and README
- [ ] Finish: screenshots, `/code-review`, PR description

## Next step

Look at the screenshots, run `/code-review`, complete the PR description.

## Notes for the next session

- Setting the session cookie in a server action makes Next.js render the page again. `/account/two-factor` must not redirect when two-factor sign-in is on, or the recovery codes would vanish.
