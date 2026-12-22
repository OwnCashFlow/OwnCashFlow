# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #7 Status page through all layers
- **Branch:** `feat/7-status-page`
- **Updated:** 2026-12-22

## Steps

- [x] Prototype the generators and write the approach in the draft PR
- [x] Backend: generate `backend/openapi.json` in a test; `scripts/check backend` fails when it is out of date
- [x] Frontend: generate the client; `scripts/check frontend` fails when it is out of date; add `scripts/generate-api`
- [x] Start page: show the versions, or a message when the backend is unavailable, with tests
- [x] Verify the built images together with a database, by hand
- [x] Update `docs/DECISIONS.md`, `docs/REPO_MAP.md` and `CLAUDE.md`
- [ ] Finish: definition of done, `/code-review`, reset this file, mark the PR ready

## Next step

Fix confirmed findings of `/code-review`, then finish the PR. The maintainer approved the approach on 2026-12-22, without Swagger UI (#21).

## Notes for the next session

- Tried in a throwaway prototype: springdoc 3.3.0 in test scope generates the description through MockMvc with security filters off and without a database. `@hey-api/openapi-ts` 0.99.0 generates a client with TypeScript 6.0.3.
- springdoc ignores JSpecify annotations, so a model converter in `OpenApiDescriptionTest` marks record fields as required.
- `@ResponseStatus` on the exception handler is enough to get the 503 into the description.
- The default description has a generated `servers` entry and the title "OpenAPI definition"; replace both.
- `/tmp` is a small RAM disk on this host. Don't copy `.cache/` there.
