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

## Task lifecycle

1. **Draft.** An agent or the human opens an issue with a goal and acceptance criteria.
2. **Ready.** The human adds the `ready` label. Agents only start issues that have it.
3. **In progress.** `/task <number>` creates the branch and fills in `PROGRESS.md`.
4. **Review.** The agent runs `/code-review`, fixes what it finds, and opens a PR containing `Closes #<number>`.
5. **Done.** The human reviews and squash-merges. The issue closes itself.

A good task fits in one session and gives a PR of up to roughly 400 changed lines, not counting generated files. Prefer vertical slices ("add a spending", from database to UI) over layers ("all entities").

## Resuming interrupted work

`PROGRESS.md` holds the active task's steps, next step and notes. It is loaded into every session and committed with the work, so a new session on the task branch continues where the last one stopped. Commit and push after every step: unpushed work is the only thing an interruption can lose.

Start with one task at a time. If parallel agents become worthwhile, give each its own git worktree and switch to one progress file per issue to avoid conflicts.

## Milestones instead of sprints

Sprints pace a team, and agents don't need that. The limit here is how much the human can review. So:

- A **milestone** is a small release with one demonstrable outcome, usually 5 to 10 issues. It has no fixed length.
- `/plan-milestone` drafts the issues; the human edits them and marks them `ready`.
- Keep at most two PRs waiting for review. When the limit is reached, agents respond to review comments instead of starting something new.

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
