# Retrospectives

What each milestone taught us about working with agents. Newest first. `docs/WORKFLOW.md` says how a retrospective runs.

## v0.9 Two-factor sign-in and metrics (2027-01-01)

**Outcome:** goal met. All 11 issues closed and `0.9.0` published. The maintainer tried a pre-release on a real Android phone, a PC and two servers, including the upgrade from `0.8.0`, a restore on the second server, going back, and the dashboard in their own Grafana. Of the authenticator apps, only Google Authenticator was tried, not two as planned. Again not tried on an iPhone. The features were opened and merged within about four hours on one day.

**Rework**

- No PR has a written review comment on GitHub, and the pre-release led to no changes in the code.
- `/code-review` led to fixes in five of the ten PRs for issues: #246, #250, #251, #252 and #257. The most serious was that wrong codes while setting up two-factor sign-in blocked a new start for 24 hours.
- Two CI runs failed, in #244 and #254, both because of the same test that fails by chance (#245). 14 CI runs were cancelled.

**What didn't work**

- #245 was known after the first feature PR but fixed only the next day, after all features. Until then it failed a second PR, and the steps for the pre-release had to warn about it.
- The issue with the manual checks (#243) was closed with two boxes unticked, one of them for the QR code with a real authenticator app. The release PR asked about it, but `0.9.0` was released without an answer on GitHub.
- #253 had about 530 changed lines without tests and generated files, much of it moved code, and didn't mention it. #252 had about 810 and said why it wasn't split.

**Did the v0.8 changes help?** Yes.

- "After merging" in the release PR (#259) was right, and the milestone was closed before this retrospective.
- No PR mentions a deliberate fault that was committed.

**The maintainer's view:** nothing was tedious or unclear, and nothing had to be explained twice. The amount of sign-in code to read was fine. Passwords in test setups should be allowed to be as short as possible.

**Changes**

- `/task` fixes a test that fails by chance before the next feature.
- `docs/WORKFLOW.md` says that open boxes in the manual checks are settled before the release PR is ready. This is a trial.
- `/task` sets `MIN_PASSWORD_LENGTH=1` in the setup steps for test instances.
- The check of the QR code with a real authenticator app moves to the pre-release of `v1.0`.

## v0.8 Backup and export (2026-12-31)

**Outcome:** goal met. All 7 issues closed and `0.8.0` published. The maintainer tried a pre-release on a real Android phone, a PC and two servers, including the upgrade from `0.7.0`, a restore on the second server and going back. A daily backup across a real night was checked separately (#230). Again not tried on an iPhone. The five features were merged between the evening of one day and the afternoon of the next.

**Rework**

- No PR has a written review comment on GitHub, and the pre-release led to no changes. The maintainer asked for a shorter Ukrainian text in the download dialog after #229 was marked ready.
- `/code-review` led to fixes in four of the six PRs for issues: #225, #227, #228 and #229. The most serious were backups that always failed in a shared folder with the sticky bit, and a file with a future date that could push out today's backup.
- No CI or release run failed. Four CI runs were cancelled.

**What didn't work**

- The release PR (#232) again told the maintainer to close the milestone after the retrospective. The sentence is the same as in #215, so it was probably copied from there. Correcting `docs/WORKFLOW.md` after `v0.7` was not enough.
- In #231, a deliberate fault in `deploy/backup.sh` was committed and pushed. The next commit removed it, and it never reached `main`.

**Did the v0.7 changes help?** Mostly.

- The export had a PR for the backend (#228) and one for the page (#229). No PR was over 500 changed lines without tests and generated files.
- GitHub linked all commits on the task branches to the app.
- The review of all tests (#231) removed 27 tests and made `scripts/check` faster: about 60 seconds instead of 73 to 80. The earlier clean-ups had made nothing faster.
- The steps for closing the milestone were wrong again, as described above.

**The maintainer's view:** nothing was tedious or unclear, and nothing had to be explained twice.

**Changes**

- `docs/WORKFLOW.md` has the exact text for "After merging" in a release PR.
- `docs/WORKFLOW.md` says to undo deliberate faults and check the diff before committing.
- `v0.9` stays two-factor sign-in and metrics.

## v0.7 Log of actions (2026-12-29)

**Outcome:** goal met. All 10 issues closed and `0.7.0` published. The maintainer tried a pre-release on a real Android phone, a PC and a server, including the upgrade from `0.6.0`. Again not tried on an iPhone. The seven features were merged between the evening of one day and noon of the next.

**Rework**

- No PR has a written review comment on GitHub. The pre-release led to one change, a clearer label for the button on the home page (#214).
- The maintainer asked for changes to #205 and #211 after they were marked ready: a clearer class name and a rule in `CLAUDE.md` in the first, decision 74 in the second.
- `/code-review` led to fixes in the code of three of the eight PRs for issues: #205, #208 and #212. A finding in #211 was settled with a note in the README. The most serious was a notice that could be confirmed for another member on a shared browser.
- No CI or release run failed. 15 CI runs were cancelled.

**What didn't work**

- #209 added about 930 lines without tests and generated files, over the limit of 500. Its description said that the backend part could have been a PR of its own, but kept it because nobody could try it without the page.
- The release PR (#215) told the maintainer to close the milestone after the retrospective, although the `v0.6` retrospective had changed that.
- One of the two machines had a placeholder as the author email in its git configuration, so GitHub didn't link the commits on the branches to the app.

**Did the v0.6 changes help?** Mostly.

- All eight PRs for issues were marked ready only after their checks were green.
- The filters of the log kept clicks made while results are loading from the start, with the code of `useChosenFilters()`.
- Closing the milestone right after the release didn't work, as described above.

**The maintainer's view:** it went fine. The late changes to #205 and #211 need no further rule.

**Changes**

- `/task` says that a backend part that its tests can prove gets a PR of its own.
- The release steps in `docs/WORKFLOW.md` include closing the milestone, and the release PR lists them.
- `docs/WORKFLOW.md` names the author email for commits.
- `v1.0` was too large for one milestone. Backup and export become `v0.8`, two-factor sign-in and metrics `v0.9`. The review of all tests is part of `v0.8`.

## v0.6 Income (2026-12-28)

**Outcome:** goal met. All 11 issues closed and `0.6.0` published. The maintainer tried a pre-release on a real Android phone and a PC and found nothing to fix. Again not tried on an iPhone. The ten issues with code took about four hours over two days, including reviews.

**Rework**

- No PR has a written review comment on GitHub, and the pre-release led to no changes.
- `/code-review` led to fixes in five of the ten PRs for issues: #185, #187, #189, #191 and #193. The most serious were entries at the end of a long list that could not be reached, and searched text that browsers sent on in the `Referer` header.
- Two CI runs failed. In #186, the renamed backend was pushed before the frontend that fits it. In #189, an end-to-end test had a race, which was fixed in the test. Ten CI runs were cancelled because a newer commit replaced them.

**What didn't work**

- Six of the ten PRs, #183, #185, #186, #187, #189 and #190, were marked ready before CI had finished. For #189 it then failed, and the fix dismissed an approval the maintainer had already given.
- #186 and #188 reset `PROGRESS.md` in a commit of its own, as in every milestone but `v0.2`. `/code-review` had left nothing to fix there, so there was no later commit with work to put it in.
- The milestone was closed before this retrospective, against the rule.

**Did the v0.5 changes help?** Yes.

- Every PR had all sections filled in, with what was tested and what `/code-review` found.
- Only #186 and #188 were over 500 changed lines without tests and generated files. Both said why they couldn't be split.
- The design had a clickable mock-up, and the pre-release led to no changes to the table, unlike in `v0.5`.
- Lost clicks before the results arrive were fixed in the analysis (#183, #191) and avoided in the list (#190). `/code-review` still found related cases in #187 and #193.

**The maintainer's view:** it went fine. Nothing was tedious or unclear, and nothing had to be explained twice.

**Changes**

- `/task` marks a PR ready only when its checks are green.
- `/task` no longer forbids a commit of its own for resetting `PROGRESS.md`. The rule was broken in most milestones, and breaking it costs only one more CI run.
- The milestone is closed after the release, without waiting for the retrospective.
- `CLAUDE.md` says that `useChosenFilters()` is for the list of entries too.

## v0.5 PC layout and quick entry (2026-12-26)

**Outcome:** goal met. All 9 issues closed and `0.5.0` published. The maintainer tried a pre-release on a real Android phone and a PC. Again not tried on an iPhone. The seven features were merged in just under two hours.

**Rework**

- Trying the pre-release led to four changes to the table of years (#166) and one wish (#165). The maintainer also asked for the year in every date of the list of spendings, in #156. No PR has a review comment on GitHub.
- `/code-review` led to fixes in six of the seven feature PRs, all except #157.
- Three PRs, #160, #161 and #163, had the same kind of mistake: a filter clicked just before something else was lost, because the next address was built before the first results had arrived. #161 and #163 fixed their cases. The rest is #162.
- No CI or release run failed. Seven CI runs were cancelled because a newer commit replaced them.

**What didn't work**

- #166 was marked ready with only the "Approach" section. It doesn't say what was tested or whether `/code-review` ran.
- #161 had about 770 changed lines without tests and generated files, over the limit of 500, and didn't mention it.
- The design showed the table only as a text sketch, so its problems were noticed in the pre-release.
- The test clean-up (#155) again made nothing faster: `scripts/check` took 57 seconds before and 58 after. It did replace a fixed wait, which isn't allowed, and closed one gap.
- GitHub flagged the account the agents used until then and hid its issues. Agents now work as a GitHub App. It cost two PRs (#145, #150), and four issues had to be created again.
- #157 reset `PROGRESS.md` in a commit of its own.

**Did the v0.4 changes help?** Mostly.

- All seven feature PRs gave steps to try in the app. They made reviewing the frontend a lot easier for the maintainer.
- The design checked its API against what is planned for later.
- `/code-review` reported no form that disagreed with the address after going back. The lost filters are a related mistake.

**The maintainer's view:** nothing was tedious or unclear, and nothing had to be explained twice.

**Changes**

- `/task` marks a PR ready only when every section of its description is filled in, also for a small fix.
- `/task` counts the changed lines. A PR over the limit is split or says why it can't be.
- `/design` adds a mock-up with realistic data for a new kind of screen.
- `CLAUDE.md` names the mistake with clicks before the results arrive.
- Milestones no longer end with a test clean-up. `/task` looks for duplicate tests in each PR, and all tests are still reviewed before `v1.0` and at least every fourth milestone.
- #162 and #164 go into `v0.6`.

## v0.4 Analysis (2026-12-25)

**Outcome:** goal met. All 13 issues closed, three of them added after planning, and `0.4.0` published. The maintainer tried a pre-release on a real Android phone and found no problems. Again not tried on an iPhone. The first ten issues, from the API paths to the logo, were merged within 2.5 hours.

**Rework**

- 13 of 16 merged PRs went through unchanged. The maintainer's input changed #93, #109 and #116: no limit on date ranges, the logo on the sign-in page too, and the same border fix on the home page.
- `/code-review` led to fixes in six of the eleven feature PRs: #110, #111, #114, #115, #117 and #118.
- Three of those fixes, in #114, #117 and #118, were for the same mistake: after going back or removing filters, a form or dialog still showed values that no longer matched the address.
- No CI or release run failed. 14 CI runs were cancelled because a newer commit replaced them.

**What didn't work**

- The merged design left the household out of the API paths, although several households are on the list for later. The maintainer raised it after planning. It cost a design change (#107) and an extra issue (#106), but came before the new endpoints were built.
- The test clean-up (#103) read every test and tried 32 deliberate faults, but removed only a few cases and made nothing measurably faster.
- #112 still reset `PROGRESS.md` in a commit of its own.

**Did the v0.3 changes help?** Yes.

- No feature PR was over 500 changed lines without tests, generated files and shadcn/ui components. The largest had about 450.
- Both pre-releases could be tagged without a PR for the version.
- The phone test kept its state in a comment on #102.
- Screenshots led to two fixes in #116, and #111 and #112 measured their queries with 100,000 invented spendings.

**The maintainer's view:** the milestone went fine. The backend code is clear to them, but they are not so confident reading frontend code. They want a full review of the tests once in a while.

**Closed from v0.3:** the slow saving of foreign spendings never came back. It may have been the network.

**Still open:** whether `v1.0` comes next. The maintainer first wants to discuss which features belong before it.

**Changes**

- `CLAUDE.md` names the mistake with forms and the address.
- For the frontend, PRs give steps to try in the app instead of code to read.
- The test clean-up covers the milestone's own tests. All tests are reviewed before `v1.0` and at least every fourth milestone.
- `/plan-milestone` plans no checks on a real iPhone, because the maintainer has none. The changelog says so.
- `/design` checks the API and the data model against what `docs/PRODUCT.md` lists for later.

## v0.3 Spendings (2026-12-24)

**Outcome:** goal met. All 11 issues closed, `0.3.0` published and tried by the maintainer on a real Android phone, but not on an iPhone. Building the nine features took about 4 hours, spread over two days.

**Rework**

- 10 of 14 merged PRs went through unchanged. The maintainer's input changed #63, #79, #83 and #84: the scope of the design, two Ukrainian texts, a note in the design, and how far back exchange rates are looked up.
- `/code-review` led to fixes in five of the nine feature PRs, #82, #83, #84, #86 and #87. The most serious was a form that could show CZK and save EUR.
- The maintainer found a query that read all spendings of a household, in #84. `/code-review` had not reported it.
- Two runs failed, neither because of a code bug: Docker Hub refused a download once, and `v0.3.0-rc.1` was tagged while the code still had version `0.2.0`.

**What didn't work**

- All nine feature PRs were over 400 changed lines, from 401 to 1,065, although `/plan-milestone` was told to split such issues. Without tests they had 242 to 740.
- Nothing said when the version moves on after a release, so the pre-release for the phone test needed a PR of its own (#89) and a second tag.
- #74 needed no code, so it had no branch or PR. When its session was interrupted, its state existed only in the agent's private notes.
- #86 and #87 changed pages without anyone looking at them at phone size before the merge. The earlier PRs with new pages had screenshots, except #80.
- #80 and #81 reset `PROGRESS.md` in a commit of its own, although `/task` says not to.

**Did the v0.2 changes help?** Mostly. Decisions were accepted before the merge, PRs named the code to read, handoff steps were exact, and the issue for the phone test led to #90. Splitting issues by size did not work.

**The maintainer's view:** they read the code for household isolation and found it correct. The real test comes when one person can belong to several households. The new size limit is fine.

**Still open:** saving a foreign spending took a few seconds now and then on the maintainer's server. It could not be reproduced. Open an issue if it returns.

**Changes**

- The size limit is now 500 changed lines without tests, because tests are about a third of a PR.
- The PR with the retrospective also sets the next version, so that a pre-release can be tagged at any time.
- `/task` keeps the state of an issue without code in a comment on the issue.
- `/task` asks for screenshots at phone size in both languages when a page changes, and for a check of how much data a new query reads.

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
