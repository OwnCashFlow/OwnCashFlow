# Progress

- **Status:** awaiting approval <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #5 Database and status endpoint
- **Branch:** `feat/5-database-status`
- **Updated:** 2026-12-22

## Steps

- [ ] `scripts/check` starts PostgreSQL as a companion container; the backend connects and Flyway creates `household`
- [ ] `GET /api/v1/status`, public, with tests for success and for the database being down
- [ ] Try the built image against PostgreSQL by hand, including stopping the database
- [ ] Update `docs/DECISIONS.md`, `docs/REPO_MAP.md` and `CLAUDE.md`
- [ ] Definition of done, `/code-review`, complete the PR

## Next step

Wait for the maintainer to approve the "Approach" section of the draft PR, then start with the first step.

## Notes for the next session

- PostgreSQL 19.0 is the latest release, but Flyway 12.11.0 (managed by Spring Boot 4.2.1) is only verified up to 18 and warns on newer versions.
