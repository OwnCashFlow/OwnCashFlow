# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #8 Reference Docker Compose setup
- **Branch:** `feat/8-docker-compose`
- **Updated:** 2026-12-22

## Steps

- [x] Approach approved by the maintainer
- [x] `deploy/compose.yaml` and `deploy/.env.example`
- [x] `scripts/smoke`
- [x] README setup steps, `CLAUDE.md`, repo map, decisions
- [x] Verify from a fresh clone; check restart, persistence and a missing password by hand
- [ ] Definition of done, `/code-review`, PR description

## Next step

Fix confirmed `/code-review` findings, complete the PR description, reset this file.

## Notes for the next session

- The backend image has `bash` but no `curl`, `wget` or `nc`. The frontend image has `wget` and `nc`.
- The PostgreSQL 18 image keeps its data under `/var/lib/postgresql/18/docker`, so the volume belongs at `/var/lib/postgresql`, not at `/var/lib/postgresql/data`.
- Follow-up issue: #23, published images. The CI job for `scripts/smoke` goes into the PR as YAML for the maintainer.
