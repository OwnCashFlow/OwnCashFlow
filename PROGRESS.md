# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #200 Record changes to accounts, and sign-ins
- **Branch:** feat/200-record-accounts-and-sign-ins
- **Updated:** 2026-12-28

## Steps

- [ ] Backend: record names, passwords, sign-ins and sign-outs
- [ ] Backend: record `reset-owner-password`, also without the new table
- [ ] Frontend: show the new actions in both languages
- [ ] Finish: documents, screenshots, `/code-review`, PR description

## Next step

Record names, passwords, sign-ins and sign-outs.

## Notes for the next session

- Spring Session already saves and ends sessions in the caller's transaction (`SessionConfiguration`). The record of a sign-in therefore shares its transaction, which is stricter than the design says. Correct the design and decision 69.
