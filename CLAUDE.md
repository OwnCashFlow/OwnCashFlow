# OwnCashFlow

Self-hosted app for tracking and analysing household spending. Public repo, AGPL-3.0.
AI agents write the code; a human reviews and merges it.

## Read when relevant

- `docs/CONSTITUTION.md`: rules that override convenience. Read before designing or reviewing anything.
- `docs/PRODUCT.md`: what is in and out of the MVP. Read before adding any feature.
- `docs/REPO_MAP.md`: where things live. Update it when you add, move or remove a module.
- `docs/DECISIONS.md`: technical decisions and their status. Add an entry when you make a new one.
- `docs/design/`: approved milestone designs. Read the one for your issue's milestone, if it exists.
- `docs/WORKFLOW.md`: how tasks, milestones and releases run.
- `docs/RETROSPECTIVES.md`: what earlier milestones taught us. Read before a retrospective or a change to the workflow.

## Progress

The state of the task on the current branch is below. On `main` it is always idle: a task in progress has a draft PR, and its state is on that branch. `/task` finds it.

@PROGRESS.md

## Working rules

- Work on one GitHub issue at a time, on a branch named `<type>/<issue>-<slug>`, for example `feat/12-login`. Use `/task` to start or resume. Small documentation or process changes the human asks for directly need no issue.
- Design comes before code: `/design` for a milestone, the PR's "Approach" section for a task. `/task` says when to wait for approval.
- On a task branch you may commit and push without asking, and open a PR when the issue's acceptance criteria are met.
- Never merge a PR, push to `main`, create a release or tag, or edit `.github/workflows/`. If a pipeline needs changing, put the proposed YAML in the PR or issue for the human to apply.
- Never add the `ready` label to an issue, also not when the human has agreed to the issue or its milestone. Ask them to add it.
- List releases with `gh release list`. `git tag` is blocked, even for listing.
- Update `PROGRESS.md` after each completed step, in the same commit as the work.
- If the work turns out larger than the issue, finish the agreed scope and open a new issue for the rest.
- Ask the human when a choice changes product behaviour, the data model, security or a public API and no document settles it. Decide smaller things yourself and mention them in the PR.
- Write the fewest tests that prove the acceptance criteria and the important failure cases. Before adding one, check whether an existing test covers the behaviour or can be extended. Don't test the framework, trivial code or implementation details.
- Commit messages follow Conventional Commits: `feat(backend): add login endpoint`.

## Toolchain

The host has Docker but no JDK, Node, Maven or Gradle. Run every build, test and generator in a container. Don't install toolchains on the host.
Docker is rootless: root inside a container is the host user, so files written to a bind mount as container root belong to you, and ports below 1024 can't be published.

- `scripts/check`: build and test every module, as CI does. `scripts/check backend` or `scripts/check frontend` checks only that module. Run the check for each module you touched before every push. Backend tests get an empty PostgreSQL, started and removed by the script.
- `scripts/generate-api`: run it after changing an endpoint or its request or response types, and commit the result. `scripts/check` fails when `backend/openapi.json` or `frontend/src/api/generated/` is out of date. Never edit those by hand.
- `scripts/smoke`: builds the current code, starts it with the files in `deploy/` from scratch, checks that `/status` shows the schema version, that the icons load, that the security headers are sent, that `reset-owner-password` and `turn-off-owner-two-factor` work, that signing in works over HTTPS with Caddy, that the backend gets `ACTION_LOG` and `MIN_PASSWORD_LENGTH`, that metrics are off without `METRICS_TOKEN` and need it when on, that they have everything the Grafana dashboard uses, that a backup can be made and restored and that daily backups work, and removes it again. Run it after changing `deploy/`, a Dockerfile, a migration, the status page, an icon, `next.config.ts` or those commands.
- `scripts/e2e`: builds the current code, starts it from scratch, runs the end-to-end tests in `e2e/` in a real browser and removes the app again. Run it after changing sign-in, setup, members or anything else a test there covers. Arguments go to Playwright. The traces of failed tests are in `e2e/test-results/`. `docs/WORKFLOW.md` says when to add a test.
- `scripts/upgrade-test`: starts the newest published version with invented data, updates it to the current code, checks that no amount, rate, date or note has changed and that the old passwords work, and goes back with a backup. Run it after changing a migration, `deploy/` or `scripts/upgrade-data/`, and with `all` after changing a migration. `all` starts every stable version and takes 3 minutes; to be faster, name the versions in several calls at the same time. `docs/WORKFLOW.md` says when to add data.
- `scripts/scan-images`: looks for known vulnerabilities in the newest published images and PostgreSQL, or in the images or saved files named. Its list takes 4 GB in `.cache/grype`. `docs/WORKFLOW.md` says what to do about a finding.
- `docker build -t owncashflow-backend backend` and `docker build -t owncashflow-frontend frontend`: build the images. They don't run the tests.
- Add a shadcn/ui component: `bash -c 'source scripts/containers.sh && node_shell "npx shadcn add <component>"'`. Then pin any new dependency to an exact version in `package.json` and run `npm install` the same way.

Dependencies are cached in `.cache/`, which is gitignored and safe to delete.

## Things that are easy to get wrong

- Money is `BigDecimal` in Java, `NUMERIC` in Postgres and a decimal string in JSON. Never floating point, including in TypeScript.
- Every query for household data is filtered by the caller's household, on the backend.
- Every change to household data or accounts is recorded with `ActionLogService`, in the same transaction, also when it doesn't come through an endpoint. A new field also goes into the recorded values, such as `EntryValues`. Leaving something out of the log needs the human's approval.
- Every page except `/sign-in` and `/status` calls `requireSession()`.
- The browser talks only to the frontend's server part, never directly to the backend.
- The address can change while a form or dialog is on the page, such as after Back. Fields filled in from the address must then show its new values, for example with a `key` made from the address.
- A click must not undo an earlier one whose results are still loading. Build the next address from the choices already clicked, not only from the address of the page shown. In the analysis and the list of entries, `useChosenFilters()` does this.
- Use an existing shadcn/ui component before writing a custom one.
- The repo and its issues are public: no real spendings, receipts, names, hostnames or secrets in fixtures, screenshots, logs or issue text.
