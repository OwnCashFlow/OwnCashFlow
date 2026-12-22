# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #5 Database and status endpoint
- **Branch:** `feat/5-database-status`
- **Updated:** 2026-12-22

## Steps

- [x] `scripts/check` starts PostgreSQL as a companion container; the backend connects and Flyway creates `household`
- [x] `GET /api/v1/status`, public, with tests for success and for the database being down
- [x] Try the built image against PostgreSQL by hand, including stopping the database
- [x] Update `docs/DECISIONS.md`, `docs/REPO_MAP.md` and `CLAUDE.md`
- [ ] Definition of done, `/code-review`, complete the PR

## Next step

Run `/code-review`, fix confirmed findings, complete the PR.

## Notes for the next session

- PostgreSQL 19.0 is the latest release, but Flyway 12.11.0 (managed by Spring Boot 4.2.1) is only verified up to 18 and warns on newer versions.
- The maintainer approved the approach in the session on 2026-12-22, including UUID version 7 IDs and PostgreSQL 18.7. Their health report idea is #16.
