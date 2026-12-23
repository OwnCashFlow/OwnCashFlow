# Retrospectives

What each milestone taught us about working with agents. Newest first. `docs/WORKFLOW.md` says how a retrospective runs.

## v0.2 Accounts (2026-12-23)

**Outcome:** goal met. All 12 issues closed, `0.2.0` published and tested by the maintainer behind a real reverse proxy. Building took about 5.5 hours, after design and planning the evening before.

**Rework**

- 10 of 15 merged PRs went through unchanged. The maintainer's input changed #36, #47, #50, #56 and #58.
- Nine of the ten PRs from #48 to #58, leaving out #49, report problems found by `/code-review`. The most serious was a session that could survive a password reset.
- No failed CI runs, compared with 8 in v0.1. The Maven cache from #32 probably helped.

**What didn't work**

- The v0.1 retrospective was never recorded and its changes never made, because the session ended before a PR existed. Several of its problems came back.
- The maintainer had to ask for decisions to be marked as accepted, and for the workflow files they added to be checked. Decision 43 missed its PR and needed another one.
- 7 of those ten PRs were over 400 changed lines, not counting generated files and shadcn/ui components.
- The deny rule for `git tag` also blocked listing tags.

**The maintainer's view:** reviews rely on the PR's description, the checks and follow-up questions, not on reading every line. Code for security and money deserves a closer look.

**Changes**

- The PR description is written as the main thing to review, and `/code-review` and tests have to cover what nobody reads line by line. For sign-in, permissions, household isolation and money, it names the code the maintainer should read.
- `/task` asks for decisions before the PR is ready, gives exact handoff steps and checks the human's commits.
- `/plan-milestone` splits issues that are likely to get too large and turns manual checks into issues.
- A milestone closes only after its retrospective is merged.
- The next milestone is designed after the release.

## v0.1 Walking skeleton (2026-12-22)

Recorded afterwards, from the session in which it was held.

**Outcome:** goal met. All 11 issues closed, `0.1.0` published for amd64 and ARM, in about 7 hours. Four of the issues were added along the way.

**Rework**

- 14 of the 17 PRs written by the agent were merged without changes by the maintainer. #15, #29 and #30 had something added or changed.
- `/code-review` led to fixes in all 8 larger PRs.
- 8 CI runs failed, none traced to a code bug. Five were failed downloads from Maven Central, two came from merging a CI job before the script it runs, and one wasn't traced.

**What didn't work**

- The maintainer had to ask three times to mark decisions as accepted, and four times how to do a manual step.
- Resetting `PROGRESS.md` was usually a commit of its own, which runs CI once more.

**The maintainer's view:** reviews weren't tedious and approving approaches works. The goal is to give agents as much freedom as possible.

**Changes:** none were made at the time. They are part of the v0.2 changes above.
