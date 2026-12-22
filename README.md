# OwnCashFlow

A self-hosted app for tracking and analysing your household's spending. Your data stays on your own machine.

> **Status:** early development. There is nothing to install yet.

## Planned for the first version

- Fast manual entry of spendings, comfortable on a phone
- Shared use by several household members
- Multiple currencies, converted to one base currency
- Filters, totals and charts by date, category and member
- Setup with Docker Compose

See the [product scope](docs/PRODUCT.md) for details and later ideas.

## How it is built

Java and Spring Boot, React and TypeScript, PostgreSQL. The code is written mainly by AI agents and reviewed by a human; see the [AI use disclosure](AI_DISCLOSURE.md).

- [Constitution](docs/CONSTITUTION.md): the project's principles
- [Workflow](docs/WORKFLOW.md): how tasks and releases are organised
- [Repo map](docs/REPO_MAP.md): where things live
- [Decisions](docs/DECISIONS.md): technical choices and their reasons

## Development workflow

Agents design and write, a human approves and merges. The commands below are [Claude Code](https://claude.com/claude-code) skills included in this repo.

**For each milestone**

1. `/design v0.2` writes a design document: screens, data model, API, security. Merging its PR approves it.
2. `/plan-milestone v0.2` drafts the issues. The human approves them and adds the `ready` label.
3. When the issues are done: test optimisation, release, short retrospective.

Start designing the next milestone when about two issues of the current one are left.

**Day to day**

1. Review the waiting PR: merge it or comment. After commenting, run `/task` in a new session to address the comments.
2. Open a new session and run `/task`. It resumes interrupted work or takes the next ready issue.
3. Read the approach in the draft PR and approve or correct it when asked.
4. Let the agent work until it finishes or is blocked.
5. Save new ideas as issues without the `ready` label.

The [workflow document](docs/WORKFLOW.md) has the details and the reasons.

## License

[AGPL-3.0](LICENSE)
