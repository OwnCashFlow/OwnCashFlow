# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #262
- **Branch:** feat/262-forbid-frames
- **Updated:** 2027-01-01

## Steps

- [x] Headers in `next.config.ts`, with a test in `scripts/smoke`
- [x] `SECURITY.md`
- [ ] `scripts/e2e`, `/code-review`, PR description

## Next step

Run all checks, then `/code-review`.

## Notes for the next session

Next.js's own 308 redirects, such as from `/status/`, have none of the headers. They are empty; named as a known gap in the PR. <!-- Failed attempts, open questions, anything not visible in the diff. -->
