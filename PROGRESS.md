# Progress

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #39
- **Branch:** `feat/39-limit-password-guessing`
- **Updated:** 2026-12-23

## Steps

- [ ] Backend: count failed sign-ins per username and answer 429; update the API description
- [ ] Frontend: the sign-in page says to try again later
- [ ] Try it in the running app

## Next step

Backend: add `SignInAttempts` and use it in `SessionController`.

## Notes for the next session

None. <!-- Failed attempts, open questions, anything not visible in the diff. -->
