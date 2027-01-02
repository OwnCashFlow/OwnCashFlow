<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/svg/logo-dark.svg">
    <img src="docs/logo/svg/logo-light.svg" alt="OwnCashFlow" width="356" height="48">
  </picture>
</h1>

A self-hosted app for tracking and analysing your household's spending. Your data stays on your own machine.

> **Status:** early development. You can log spendings, income and refunds, and see what is left of the income in a month or year. Totals and charts show both by date, category and member. On a PC, a table compares years. The owner of the household sees in a log who did what. One command [saves a backup](docs/HOSTING.md#backups), and another one restores it. One setting gives a backup every day.

## Planned for version 1.0

- Fast manual entry of spendings, comfortable on a phone
- Shared use by several household members
- Multiple currencies, converted to one base currency
- Filters, totals and charts by date, category and member
- Setup with Docker Compose

See the [product scope](docs/PRODUCT.md) for details and later ideas.

## Setup

You need Docker Engine 25 or newer with the Compose plugin, on a 64-bit Intel, AMD or ARM machine.

1. Create a folder and download the three files you need:

   ```sh
   mkdir owncashflow
   cd owncashflow
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/compose.yaml
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/backup.sh
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/.env.example
   cp -i .env.example .env
   ```

2. Create a password with `openssl rand -hex 32` and enter it in `.env` as `DB_PASSWORD`. The file also explains the optional settings.
3. Start the app:

   ```sh
   docker compose up --detach --wait
   ```

4. Open <http://localhost:3000> and sign in. The username is `owner`, and this shows the password, which is logged only once, at the first start:

   ```sh
   docker compose logs backend | grep "Temporary password"
   ```

By default the app is reachable only from the machine it runs on. The hosting guide says [how to use it from other devices](docs/HOSTING.md#which-way-of-access-fits), and has a [checklist](docs/HOSTING.md#checklist) to go through before you enter real data.

The [hosting guide](docs/HOSTING.md) also covers all settings, accounts, backups, updates, moving to another machine and what to do when something doesn't work.

### Building from the code

For contributors, with Git installed. The first build takes a few minutes and downloads the build tools.

```sh
git clone https://github.com/OwnCashFlow/OwnCashFlow.git
cd OwnCashFlow/deploy
cp -i .env.example .env
```

Set `DB_PASSWORD` in `.env` and add the line `COMPOSE_FILE=compose.yaml:compose.build.yaml`. All `docker compose` commands in this folder then use the build, which has its own database, separate from an installed app. If both run on one machine, also set another `PORT`.

```sh
docker compose up --detach --build --wait
```

## How it is built

Java and Spring Boot, React and TypeScript, PostgreSQL. The code is written mainly by AI agents and reviewed by a human; see the [AI use disclosure](AI_DISCLOSURE.md).

- [Constitution](docs/CONSTITUTION.md): the project's principles
- [Workflow](docs/WORKFLOW.md): how tasks and releases are organised
- [Repo map](docs/REPO_MAP.md): where things live
- [Decisions](docs/DECISIONS.md): technical choices and their reasons

## Development workflow

Agents design and write, a human approves and merges. The commands below are [Claude Code](https://claude.com/claude-code) skills included in this repo.

**For each milestone**

1. `/design v0.3` writes a design document: screens, data model, API, security. Merging its PR approves it.
2. `/plan-milestone v0.3` drafts the issues. The human approves them and adds the `ready` label.
3. When the issues are done: manual checks, release, short retrospective. Then the next milestone starts.

**Day to day**

1. Review the waiting PR: merge it or comment. After commenting, run `/task` in a new session to address the comments.
2. Open a new session and run `/task`. It resumes interrupted work or takes the next ready issue.
3. Read the approach in the draft PR and approve or correct it when asked.
4. Let the agent work until it finishes or is blocked.
5. Save new ideas as issues without the `ready` label.

The [workflow document](docs/WORKFLOW.md) has the details and the reasons.

## License

[AGPL-3.0](LICENSE)
