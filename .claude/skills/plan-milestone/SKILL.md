---
name: plan-milestone
description: Break a milestone or release into GitHub issues for this repo. Use when asked to plan a milestone, sprint or release, or to fill the backlog.
argument-hint: "[milestone]"
---

Milestone: $ARGUMENTS

1. Check that `docs/design/` has a merged design for this milestone. If not, suggest `/design` first and stop, unless the human wants to go without.
2. Read the design, `docs/PRODUCT.md`, `docs/CONSTITUTION.md`, `docs/DECISIONS.md`, the milestone list in `docs/WORKFLOW.md`, and the open issues.
3. List any open question or `Proposed` decision this milestone depends on, and ask the human to settle those first.
4. Draft 5 to 10 issues in the order they should be done. Each one is a vertical slice that fits in one session and one reviewable PR, with a goal, testable acceptance criteria, what is out of scope, and its dependencies. Split an issue that is likely to need more than 500 changed lines, not counting tests. The last issue is always test optimisation, as described in `docs/WORKFLOW.md`, which also says when it covers all tests. If the design asks for checks only the human can do, such as on a real phone, add an issue for them that has to be closed before the release. The human has an Android phone but no iPhone: plan no checks on a real iPhone, and have the changelog say that it was not tested.
5. Show the drafts and wait for approval.
6. After approval, create the milestone if it is missing and create the issues in order. Do not add the `ready` label: that is the human's decision.
