# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #236 Turn two-factor sign-in on and off: backend
- **Branch:** `feat/236-two-factor-backend`
- **Updated:** 2026-12-31

## Steps

- [x] The migration, the codes after RFC 6238 and the recovery codes
- [ ] The five endpoints with the log, their tests, the API client and the texts of the log
- [ ] Checks, `scripts/smoke`, `/code-review` and the PR description

## Next step

The endpoints, starting with a class for the check of the current password that `PasswordService` and the new service share.

## Notes for the next session

None. <!-- Failed attempts, open questions, anything not visible in the diff. -->
