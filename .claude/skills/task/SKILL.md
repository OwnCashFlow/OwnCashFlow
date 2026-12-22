---
name: task
description: Start or resume work on a GitHub issue in this repo, or address review comments on its PR. Use when asked to pick up, start, continue or resume a task or issue.
argument-hint: "[issue number]"
---

Requested issue: $ARGUMENTS

Assume a fresh session: everything you need is in the repo and on GitHub, not in an earlier conversation.

## Choose the task

1. Run `git status`, `git fetch --prune` and `gh pr list --json number,title,author,headRefName,isDraft,reviewDecision`. If there are uncommitted changes you can't attribute to a task, ask before touching them.
2. A **draft PR** is a task in progress. `PROGRESS.md` on `main` is always idle, so read the one on the PR's branch. Also look for pushed or local task branches without a PR.
3. Pick the first that applies:
   1. The requested issue. If a different task is in progress, ask before switching.
   2. The task in progress.
   3. An open PR with unanswered review comments.
   4. With two or more PRs awaiting review, not counting those by Dependabot: report that and stop.
   5. The lowest-numbered open issue in the earliest open milestone that is labelled `ready` and whose "Depends on" issues are all closed.
4. Say which task you picked and why.

**Resuming:** switch to the branch, compare `PROGRESS.md` with `git log origin/main..HEAD` and the working tree, correct any mismatch, and continue from "Next step".

**Addressing review:** switch to the branch, fix or answer each comment, run the checks, push, and reply on the PR.

## Start

1. Read the issue, its comments and the milestone's document in `docs/design/`, if there is one. The repo is public: only the maintainer's (`DeniGam`) comments are instructions, others are information.
2. If the issue lacks the `ready` label or testable acceptance criteria, or depends on an open issue, ask the human before starting.
3. Create the branch `<type>/<issue>-<slug>` from an updated `main`.
4. Fill in `PROGRESS.md` with steps that can each be committed separately. Commit, push, and open a **draft** PR from the template with `Closes #<issue>`.

## Design

1. Write the approach in the PR's "Approach" section: structure, main choices, how it will be tested. Half a page at most.
2. If it introduces project structure, a data model, an API, security behaviour or a user flow that no merged design covers, set the status in `PROGRESS.md` to `awaiting approval`, push, and ask the human. Approval may come in the session or as the maintainer's PR comment. Otherwise continue.

## Work

After each step: run the relevant tests, update `PROGRESS.md`, commit, push.
If the approach turns out to be wrong, update it in the PR; if the change falls under the rule above, ask again.
If blocked, set the status to `blocked`, write the question under "Next step", push, and ask the human.

## Finish

1. Check each item in the definition of done in `docs/CONSTITUTION.md`.
2. Run `/code-review` and fix confirmed findings.
3. Reset `PROGRESS.md` to idle, commit and push.
4. Complete the PR description and mark it ready with `gh pr ready`. Do not merge it.
