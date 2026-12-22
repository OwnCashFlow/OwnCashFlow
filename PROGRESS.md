# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** awaiting approval <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #6
- **Branch:** `feat/6-frontend-skeleton`
- **Updated:** 2026-12-22

## Steps

- [x] Write the approach in the draft PR
- [ ] Scaffold `frontend/` with Next.js, Tailwind and shadcn/ui, and build the start page
- [ ] Add lint, type check and the test, and `check_frontend` in `scripts/check`
- [ ] Add the Dockerfile; check by hand that it runs as non-root and the page contacts no other host
- [ ] Update `CLAUDE.md`, the repo map and the decisions

## Next step

Wait for the maintainer to approve the approach in the PR, then scaffold `frontend/`.

## Notes for the next session

- ESLint 10 and TypeScript 7 are too new for `eslint-config-next` 16.5.3: its plugins support ESLint up to 9, and TypeScript below 6.1.
- `next/font/google` downloads fonts during the build, so use the `geist` package instead.
