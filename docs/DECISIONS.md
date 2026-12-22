# Decisions

Newest last. **Accepted** means the maintainer chose it. **Proposed** means an agent suggested it, and merging the PR that adds it does not accept it: the maintainer changes the status. To reverse a decision, add a new entry and mark the old one as superseded.

| # | Decision | Status | Why |
|---|---|---|---|
| 1 | Monorepo with separate modules for backend, frontend and future adapters | Accepted | One place for agents and humans to see the whole system |
| 2 | Backend: Java with Spring Boot. Database: PostgreSQL | Accepted | The maintainer is a professional Java developer and can take over if needed |
| 3 | Frontend: React, TypeScript, Tailwind, shadcn/ui, with a server part that is the browser's only point of contact | Accepted | Ready-made components; backend services stay inside the Docker network |
| 4 | Local authentication, no external identity provider in the MVP | Accepted | Keeps self-hosting simple |
| 5 | Tasks in GitHub Issues, releases as Milestones | Accepted | The maintainer can steer from anywhere |
| 6 | Builds and tests run in containers only | Accepted | Same environment for agents, humans and CI |
| 7 | Multiple currencies: store original amount and currency, the rate, and the amount in the household's base currency | Accepted | Reports need one currency; history must not shift when rates change |
| 8 | Next.js for the frontend and its server part | Accepted | Client and server part in one deployable; well supported by shadcn/ui |
| 9 | Maven for the backend build | Accepted | Conventional and explicit, so easy to review |
| 10 | Flyway for database migrations | Accepted | Plain SQL, standard with Spring Boot |
| 11 | Sign-in uses a server-side session in an `HttpOnly` cookie; adapters will later use revocable API tokens | Accepted | Sessions can be revoked at once and no token is exposed to browser scripts |
| 12 | OpenAPI description generated from the backend; TypeScript client generated from it | Accepted | Contract drift becomes a build error |
| 13 | Household data carries a `household_id` from the first migration | Accepted | Adding it later would mean migrating every table |
| 14 | First start creates the owner account with a random password written to the log; the owner creates all other accounts | Accepted | Works without email setup or default credentials |
| 15 | Two roles: one owner who manages members, and members with otherwise equal rights | Accepted | Enough for a household |
| 16 | The generated owner password is logged once and must be changed at first sign-in | Accepted | Logs are often kept or forwarded, so a password in them should stop working quickly |
| 17 | Java base package and Maven group ID: `io.github.owncashflow` | Accepted | Matches the GitHub organisation; needs no domain |
| 18 | Backend versions: Java 25, Spring Boot 4.2.1, Maven 3.10.3 | Accepted | Latest LTS and stable releases when the backend was scaffolded |

Adapter technology is left open until the first adapter is planned. Exact versions are chosen at scaffolding: the latest LTS release of Java and Node, and the latest stable release of the rest.
