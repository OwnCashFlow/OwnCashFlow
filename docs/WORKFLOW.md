# Workflow

This is a starting point, meant to change as we learn what works.

## Roles

| | Human | Agent |
|---|---|---|
| Scope and priorities | Decides | Proposes |
| Issues | Approves with the `ready` label | Drafts |
| Code, tests, docs | Reviews | Writes |
| Merging, pipelines, releases | Does | Prepares; never performs |

Agents use their own GitHub account without admin rights, and `main` requires a code owner's review. GitHub therefore enforces the merge rule. The deny rules in `.claude/settings.json` only catch mistakes early.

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
4. **Review.** The agent runs `/code-review`, fixes what it finds, and marks the PR ready.
5. **Done.** The human reviews and squash-merges. The issue closes itself.

A good task fits in one session and gives a PR of up to roughly 400 changed lines, not counting generated files. Prefer vertical slices ("add a spending", from database to UI) over layers ("all entities").

## One session per task

Start every task in a new session: it is cheaper, and nothing depends on what an earlier conversation contained. What a session needs to know is in the issue, the design, the draft PR and `PROGRESS.md`. If a new session has to be told something, that belongs in one of those files.

`PROGRESS.md` holds the task's steps, next step and notes, and is committed with the work on the task's branch. After an interruption, run `/task` in a new session: it finds the draft PR and continues. Unpushed work is the only thing an interruption can lose.

Start with one task at a time. If parallel agents become worthwhile, give each its own git worktree and switch to one progress file per issue to avoid conflicts.

## Day to day

1. **Review first.** Merge the waiting PR or comment on it. For comments, run `/task` in a new session.
2. **Start the next task.** New session, `/task`. Read the approach and approve or correct it.
3. **Let it work.** It stops only when blocked or finished.
4. **Capture ideas** as issues without the `ready` label. Don't add them to the running task.

## Planning

Plan per milestone, not per day or week:

1. **Design** when about two issues of the current milestone are left: `/design v0.2`. Review and merge the design PR.
2. **Plan** once the design is merged: `/plan-milestone v0.2`. Approve the drafts and label the issues `ready`.
3. **Close** the old milestone: test optimisation, release, retrospective.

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

### Test optimisation

Agents tend to add more tests than needed, which slows down builds and reviews. The last issue of every milestone is therefore a test clean-up, done before the release:

- Remove or merge duplicates, tests of framework behaviour, and tests tied to implementation details.
- Do it in its own PR without production code changes. List each removed test and the reason.
- Keep every test that is the only proof of an acceptance criterion, of household isolation or of a fixed bug.
- Record the number of tests and the duration of `scripts/check` before and after.

### Suggested milestones

| Milestone | Outcome |
|---|---|
| `v0.1` Walking skeleton | `docker compose up` shows a page that reads from the database through all layers; tests run in CI |
| `v0.2` Accounts | The generated owner account can sign in and create members; household data is isolated |
| `v0.3` Spendings | Add, edit and list spendings with categories and currencies, comfortably on a phone |
| `v0.4` Analysis | Filters, totals and charts |
| `v1.0` MVP | Backup and restore, upgrade path, hosting guide, security review |

From `v0.3` on, use the app for real. What annoys you there is the best source of new issues.

## Releases

1. All issues in the milestone are closed, including test optimisation, and `main` is green.
2. An agent opens a release PR with the changelog, version numbers and upgrade notes.
3. The human merges it, tags `vX.Y.Z`, and the pipeline publishes the container images.

Versions follow semantic versioning. Every release must upgrade from the previous one without manual database changes.

## Learning from the process

When a milestone closes, spend ten minutes on a retrospective in its last issue:

- How many PRs merged without changes, and how many needed rework? Why?
- What did the human have to explain more than once? Put it in `CLAUDE.md`.
- Which rule was ignored or useless? Fix it or delete it.

This record is what answers the project's second goal.
