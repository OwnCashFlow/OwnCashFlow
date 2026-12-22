# Changelog

What changed in each release, newest first. Versions follow [semantic versioning](https://semver.org/).
"Upgrading" says whether you need a new `compose.yaml` or new settings.

## 0.1.0 (2026-12-22)

The first release. It proves that the app can be installed and that all its parts work together. You can't sign in or log spendings yet.

### Added

- A start page that shows the app version and the version of the database schema, or a clear message when the server is unavailable
- Setup with Docker Compose: three services, reachable only from your own machine by default
- Images for 64-bit Intel, AMD and ARM machines on Docker Hub: `owncashflow/backend` and `owncashflow/frontend`

### Upgrading

- **New installation:** follow the [setup steps](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.1.0/README.md#setup).
- **From the pre-release 0.1.0-rc.1:** remove `APP_VERSION=0.1.0-rc.1` from `.env`, download `compose.yaml` again, then run `docker compose pull` and `docker compose up --detach --wait`. There are no new required settings.
