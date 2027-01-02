# Repo map

Update this file in the PR that adds, moves or removes a module.

## Exists now

| Path | Contents |
|---|---|
| `CLAUDE.md` | Instructions loaded into every agent session |
| `PROGRESS.md` | State of the active task, for resuming interrupted work |
| `CHANGELOG.md` | Changes and upgrade notes of each release |
| `SECURITY.md` | Which version gets fixes, and how to report a security problem privately |
| `AI_DISCLOSURE.md` | How AI is used in the project |
| `docs/CONSTITUTION.md` | Binding principles and the definition of done |
| `docs/PRODUCT.md` | Problem, MVP scope, open product questions |
| `docs/HOSTING.md` | Guide for people who host the app: requirements, setup, access from other devices, settings, accounts, backups, updates, moving, metrics, problems, checklist |
| `docs/DECISIONS.md` | Decision log |
| `docs/design/` | One approved design per milestone, starting with `v0.2` |
| `docs/WORKFLOW.md` | Tasks, milestones, releases |
| `docs/logo/` | The logo as SVG, PNG and web icons. Its `README.md` says which file to use where |
| `docs/RETROSPECTIVES.md` | What each milestone taught us about working with agents |
| `backend/` | Spring Boot API; the only module that touches the database. Packages by feature; `security/` has the access rules, also those for the metrics; migrations in `src/main/resources/db/migration/`. `openapi.json` is the generated description of the API |
| `frontend/` | Next.js web app: browser client and its server part. Routes in `src/app/`, generated shadcn/ui components in `src/components/ui/`, the logo's mark in `src/components/logo-mark.tsx`, generated API client in `src/api/generated/`. `src/session/` signs people in and out, changes their name, password and two-factor sign-in and guards pages, `src/household/` sets up the household, lists, adds and manages its members, and has the field for choosing a currency, `src/categories/` reads and changes its categories, `src/entries/` reads its last entries, those of a period or a search in the notes with their totals, and the sums of all years, filtered by category and member, adds, changes, deletes and exports them, reads the last exchange rates, previews converted amounts, and formats amounts and dates. `src/log/` reads the log of actions, filtered by kind, member and day, finds what a change changed, and confirms the notice about it. `src/messages/` has the texts, one file per language, and `src/i18n/` chooses the language of each request and keeps the time zone of the browser. Pages for members are in `src/app/(app)/`, which adds the header with the menu |
| `e2e/` | End-to-end tests with Playwright, which use the whole app in a real browser. A package of its own, run by `scripts/e2e` |
| `deploy/` | Reference Docker Compose setup for users, with the published images, `.env.example` with its settings, and `backup.sh`, which the service `backup` runs to save and restore the data, also every day. `grafana-dashboard.json` is a dashboard for the metrics, to import into one's own Grafana. `compose.caddy.yaml` adds Caddy for HTTPS, for people without a reverse proxy. `compose.build.yaml` builds the images from the clone instead |
| `scripts/check` | Builds and tests every module, or the one named, in containers, with a throwaway PostgreSQL for the backend tests. CI runs it too |
| `scripts/generate-api` | Updates `backend/openapi.json` and the API client generated from it |
| `scripts/smoke` | Builds the current code, starts it with the Compose setup under its own name, checks the status page, the icons, the security headers, the command that resets the owner's password, that signing in works over HTTPS with Caddy, that the settings of the log and of the shortest password arrive, that metrics are off without a token and need it when on, that they have everything the dashboard uses, that a backup can be made and restored and that daily backups work, and removes it again. Reuses the Maven downloads of `scripts/check`. `scripts/smoke-ports.yaml` gives Caddy free ports there |
| `scripts/e2e` | Builds the current code, starts it from scratch, runs the tests in `e2e/` and removes the app again |
| `scripts/upgrade-test` | Starts published versions with invented data, updates them to the current code, and checks that the data and the sign-in are as before. Goes back to the newest one with a backup |
| `scripts/upgrade-data/` | The invented data for it, one SQL file per version that changed the tables. A version uses all files up to its own |
| `scripts/app.sh` | Builds, starts and removes the app for `scripts/smoke`, `scripts/e2e` and `scripts/upgrade-test` |
| `scripts/release-images` | Checks a release tag, then builds and publishes the images. Called by the release workflow |
| `scripts/scan-images` | Looks for known vulnerabilities in the published images and PostgreSQL, or in the images or saved files named, with Grype |
| `scripts/grype/` | The version of Grype, and per image the findings that are ignored, with the reason and a date to look again |
| `scripts/containers.sh` | Maven and Node containers, shared by the other scripts |
| `.claude/settings.json` | Shared agent permissions |
| `.claude/skills/` | `/design`, `/plan-milestone` and `/task` |
| `.github/` | Code owners, issue and PR templates, Dependabot settings |

## Planned

| Path | Contents |
|---|---|
| `adapters/<name>/` | Messenger bots and data sources, after the MVP |
| `.github/workflows/` | CI/CD pipelines, maintained by the human only |

## Runtime

```
browser ──> frontend server ──> backend ──> PostgreSQL
                                   ^
             adapters (later) ─────┘
```

Only the frontend server is published outside the Docker network, and with `METRICS_TOKEN` also the backend's port for metrics.
