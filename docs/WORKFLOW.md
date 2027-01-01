# Workflow

This is a starting point, meant to change as we learn what works.

## Roles

| | Human | Agent |
|---|---|---|
| Scope and priorities | Decides | Proposes |
| Issues | Approves with the `ready` label | Drafts |
| Code, tests, docs | Reviews | Writes |
| Merging, pipelines, releases | Does | Prepares; never performs |

Agents work as a GitHub App, `owncashflow-agent[bot]`, without admin rights, and `main` requires a code owner's review. GitHub therefore enforces the merge rule. The deny rules in `.claude/settings.json` only catch mistakes early.

### The agents' GitHub App

The app belongs to the `OwnCashFlow` organisation and is installed only on this repo. `git` and `gh` use it by themselves in the maintainer's clone.

- **Permissions:** read and write for contents, issues and pull requests; read-only for actions, checks, commit statuses and metadata. It gets no access to workflows or administration, and is on no bypass list of a ruleset.
- **Files:** the App ID, the private key and the scripts that get a token from GitHub, which expires after an hour. The key never enters the repo, a log or a conversation. The agents work on two machines, which keep the files in different places:
  - One has everything in `~/.config/owncashflow-agent/`.
  - The other has the App ID and the key in `/etc/gh-app/`, and the scripts `gh-app-token`, `gh` and `git-credential-ghapp` in `/usr/local/bin/`.
- **Commits** need the author email `373967354+owncashflow-agent[bot]@users.noreply.github.com` in the git configuration of each machine. With any other, GitHub doesn't link them to the app.
- **When GitHub answers "Bad credentials":** compare the machine's clock with the real time first. With a wrong clock, an expired token looks valid and a new one can't be requested.
- **When the key may have leaked:** delete it on the app's page on GitHub, generate a new one and replace the old one on both machines: `key.pem` on the first, `private-key.pem` on the second.

## Design first

Correcting a page of design is cheaper than correcting a finished PR. Design happens at two levels:

| | Milestone design | Task approach |
|---|---|---|
| Where | `docs/design/<milestone>.md`, in its own PR | "Approach" section of the task's draft PR |
| Covers | Flows, screens, data model, API, security | Structure, main choices, testing |
| Approved by | Merging the PR | A reply, needed only when the task goes beyond the merged design |
| Size | 15 minutes of review | Half a page |

`v0.1` has no milestone design, so its tasks ask for approval of their approach more often.

## Task lifecycle

1. **Ready.** The issue has a goal and acceptance criteria, and the human has added the `ready` label.
2. **Approach.** `/task` creates the branch and a draft PR with the approach, and waits for approval if needed.
3. **In progress.** The agent works step by step, pushing after each one.
4. **Review.** The agent runs `/code-review`, fixes what it finds, waits for green checks, and marks the PR ready.
5. **Done.** The human reviews the description and the checks, asks about anything unclear, and squash-merges. For sign-in, permissions, household isolation and money, the human also reads the backend code that "Look closely at" names, and tries the steps it gives for the frontend. The issue closes itself.

A good task fits in one session and gives a PR of up to roughly 500 changed lines, not counting tests, generated files and shadcn/ui components. Prefer vertical slices ("add a spending", from database to UI) over layers ("all entities").

## One session per task

Start every task in a new session: it is cheaper, and nothing depends on what an earlier conversation contained. What a session needs to know is in the issue and its comments, the design, the draft PR and `PROGRESS.md`. If a new session has to be told something, that belongs in one of those files.

`PROGRESS.md` holds the task's steps, next step and notes, and is committed with the work on the task's branch. After an interruption, run `/task` in a new session: it finds the draft PR and continues. Unpushed work is the only thing an interruption can lose.

Start with one task at a time. If parallel agents become worthwhile, give each its own git worktree and switch to one progress file per issue to avoid conflicts.

## Day to day

1. **Review first.** Merge the waiting PR or comment on it. For comments, run `/task` in a new session.
2. **Start the next task.** New session, `/task`. Read the approach and approve or correct it.
3. **Let it work.** It stops only when blocked or finished.
4. **Capture ideas** as issues without the `ready` label. Don't add them to the running task.

## Planning

Plan per milestone, not per day or week:

1. **Design** after the previous release: `/design v0.3`. Review and merge the design PR.
2. **Plan** once the design is merged: `/plan-milestone v0.3`. Approve the drafts and label the issues `ready`.
3. **Finish** when the issues are done: manual checks and release. Then close the milestone and hold the retrospective.

If something learned during a milestone changes its design, update the design document in the same PR as the code.

## Milestones instead of sprints

Sprints pace a team, and agents don't need that. The limit here is how much the human can review. So:

- A **milestone** is a small release with one demonstrable outcome, usually 5 to 10 issues. It has no fixed length.
- Keep at most two PRs waiting for review. When the limit is reached, agents respond to review comments instead of starting something new. Dependabot's PRs don't count.

### Dependency updates

Dependabot opens PRs as set in `.github/dependabot.yml`: monthly for new versions, at any time for known vulnerabilities in npm packages, Maven dependencies and GitHub Actions. Container images, including PostgreSQL, get only the monthly check.

- The human reviews and merges them like any other PR, security fixes first. Green checks are enough for minor and patch updates; for a major update, read the release notes too.
- When checks fail or code has to change, the human says so in a comment on the PR, and an agent fixes it on that branch with `/task`.
- To hold a version back, add it to `ignore` with the reason, and remove it once the reason is gone.
- Some updates get no PR and are done by hand: versions held back in `ignore`, new minor versions of the Maven image, and the Alpine or Ubuntu release in an image tag. Check them when planning a milestone.

### Vulnerabilities in the images

Dependabot doesn't see the packages inside container images, such as those of Alpine, Ubuntu and the Java runtime. `scripts/scan-images` does, and fails on high or critical vulnerabilities that have a fix. It runs every week for the newest published images and PostgreSQL, and in a release for the new images before they are published. A finding in PostgreSQL fails only the weekly run.

GitHub sends an email about a failed weekly run to the person who last changed its schedule. It turns the schedule off after 60 days without activity in the repo; "Actions" then shows a button to turn it on again.

Read the log first: an error, such as no connection to the list of vulnerabilities, also fails the run. For a finding:

| Where | What to do |
|---|---|
| Packages of Alpine or Ubuntu in our images | Nothing in the code: each build installs the updates. Release a patch version |
| Java, Node, or a package of the app | Update it, usually by merging Dependabot's PR, and release a patch version |
| PostgreSQL | Update the image in `deploy/compose.yaml` if there is a newer one. Otherwise check whether it affects the app. If it does, tell the users what to do |
| Anything that doesn't affect the app | Ignore it, as below |

In a release, "Re-run failed jobs" builds again, so it is enough when only the updates of Alpine or Ubuntu were missing. For other fixes, see "When a release fails".

To ignore a finding, an agent adds it to `scripts/grype/<image>.yaml`, such as `frontend.yaml`, and the human accepts it by merging. The file counts only for that image. The reason says why the app isn't affected and ends with `Look again:` and a date, at most three months ahead. From that day on the scan fails until someone has removed the entry or checked it again. Remove entries once a new image has the fix. The script accepts only the form below, and a file without entries has to be deleted.

```yaml
ignore:
  - vulnerability: CVE-2026-12345
    reason: "Only affects the FTP client, which nothing uses. Look again: 2027-03-01"
```

To scan images built on your own machine, build them with `--no-cache`, because Docker otherwise reuses old updates. Then save them with `docker save` and pass the file.

### Maven cache in CI

CI keeps the downloaded Maven dependencies in a GitHub cache, because Maven Central limits downloads. Only the `check` job on `main` saves it; pull requests and the `check` job of a release read it. The release images are built without it, because test code could have changed it. If Maven Central refuses a download there, choose "Re-run failed jobs". GitHub deletes a cache that hasn't been used for 7 days; the next run then downloads everything again. If a cache is broken, delete those starting with `maven-` under "Actions", "Caches".

### End-to-end tests

The tests in `e2e/` use the whole app in a real browser, as people do on a phone. `scripts/e2e` starts the app from scratch and runs them. They are the slowest tests and break most easily, so there are few:

- Add one only for a flow that matters to users and that no single module can prove. Everything else, such as error messages and variants, belongs in the backend and frontend tests. Extend an existing flow before adding a new one.
- Find elements by the role, label or text a person sees, not by CSS classes or test IDs. Never wait for a fixed time; Playwright's assertions wait by themselves.
- There are no retries. Fix a test that fails now and then, or the app, instead of running it again.
- A failed test leaves a trace with every step, screenshots and requests in `e2e/test-results/`. It contains the passwords of the test's own app, which no longer exists by then.
- The version of `@playwright/test` in `e2e/package.json` also selects the container image, so the two always match. Dependabot updates it. The image takes about 3.5 GB of disk space; remove old ones with `docker image rm`.

### Upgrade test

`scripts/upgrade-test` proves that an update loses and changes nothing. CI runs it from the newest published version for every PR, and a release runs it from all stable versions before anything is published. It needs Docker Hub and GitHub.

- **Add a data file** to `scripts/upgrade-data/` in the PR with a migration that adds tables or columns worth checking. It is named after the release that will bring them, such as `1.1.0.sql`, and is used once that release is published. Until then, no run reads it, so try its SQL by hand.
- **When a migration renames a table or column** that the data uses, the older files can't add to the new one. Add the new name to `add_data` in the script, and a view to the older file, as in `0.3.0.sql`.
- **When a migration changes a value on purpose,** the test fails. Change the expected value in `add_data`, and say so in the PR.
- **Totals:** a file that adds entries starts with the totals of all entries up to then, calculated by hand.
- The published images stay on the machine for the next run. Remove old ones with `docker image rm`.

### Test optimisation

Agents tend to add more tests than needed, which slows down builds and reviews. `/task` therefore looks for duplicates among the tests of each PR.

A review of all tests is an issue of its own, done before the release of `v1.0` and at least every fourth milestone. The last one was in `v0.8`, the next one belongs to `v1.0`:

- Remove or merge duplicates, tests of framework behaviour, and tests tied to implementation details.
- Do it in its own PR without production code changes. List each removed test and the reason.
- Keep every test that is the only proof of an acceptance criterion, of household isolation or of a fixed bug.
- Record the number of tests and the duration of `scripts/check` before and after.
- When you put a deliberate fault in the code to see whether a test fails, undo it and check `git diff` before you commit.

### Suggested milestones

| Milestone | Outcome |
|---|---|
| `v0.1` Walking skeleton | `docker compose up` shows a page that reads from the database through all layers; tests run in CI |
| `v0.2` Accounts | The generated owner account can sign in and create members; household data is isolated |
| `v0.3` Spendings | Add, edit and list spendings with categories and currencies, comfortably on a phone, in Ukrainian or English |
| `v0.4` Analysis | Filters, totals and charts |
| `v0.5` PC layout and quick entry | The analysis uses a wide screen, with a table of categories by year and month. Several spendings in a row are quick to add |
| `v0.6` Income | Income and refunds, and a search in the notes |
| `v0.7` Log of actions | The owner sees who did what and when, with old and new values |
| `v0.8` Backup and export | Backup and restore, also scheduled, and data export |
| `v0.9` Two-factor sign-in and metrics | Each member can turn on two-factor sign-in. Technical metrics for the user's own Prometheus and Grafana |
| `v1.0` MVP | Upgrade path, hosting guide, security review |
| `v1.1` Telegram bot | Add a spending from Telegram, step by step |
| `v1.2` Receipts | Split a receipt, read photos and files, confirm the result |
| `v1.3` MCP server | An AI assistant reads the data and suggests entries |
| `v1.4` Regular payments | Rent, subscriptions and salary, with a preview |
| `v1.5` Budgets | Limits with warnings, savings goals, reports in the bot |
| `v1.6` Pivot table | Rows and columns of one's choice, saved reports, dashboards |

The order after `v1.0` is reviewed after each release, because real use will change it.

No real use is expected before `v1.0`. Once you use the app for real, what annoys you there is the best source of new issues.

## Releases

1. All issues in the milestone are closed, including manual checks and a review of all tests if one is due, and `main` is green. Every box in the issue with the manual checks is ticked, or the human has said what was not tried. The agent asks about open boxes before it marks the release PR ready, and the changelog names what was not tried.
2. An agent opens a release PR with the changelog, version numbers and upgrade notes. The notes say whether users need a new `deploy/compose.yaml`, `deploy/compose.caddy.yaml` or `deploy/backup.sh`, or new settings. The download links in the README and in `docs/HOSTING.md` get the new tag instead of `main` or the previous tag, so that the files fit the published images.
3. The human merges it, tags the merge commit `vX.Y.Z`, and approves the publishing job once the checks have passed. The pipeline then publishes the container images, and the human closes the milestone. The release PR lists these steps under "After merging".

Use this text for "After merging", with the right version. Don't copy it from an earlier release PR, which may be out of date:

```markdown
1. Tag the merge commit `vX.Y.Z`.
2. Approve the job `publish` once `check`, `build` and `upgrade` have passed.
3. Close the milestone once the images are published. The retrospective follows in its own PR.
```

Versions follow semantic versioning. Every release must upgrade from the previous one without manual database changes.

### Publishing images

A `v*` tag starts `.github/workflows/release.yml`. It runs `scripts/check`, starts, builds and scans the app and updates all stable versions to it on amd64 and ARM, and then pushes `owncashflow/backend` and `owncashflow/frontend` to Docker Hub. Nothing is pushed if anything before that fails.

- The images get the version without the `v`. `latest` points to the highest stable version that has a tag on GitHub. If you give up on a release before it is published, delete its tag; otherwise it keeps `latest` from moving to a lower version.
- The versions in `backend/pom.xml` and `frontend/package.json` must match the tag. To try out the pipeline, tag a pre-release such as `v0.2.0-rc.1`. It also works while the code still says `0.2.0-SNAPSHOT`, which the PR with the previous retrospective sets.

**Setup,** done once by the human:

1. On Docker Hub, create the public repositories `backend` and `frontend` in the account `owncashflow`, and a personal access token with "Read & Write". It can't delete anything, but it can push to every repository of the account.
2. On GitHub, create the environment `docker-hub`. Make yourself a required reviewer, limit deployments to the tag pattern `v*`, and add the token as the environment secret `DOCKERHUB_TOKEN`. Don't use a repository secret: any pushed branch could read it by changing a workflow.
3. Add a tag ruleset for `v*` that restricts creations, updates and deletions, with only the repository admin on the bypass list.

To replace the token, create a new one, update the secret and delete the old one on Docker Hub.

**When a release fails:**

| What failed | What to do |
|---|---|
| `check`, `build` or `upgrade` | Nothing was pushed. If the scan found something, see "Vulnerabilities in the images". After a passing problem, choose "Re-run failed jobs". If the code needs a fix, merge it, delete the tag and tag the new commit |
| `publish` | Choose "Re-run failed jobs". It pushes the same images again, which is safe however far the first attempt got. Until then one image may lack the new version, or `latest` may differ between the two |
| `publish`, more than 30 days after the build | The saved images are gone. Release a new patch version |

Once a version is published, never use "Re-run all jobs" or move its tag: that replaces images people may already run. Release a new patch version instead.

## Learning from the process

After the release, spend ten minutes on a retrospective:

- How many PRs merged without changes, and how many needed rework? Why?
- What did the human have to explain more than once? Put it in `CLAUDE.md` or the skill it concerns.
- Which rule was ignored or useless? Fix it or delete it.
- Were the changes from the previous retrospective made, and did they help?

The agent records the result in `docs/RETROSPECTIVES.md`, in one PR with the changes that follow from it. The same PR sets the version in `backend/pom.xml`, `frontend/package.json` and its lock file to the next milestone, such as `0.4.0-SNAPSHOT`.

This record is what answers the project's second goal.
