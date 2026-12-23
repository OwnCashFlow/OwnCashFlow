# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #32 Cache Maven downloads in CI
- **Branch:** ci/32-maven-cache
- **Updated:** 2026-12-23

## Steps

- [x] `scripts/smoke` hands `.cache/m2` to the image build
- [x] Workflow YAML in the PR, documents updated
- [ ] Checks, durations, review

## Next step

Run `/code-review`, then finish the PR description.

## Notes for the next session

Tried in an empty BuildKit builder: with networking off, the backend image builds from a copied `.cache/m2`, and fails without it.
