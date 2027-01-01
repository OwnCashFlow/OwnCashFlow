# Product scope

## Problem

Planning spending requires a history that can be analysed. A Google Sheet did the job, but filling it in was a hassle, so receipts piled up and were thrown away unprocessed.

## MVP

Everything up to `v1.0`. `docs/WORKFLOW.md` says which milestone brings what.

- **Accounts:** sign-in with local users. No external identity provider.
  - On first start, when no users exist, the app creates the owner account with a random password and writes it to the log once. It must be changed at first sign-in.
  - The owner creates accounts for the other members.
  - Two-factor sign-in, which each member can turn on: a code from an authenticator app, or a one-time recovery code. The owner can turn it off for a member who lost both, and a command on the host does it for the owner.
  - The owner can deactivate and reactivate members and reset their passwords. A command on the host resets the owner's password.
  - A setting on the host changes how long passwords must be, 12 characters by default.
- **Household:** several members share one household and its data. One owner manages members and sees the log of actions; in everything else all members have equal rights.
- **Spendings:** fast, mobile-friendly manual entry, plus editing and deleting. Fields: amount, currency, date, category, the member who paid, note. The category may be missing if there is a note.
- **Income:** entered like a spending, with categories of its own and the member who received it. All members see it. No account balances and no transfers between accounts.
- **Refunds:** lower the spendings of their category and don't count as income.
- **Categories:** managed by the household.
- **Currencies:** a spending keeps its original currency and is converted to the household's base currency at a rate the user can enter.
- **Analysis:** filter by date range, category and member; totals and charts by category and over time, income and spendings with their difference, and a search in the notes. On a PC, a table of income, spendings and their difference by category, year and month, whose cells lead to their entries.
- **Export:** every member can download the entries as an Excel file, all of them or those that match the filters.
- **Log of actions:** a page where the owner sees who did what and when: changes to spendings, income, categories, members and accounts, and sign-ins. A change shows the old and new values, also of deleted entries, and members are told so once, at their first sign-in or, if they already have an account, the next time they open the app. Filters by member, kind of action and date. Entries are kept for good, and nobody can change or delete them in the app. On by default; a setting on the host turns it off.
- **Languages:** the user interface in Ukrainian and English. Error messages are English only for now.
- **Hosting:** a reference Docker Compose file. Commands to back up and restore all data, and daily backups, off by default. HTTPS comes from a separate reverse proxy, or from Caddy with an optional Compose file. Technical metrics for the user's own Prometheus and Grafana, including the rate of failed sign-ins, off by default, with a Grafana dashboard to import.

## Later, not in the MVP

- Translated error messages, and further languages
- **Telegram bot:** a menu that asks for a spending step by step and saves it only after a tap on Save. Members link their account with a one-time code. One-line messages, reports and warnings come later.
- **Receipts:** one receipt split into several categories, then photos and files read automatically, also from Telegram. Shop and items come from the receipt.
- **Entries to confirm:** what is read from a receipt or added by an AI counts only after a member has saved it. The app warns about likely duplicates.
- **MCP server:** lets an AI assistant read the household's data and suggest entries
- **Regular payments,** such as rent, subscriptions or salary, with a preview of what is due
- **Budgets:** limits per category with warnings, savings goals, forecasts from past data
- **Pivot table** with rows and columns of one's choice, saved reports and dashboards
- Tags across categories, and rules that choose a category automatically
- Invites by one-time link, later also by email
- Other messenger bots, and adapters that fetch data automatically from external systems
- Several households or projects on one instance. The data model allows for it from the start; the UI doesn't.
- Google sign-in (nice to have), optional and off by default
- Data import, such as CSV. No current need.

## Decided against

- **A shop field to fill in by hand.** Too much to enter was one reason why the spreadsheet was given up.

## Open questions

None at the moment.
