# Changelog

What changed in each release, newest first. Versions follow [semantic versioning](https://semver.org/).
"Upgrading" says whether you need a new `compose.yaml` or `backup.sh`, or new settings.

## 0.9.0 (2027-01-01)

Two-factor sign-in and metrics: each member can protect their account with a code from an app on the phone. Whoever runs the server can connect their own Prometheus and Grafana.

**Back up the database before this update.** It changes the database, and going back to 0.8.0 is supported only with a backup from before the update.

### Added

- [Two-factor sign-in](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.9.0/README.md#two-factor-sign-in), which each member can turn on for themselves on the page "Account". At sign-in, the app then also asks for a 6-digit code from an authenticator app. Ten recovery codes, each for one use, replace the phone if it is lost
- Help for someone who [lost the phone and the recovery codes](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.9.0/README.md#lost-phone): the owner turns two-factor sign-in off for a member on the page "Members", and a command on the server does it for the owner
- The log shows when two-factor sign-in is turned on or off, when recovery codes are replaced and when someone signs in with one
- [Metrics for Prometheus](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.9.0/README.md#metrics), such as failed sign-ins, requests and errors. They contain no names, notes or amounts. They are off by default, and `METRICS_TOKEN` in `.env` turns them on. `METRICS_BIND_ADDRESS` and `METRICS_PORT` say where Prometheus reaches them
- A [Grafana dashboard](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.9.0/README.md#grafana-dashboard) to import, and two queries to start alerts from
- A setting, `MIN_PASSWORD_LENGTH`, that allows [shorter passwords on a test server](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.9.0/README.md#shorter-passwords-on-a-test-server). Without it, new passwords still need at least 12 characters

### Changed

- Signing in now needs JavaScript in the browser
- With the new `compose.yaml`, Docker reserves a port for the metrics. While they are off, it is a random one, by default reachable only from the server itself, and nothing answers there

### Known limits

- Tried on a real Android phone, but not on a real iPhone
- The codes depend on the time. If the clocks of the phone and the server differ by more than about 30 seconds, right codes are refused
- Backups contain the secrets behind the codes, and backups aren't encrypted. Whoever can read one can calculate the codes, but still needs the password to sign in
- The metrics use plain HTTP. Others on the same network could read the token and the metrics, so use a private network or a reverse proxy with HTTPS
- The metrics cover only the backend, not the frontend server or PostgreSQL. The app sends no alerts itself

### Upgrading

- **From 0.8.0:** follow the steps under [Updating](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.9.0/README.md#updating). Metrics and `MIN_PASSWORD_LENGTH` need the new `compose.yaml`. With the old one, everything else works, but these settings are ignored without a message. Downloading replaces `compose.yaml`, including any changes you made to it. `backup.sh` hasn't changed. All new settings are optional. If you set `APP_VERSION` in `.env`, change it to `0.9.0` after the backup. The database is updated at the start, all entries are kept, and two-factor sign-in is off for everyone. Reload pages that were open during the update.
- **From 0.7.0:** the same steps, but download both files, `compose.yaml` and `backup.sh`, first, because the backup before the update already needs them.
- **From 0.6.0:** the same as from 0.7.0. Also read the notes of 0.7.0 below: it turns the log of actions on, unless you set `ACTION_LOG=off` before you start the new version.
- **From 0.5.0, 0.4.0 or 0.3.0:** the same as from 0.6.0. Also read the upgrade notes of 0.6.0 below about the categories for income.
- **From 0.2.0:** the same as from 0.6.0. Also read the upgrade notes of 0.6.0 and 0.3.0 below about the categories.
- **From 0.1.0:** the same as from 0.6.0. Also read the upgrade notes of 0.6.0 and 0.3.0 below about the categories, and those of 0.2.0 about the first sign-in and HTTPS.

## 0.8.0 (2026-12-31)

Backup and export: whoever runs the server saves and restores all data with a command and can get a backup every day. Every member can download the entries as an Excel file.

**Download both files, the new `compose.yaml` and `backup.sh`, for this update.** Without them the app runs, but can't make or restore backups.

### Added

- A command that [saves a backup](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.8.0/README.md#backups) of all data in one file, also while the app is running
- A command that [restores a backup](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.8.0/README.md#restoring-a-backup), also on a new server. It saves the present data first. The log shows that a backup was restored
- [Daily backups](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.8.0/README.md#daily-backups). They are off by default. `DAILY_BACKUPS=30` in `.env` turns them on and keeps the newest 30
- A setting, `BACKUP_DIR`, for the folder of the backups. By default it is `backups`, next to `compose.yaml`
- "Download" on the page "Entries", for every member. It saves the entries that match the period, filters and search, or all entries of the household, as an Excel file (`.xlsx`)

### Known limits

- Tried on a real Android phone, but not on a real iPhone. There, the browser may show the downloaded file or ask before saving it
- Backups aren't encrypted, and they are on the same disk as the app. Copy them to another disk or machine, with a tool that encrypts them
- The app doesn't show when a daily backup fails. `docker compose ps` does: the service `backup` is then "unhealthy"
- Downloads aren't recorded in the log
- The app can't import entries from a file
- After you go back to 0.7.0 by restoring a backup, its page "Log" fails, because that version doesn't know the action "Backup restored". To avoid that, set `ACTION_LOG=off` before you restore

### Upgrading

- **From 0.7.0:** follow the steps under [Updating](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.8.0/README.md#updating), but download both files first, because the backup before the update already needs them. Downloading replaces `compose.yaml`, including any changes you made to it. If you set `APP_VERSION` in `.env`, change it to `0.8.0` after the backup. No new settings are required, and this update doesn't change the database. Reload pages that were open during the update.
- **From 0.6.0:** the same steps. The update changes the database. Also read the notes of 0.7.0 below: it turns the log of actions on, unless you set `ACTION_LOG=off` before you start the new version.
- **From 0.5.0, 0.4.0 or 0.3.0:** the same as from 0.6.0. Also read the upgrade notes of 0.6.0 below about the categories for income.
- **From 0.2.0:** the same as from 0.6.0. Also read the upgrade notes of 0.6.0 and 0.3.0 below about the categories.
- **From 0.1.0:** the same as from 0.6.0. Also read the upgrade notes of 0.6.0 and 0.3.0 below about the categories, and those of 0.2.0 about the first sign-in and HTTPS.

## 0.7.0 (2026-12-29)

Log of actions: the owner of the household sees who did what in the app and when, with the old and new values.

**This update turns the log on.** If you don't want it, download the new `compose.yaml` and set `ACTION_LOG=off` in `.env` **before** you start the new version. With the old `compose.yaml`, the setting has no effect and the log is on.

**Back up the database before this update.** It changes the database, and going back to 0.6.0 without a backup is not supported.

### Added

- A page "Log", only for the owner. It shows changes to entries, categories, the household, members and accounts, and when people sign in and out. Deleted entries stay readable there. Passwords are never recorded
- Filters in the log by kind of action, member and date
- A notice about the log, which every member has to confirm once before they go on using the app. The owner gets one too
- A setting, `ACTION_LOG`, that [turns the log off](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.7.0/README.md#log-of-actions). The log shows when it was turned off and on

### Changed

- The button "Add spending" on the start page is now called "Add entry", because it also leads to refunds and income
- If an action can't be recorded while the log is on, it isn't carried out either. This includes signing in and out

### Known limits

- Tried on a real Android phone, but not on a real iPhone
- The log begins with this update. Earlier actions can't be shown
- Actions are kept for good, and nobody can delete them in the app. Whoever has access to the database can change them
- The log shows accounts, not people. If two people share a device that stays signed in, it can't tell them apart
- A new member's first sign-in is recorded before they see the notice. So is an entry saved from a form that was open during the update
- There are no backup instructions yet. If you enter data you want to keep, back up the database yourself

### Upgrading

- **From 0.6.0:** back up the database first, because going back to 0.6.0 is supported only with a backup from before the update. To keep the log on, you need no new `compose.yaml` and no new settings, but [download the new file](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.7.0/README.md#updating) anyway if you may want to turn the log off later. To start with the log off, download it and add `ACTION_LOG=off` to `.env` now. If you set `APP_VERSION` in `.env`, change it to `0.7.0`. Then run `docker compose pull` and `docker compose up --detach --wait`. The database is updated at the start, and all entries are kept. Reload pages that were open during the update.
- **From 0.5.0, 0.4.0 or 0.3.0:** the same steps. Also read the upgrade notes of 0.6.0 below about the categories for income.
- **From 0.2.0:** the same steps. Also read the upgrade notes of 0.6.0 and 0.3.0 below about the categories.
- **From 0.1.0:** the same steps, but download `compose.yaml` again in any case. Also read the upgrade notes of 0.6.0 and 0.3.0 below about the categories, and those of 0.2.0 about the first sign-in and HTTPS.

## 0.6.0 (2026-12-28)

Income: everyone in the household also records income and refunds, sees what is left of the income in a month or year, and finds an old entry by its note.

**Back up the database before this update.** It changes the database, and 0.5.0 can't run on the changed one.

### Added

- Income and refunds, entered in the same form as spendings. "Spending, Refund, Income" is on top and starts with Spending. A refund lowers the spendings of its category
- Categories for income. There are six to start with, such as Salary, and every member can manage them like the others
- Income, spendings and their difference above the list of entries and in the analysis
- A choice between spendings and income in the analysis, for the categories and the chart. The list of entries can show all, only spendings or only income
- Income and the difference in the table of years
- A search in the notes, on the page "Entries". It covers all dates and ignores upper and lower case

### Changed

- The page "Spendings" is now called "Entries" and has a new address, `/entries`. Bookmarks to `/spendings` no longer work
- "Last added" on the start page also shows income and refunds, with a plus sign
- Totals of spendings are now spendings minus refunds, so a category with more refunds than spendings has a negative amount
- In the API, `/spendings` is now `/entries`, and requests and responses have changed. This matters only if you call the API yourself

### Fixed

- In the analysis, a filter and a period clicked quickly one after the other both count
- The table of years keeps its sideways scroll when you open a sum and go back

### Known limits

- Tried on a real Android phone, but not on a real iPhone. There, the keyboard may stay closed after "Save and add another" until you tap the amount
- The difference is not the balance of an account. It ignores savings and money from before the first entry
- The kind of a category can't be changed. If you add one for income by mistake, archive it and add it again for spendings
- The text you search for is part of the page's address, so it stays in the history of the browser and can appear in the log of a [reverse proxy](https://github.com/OwnCashFlow/OwnCashFlow/blob/v0.6.0/README.md#behind-a-reverse-proxy)
- After you correct an entry, the list shows the whole month of that entry, without the search, the filters or the range you came from
- There are no backup instructions yet. If you enter data you want to keep, back up the database yourself

### Upgrading

- **From 0.5.0:** back up the database first, because going back to 0.5.0 is possible only with a backup from before the update. There is no new `compose.yaml` and there are no new settings. If you set `APP_VERSION` in `.env`, change it to `0.6.0`. Then run `docker compose pull` and `docker compose up --detach --wait`. The database is updated at the start, and all entries are kept. Reload pages that were open during the update.
- **From 0.4.0 or 0.3.0:** the same steps.
- **From 0.2.0:** the same steps. Also read the upgrade notes of 0.3.0 below about the categories.
- **From 0.1.0:** also download `compose.yaml` again, and read the upgrade notes of 0.2.0 below about the first sign-in and HTTPS.
- **Categories for income:** an existing household gets them in Ukrainian if one of its categories has a Ukrainian letter in its name, otherwise in English. You can rename them.

## 0.5.0 (2026-12-26)

PC layout and quick entry: the analysis uses a wide screen and compares years in a table, and several spendings in a row are quick to add.

### Added

- A table of categories by year, under Analysis, "Table", on a PC. A click on a year opens its months, and a click on a sum opens the spendings behind it
- "Save and add another" when adding a spending. It keeps the date, currency, rate, payer and category for the next one
- A search by code or name in the list of currencies
- A choice of the language of the first categories, Ukrainian or English, during setup. Before, they always had the language of the page

### Changed

In windows at least 1024 pixels wide:

- The header has links to all pages. The menu button keeps Account, Language and Sign out
- The spendings are a table. A click anywhere in a row opens the entry
- The filters of the analysis are always visible beside the results and apply at once, and the two charts are next to each other

On a phone, these pages look as before.

### Known limits

- Tried on a real Android phone, but not on a real iPhone. There, the keyboard may stay closed after "Save and add another" until you tap the amount
- With a year open, the table often doesn't fit the window and scrolls sideways. After you open a sum and go back, it is scrolled to the left again
- If you click a filter of the analysis and change the period before the results arrive, the filter can get lost. Click it again
- After you correct a spending, the list shows the whole month of that spending, without the filters or the range you came from
- There are no backup instructions yet. If you enter data you want to keep, back up the database yourself

### Upgrading

- **From 0.4.0:** no new `compose.yaml`, no new settings and no change to the database. If you set `APP_VERSION` in `.env`, change it to `0.5.0`. Then run `docker compose pull` and `docker compose up --detach --wait`. Reload pages that were open during the update.
- **From 0.3.0:** the same steps.
- **From 0.2.0:** the same steps. Also read the upgrade notes of 0.3.0 below about the categories.
- **From 0.1.0:** also download `compose.yaml` again, and read the upgrade notes of 0.2.0 below about the first sign-in and HTTPS.

## 0.4.0 (2026-12-25)

Analysis: everyone in the household sees where the money went, by category and over time.

### Added

- An analysis page, in the menu after Spendings, with the total and the number of spendings of a month, a year or any other range of dates
- Spending by category, largest first, with amounts and percentages. A tap on a category opens the spendings behind it
- Spending over time as a chart by day, month or year, depending on the length of the period. A tap on a column shows its date and amount
- Filters by category and by the member who paid, several at once. They also offer archived categories and inactive members
- The total and the number of spendings above the list of spendings
- The logo in the app, in the browser tab and as the icon on an iPhone's home screen. In the header it leads to the start page

### Changed

- The list of spendings can also show a year or any range of dates, when you open it from the analysis. It shows the newest 200 entries first, and "Show more" adds others
- The paths of the API contain the household's ID, and the old paths are gone. This matters only if you call the API yourself

### Known limits

- Tried on a real Android phone, but not on a real iPhone
- After you correct a spending, the list shows the whole month of that spending, without the filters or the range you came from
- There are no backup instructions yet. If you enter data you want to keep, back up the database yourself

### Upgrading

- **From 0.3.0:** no new `compose.yaml`, no new settings and no change to the database. If you set `APP_VERSION` in `.env`, change it to `0.4.0`. Then run `docker compose pull` and `docker compose up --detach --wait`. Reload pages that were open during the update.
- **From 0.2.0:** the same steps. Also read the upgrade notes of 0.3.0 below about the categories.
- **From 0.1.0:** also download `compose.yaml` again, and read the upgrade notes of 0.2.0 below about the first sign-in and HTTPS.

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
