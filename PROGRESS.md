# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #224 Review all tests
- **Branch:** `test/224-review-all-tests`
- **Updated:** 2026-12-30

## Steps

- [x] Read all tests and measure the baseline
- [x] Backend: remove or merge repeated cases
- [x] Frontend: remove or merge repeated tests
- [x] `scripts/smoke`: remove repeated checks
- [x] Prove with deliberate faults, not committed, that the remaining tests still fail
- [x] `docs/WORKFLOW.md`: `v0.8` as the last review, `v1.0` as the next
- [ ] Measure again, `/code-review`, PR description

## Next step

`/code-review`, then the PR description.

## Notes for the next session

Baseline on `main`: 232 backend, 163 frontend and 1 end-to-end test, `scripts/check` 80 s in the first run.
