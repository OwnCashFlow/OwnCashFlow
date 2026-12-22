# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #6
- **Branch:** `feat/6-frontend-skeleton`
- **Updated:** 2026-12-22

## Steps

- [x] Write the approach in the draft PR
- [x] Scaffold `frontend/` with Next.js, Tailwind and shadcn/ui, and build the start page
- [x] Add lint, type check and the test, and `check_frontend` in `scripts/check`
- [x] Add the Dockerfile; check by hand that it runs as non-root and the page contacts no other host
- [x] Update `CLAUDE.md`, the repo map and the decisions

## Next step

Run `/code-review`, fix confirmed findings, then finish the PR description.

## Notes for the next session

- ESLint 10 runs with `eslint-config-next` 16.5.3, but three of its plugins don't declare support for it. TypeScript must stay below 6.1.
- `next/font/google` downloads fonts during the build, so use the `geist` package instead.
