# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #75
- **Branch:** `test/75-test-optimisation`
- **Updated:** 2026-12-24

## Steps

- [x] Record the number of tests and the durations before
- [ ] Break the code behind each likely duplicate in throwaway copies, and note which tests notice
- [ ] Remove or merge the tests that nothing depends on
- [ ] Record the numbers after, run `/code-review`, complete the PR

## Next step

Break the code behind the candidates named in the PR's approach.

## Notes for the next session

Before, on `cffb34c`: 151 backend, 97 frontend and 1 end-to-end test cases. `scripts/check backend` 34 s and
`scripts/check frontend` 20 s, both running at the same time; `scripts/e2e` 32 s, of which the test took 5.7 s.
Measure the same way afterwards.
