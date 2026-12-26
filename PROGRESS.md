# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #155
- **Branch:** test/155-test-optimisation
- **Updated:** 2026-12-26

## Steps

- [x] Measure the tests before: 156 backend, 129 frontend, `scripts/check` 57 s
- [ ] Remove duplicates from the frontend tests
- [ ] Remove duplicates and the fixed wait from the end-to-end test
- [ ] Prove with deliberate faults that what was removed is still covered
- [ ] Measure again, `/code-review`, complete the PR

## Next step

Remove duplicates from the frontend tests.

## Notes for the next session

Only the tests that `v0.5` added or changed are in scope: `git diff 9c9f177 b5ee6bd -- '*test*' e2e backend/src/test`.
