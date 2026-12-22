---
name: plan-milestone
description: Break a milestone or release into GitHub issues for this repo. Use when asked to plan a milestone, sprint or release, or to fill the backlog.
argument-hint: "[milestone]"
---

Milestone: $ARGUMENTS

1. Read `docs/PRODUCT.md`, `docs/CONSTITUTION.md`, `docs/DECISIONS.md`, the milestone list in `docs/WORKFLOW.md`, and the open issues.
2. List any open question or `Proposed` decision this milestone depends on, and ask the human to settle those first.
3. Draft 5 to 10 issues in the order they should be done. Each one is a vertical slice that fits in one session and one reviewable PR, with a goal, testable acceptance criteria, what is out of scope, and its dependencies. The last issue is always test optimisation, as described in `docs/WORKFLOW.md`.
4. Show the drafts and wait for approval.
5. After approval, create the milestone if it is missing and create the issues in order. Do not add the `ready` label: that is the human's decision.
