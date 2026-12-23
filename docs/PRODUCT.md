# Product scope

## Problem

Planning spending requires a history that can be analysed. A Google Sheet did the job, but filling it in was a hassle, so receipts piled up and were thrown away unprocessed.

## MVP

- **Accounts:** sign-in with local users. No external identity provider.
  - On first start, when no users exist, the app creates the owner account with a random password and writes it to the log once. It must be changed at first sign-in.
  - The owner creates accounts for the other members.
  - The owner can deactivate and reactivate members and reset their passwords. A command on the host resets the owner's password.
- **Household:** several members share one household and its data. One owner manages members; in everything else all members have equal rights.
- **Spendings:** only spending, not income. Fast, mobile-friendly manual entry, plus editing and deleting. Fields: amount, currency, date, category, the member who paid, note. The category may be missing if there is a note.
- **Categories:** managed by the household.
- **Currencies:** a spending keeps its original currency and is converted to the household's base currency at a rate the user can enter.
- **Analysis:** filter by date range, category and member; totals and charts by category and over time.
- **Languages:** the user interface in Ukrainian and English. Error messages are English only for now.
- **Hosting:** a reference Docker Compose file with backup and restore instructions. HTTPS comes from a separate reverse proxy.

## Later, not in the MVP

- Translated error messages, and further languages
- Income tracking alongside spending. This is a definite goal, so avoid designs that rule it out.
- Planning: budgets, forecasts extrapolated from past data, and regular payments such as subscriptions
- Invite links with a limited lifetime
- Receipt photos, with or without text recognition
- Telegram and other messenger bots
- Adapters that fetch data automatically from external systems
- Several households or projects on one instance. The data model allows for it from the start; the UI doesn't.
- Google sign-in (nice to have), optional and off by default
- Data import, such as CSV. No current need.

## Open questions

None at the moment.
