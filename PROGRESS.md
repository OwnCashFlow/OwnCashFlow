# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #68
- **Branch:** feat/68-record-spendings
- **Updated:** 2026-12-23

## Steps

- [ ] `GET /api/v1/currencies` with the number of decimals, and the setup page that uses it
- [ ] Money rules with their table of cases
- [ ] Migration `V1_5`, `POST /api/v1/spendings`, `GET /api/v1/spendings/recent`, endpoint tests, API description and client
- [ ] `scripts/check`, `scripts/smoke`, `scripts/e2e`, code review, PR description

## Next step

The currencies.

## Notes for the next session

The move of `Names` and `InvalidInputException` to the package `input` is the same as in #81, so that both PRs merge in either order. <!-- Failed attempts, open questions, anything not visible in the diff. -->
