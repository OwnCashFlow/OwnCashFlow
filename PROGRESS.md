# Progress

- **Status:** awaiting approval <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #7 Status page through all layers
- **Branch:** `feat/7-status-page`
- **Updated:** 2026-12-22

## Steps

- [x] Prototype the generators and write the approach in the draft PR
- [ ] Backend: generate `backend/openapi.json` in a test; `scripts/check backend` fails when it is out of date
- [ ] Frontend: generate the client; `scripts/check frontend` fails when it is out of date; add `scripts/generate-api`
- [ ] Start page: show the versions, or a message when the backend is unavailable, with tests
- [ ] Verify the built images together with a database, by hand
- [ ] Update `docs/DECISIONS.md`, `docs/REPO_MAP.md` and `CLAUDE.md`
- [ ] Finish: definition of done, `/code-review`, reset this file, mark the PR ready

## Next step

Wait for the maintainer to approve the approach in the draft PR. Then start with the backend step.

## Notes for the next session

- Tried in a throwaway prototype: springdoc 3.3.0 in test scope generates the description through MockMvc with security filters off and without a database. `@hey-api/openapi-ts` 0.99.0 generates a client with TypeScript 6.0.3.
- springdoc ignores JSpecify's `@NullMarked`, so all fields come out optional. The approach plans a customizer in the test for this; that part is not tried yet.
- `@ResponseStatus` on the exception handler is enough to get the 503 into the description.
- The default description has a generated `servers` entry and the title "OpenAPI definition"; replace both.
- `/tmp` is a small RAM disk on this host. Don't copy `.cache/` there.
