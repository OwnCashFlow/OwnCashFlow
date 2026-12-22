# Project constitution

These rules bind everyone working on the project, human or AI. When another document or an issue conflicts with this one, this one wins.
Agents may propose amendments in a dedicated PR; only the human maintainer accepts them.

## Goals

The project has two goals of equal weight:

1. A useful, private, self-hosted tool for tracking and analysing household spending.
2. Learning how to organise agentic development, and whether it can build and maintain a project like this.

## Principles

### 1. Data stays on the host
- All user data is stored and processed on the machine running the app.
- No telemetry, analytics, external fonts or CDNs. The app works without internet access.
- A feature that needs an external service is optional, off by default, and documents exactly what it sends.

### 2. Entering a spending is fast
- Hassle in data entry is the problem this project exists to solve. Logging a spending on a phone should take seconds.
- When a feature makes entry slower, the feature changes.

### 3. Financial data is correct
- Money uses exact decimal types with an explicit currency, never floating point.
- The original amount and currency are always kept. A converted amount is stored with the rate used, so later rate changes never rewrite history.
- Schema changes go through versioned migrations. A released migration is never edited.
- Users can export their data in an open format.

### 4. Secure by default
- Every endpoint requires authentication unless it is explicitly listed as public.
- The backend enforces authorisation. Household membership is checked on every access; the frontend is never trusted to do it.
- Passwords are hashed with a modern adaptive algorithm. Secrets come from the environment and never enter the repo.

### 5. Simple to host, simple to maintain
- `docker compose up` with a small `.env` file starts the full app.
- Prefer boring, well-documented technology and existing components over custom ones. A new dependency needs a reason in the PR.
- A Java developer should be able to take over the backend without the help of AI. Clear code beats clever code.
- Build for the current milestone. Keep future adapters possible, but don't build for them.

### 6. The API is the boundary
- The backend's HTTP API is documented with OpenAPI and is the only way to reach the data. Only the backend touches the database.
- The frontend is one client among several. Business rules belong in the backend so that future adapters get them too.

### 7. Agents build, a human decides
- Only the human merges to `main`, changes pipelines and publishes releases.
- Every change arrives as a PR small enough to review in one sitting, linked to an issue.
- Agents report honestly: what was tested, what wasn't, and what they are unsure of. Tests are never weakened or skipped to get a green build.
- Agents never work with real household data or a live instance.

## Definition of done

- The issue's acceptance criteria are met, and behaviour changes are covered by tests.
- The build and all tests pass in containers.
- Access to household data has a test proving that another household cannot reach it.
- Affected documents are updated.
- The PR explains what changed, how it was verified, and any known gaps.
