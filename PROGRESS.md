# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #148
- **Branch:** `feat/148-currency-search`
- **Updated:** 2026-12-26

## Steps

- [x] Add the shadcn/ui `combobox`
- [ ] Currency field with a search, in the form for spendings and in the setup, with frontend tests
- [ ] End-to-end test finds a currency by searching
- [ ] Prove in Chromium, Firefox and WebKit that an old amount or rate can't get another currency
- [ ] Screenshots at 360 px, review, PR description

## Next step

Write `frontend/src/household/currency-field.tsx` and use it in both forms.

## Notes for the next session

None. <!-- Failed attempts, open questions, anything not visible in the diff. -->
