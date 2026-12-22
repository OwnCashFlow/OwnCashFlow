# Progress

- **Status:** awaiting approval <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #8 Reference Docker Compose setup
- **Branch:** `feat/8-docker-compose`
- **Updated:** 2026-12-22

## Steps

- [ ] Approach approved by the maintainer
- [ ] `deploy/compose.yaml` and `deploy/.env.example`
- [ ] `scripts/smoke`
- [ ] README setup steps, `CLAUDE.md`, repo map, decisions
- [ ] Verify from a fresh clone; check restart, persistence and a missing password by hand
- [ ] Definition of done, `/code-review`, PR description

## Next step

Wait for approval of the "Approach" section in the draft PR. Then write `deploy/compose.yaml`.

## Notes for the next session

- The backend image has `bash` but no `curl`, `wget` or `nc`. The frontend image has `wget` and `nc`.
- The PostgreSQL 18 image keeps its data under `/var/lib/postgresql/18/docker`, so the volume belongs at `/var/lib/postgresql`, not at `/var/lib/postgresql/data`.
