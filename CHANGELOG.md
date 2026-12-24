# Changelog

What changed in each release, newest first. Versions follow [semantic versioning](https://semver.org/).
"Upgrading" says whether you need a new `compose.yaml` or new settings.

## 0.3.0 (2026-12-24)

Spendings: everyone in the household logs them on their phone, in Ukrainian or English. There are no totals or charts yet.

### Added

- Adding a spending with its amount, date and payer, and a category, a note or both
- Spendings in foreign currencies, converted to the base currency at the rate you enter. The form suggests the last rate used for that currency
- The most recently entered spendings on the start page, and a list of all spendings by month
- Correcting and deleting spendings. Every member can change all spendings of the household
- Categories: 12 to start with, which every member can rename, archive and restore, and add to
- Ukrainian and English, chosen on the sign-in page or in the menu. Error messages and `/status` are only in English

### Changed

- The start page shows spendings instead of the greeting and the household's name

### Known limits

- Tried on a real Android phone, but not on a real iPhone
- There are no backup instructions yet. If you enter data you want to keep, back up the database yourself

### Upgrading

- **From 0.2.0:** no new `compose.yaml` and no new settings. If you set `APP_VERSION` in `.env`, change it to `0.3.0`. Then run `docker compose pull` and `docker compose up --detach --wait`.
- **From 0.1.0:** also download `compose.yaml` again, and read the upgrade notes of 0.2.0 below about the first sign-in and HTTPS.
- **Categories:** the update gives an existing household the 12 starter categories with English names, also if you use the app in Ukrainian. You can rename them.

## 0.2.0 (2026-12-23)

Accounts: everyone in the household signs in with their own. You can't log spendings yet.

### Added

- An owner account, created at the first start with a temporary password that is logged once
- Signing in and out. You stay signed in on a device until you haven't used it for 30 days
- Setup of the household with its name and base currency. The currency can't be changed later
- A member list, where the owner adds members, resets their passwords, and deactivates or reactivates them
- An account page to change your name and password
- A limit on guessing passwords: after 10 wrong ones within 15 minutes, further attempts have to wait
- A command on the host that [resets a lost owner password](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.2.0/README.md#lost-owner-password)
- Instructions for running the app [behind a reverse proxy](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.2.0/README.md#behind-a-reverse-proxy) with HTTPS

### Changed

- The app and schema versions moved from the start page to `/status`, which needs no sign-in

### Upgrading

- **From 0.1.0:** download [`compose.yaml`](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.2.0/README.md#updating) again. The old file still works, but its health check loads the start page instead of `/status`. There are no new settings. If you set `APP_VERSION` in `.env`, change it to `0.2.0`. Then run `docker compose pull` and `docker compose up --detach --wait`.
- **First sign-in:** the update creates the owner account. The username is `owner`, and `docker compose logs backend | grep "Temporary password"` shows the password.
- **If other devices can reach the app:** people now send passwords to it, so put it behind a reverse proxy with HTTPS.

## 0.1.0 (2026-12-22)

The first release. It proves that the app can be installed and that all its parts work together. You can't sign in or log spendings yet.

### Added

- A start page that shows the app version and the version of the database schema, or a clear message when the server is unavailable
- Setup with Docker Compose: three services, reachable only from your own machine by default
- Images for 64-bit Intel, AMD and ARM machines on Docker Hub: `owncashflow/backend` and `owncashflow/frontend`

### Upgrading

- **New installation:** follow the [setup steps](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.1.0/README.md#setup).
- **From the pre-release 0.1.0-rc.1:** remove `APP_VERSION=0.1.0-rc.1` from `.env`, download `compose.yaml` again, then run `docker compose pull` and `docker compose up --detach --wait`. There are no new required settings.
