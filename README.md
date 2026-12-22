# OwnCashFlow

A self-hosted app for tracking and analysing your household's spending. Your data stays on your own machine.

> **Status:** early development. You can start the app, but it only shows a status page so far.

## Planned for the first version

- Fast manual entry of spendings, comfortable on a phone
- Shared use by several household members
- Multiple currencies, converted to one base currency
- Filters, totals and charts by date, category and member
- Setup with Docker Compose

See the [product scope](docs/PRODUCT.md) for details and later ideas.

## Setup

You need Docker Engine 25 or newer with the Compose plugin, on a 64-bit Intel, AMD or ARM machine.

1. Create a folder and download the two files you need:

   ```sh
   mkdir owncashflow
   cd owncashflow
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/main/deploy/compose.yaml
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/main/deploy/.env.example
   cp -n .env.example .env
   ```

2. Create a password with `openssl rand -hex 32` and enter it in `.env` as `DB_PASSWORD`. The file also explains the optional settings. Until version 0.1.0 is released, also set `APP_VERSION=0.1.0-rc.1` there.
3. Start the app:

   ```sh
   docker compose up --detach --wait
   ```

4. Open <http://localhost:3000>. The page shows the app version and the schema version.

By default the app is reachable only from the machine it runs on. It has no encryption of its own yet, so think twice before changing that.

Run these in the same folder:

| Command | Effect |
|---|---|
| `docker compose logs` | Shows what the services report |
| `docker compose down` | Stops the app and keeps your data |
| `docker compose down --volumes` | Stops the app and **deletes all data** |

If the very first start is interrupted, the database can be left incomplete: the app doesn't start, and `docker compose logs database` says that the database "owncashflow" does not exist. There is no data to lose at that point, so run `docker compose down --volumes` and start again.

### Updating

1. Read the [release notes](https://github.com/OwnCashFlow/OwnCashFlow/releases). They say when you need new settings or a new `compose.yaml`. This replaces the file, including any changes you made to it:

   ```sh
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/main/deploy/compose.yaml
   ```

2. If you set `APP_VERSION` in `.env`, change it to the new version. Otherwise you get the newest stable one.
3. Run in the folder with `compose.yaml`:

   ```sh
   docker compose pull
   docker compose up --detach --wait
   ```

An update can change the database, so going back to an older version is not supported.

### Building from the code

For contributors, with Git installed. The first build takes a few minutes and downloads the build tools.

```sh
git clone https://github.com/OwnCashFlow/OwnCashFlow.git
cd OwnCashFlow/deploy
cp -n .env.example .env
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
