# PR #5 review resolution

- Restacked onto the revised #4 without merge commits. Server errors and session response types use the frontend wire contract, including `AuthUser` and `SessionResponse`.
- Cookie expiry now extends seven days beyond server expiry so `SESSION_EXPIRED` is observable; the guard clears that cookie. Server TTL is still exactly seven days for campers and one day for admins, with no sliding extension. Cleanup retains the matching grace period.
- Failed logout returns 500 and clears the browser cookie. The database row may survive until expiry when deletion fails; this remaining risk is documented.
- Kept the existing session table name deliberately, preserving deployed schema and cleanup RPC compatibility. The exactly-one-principal constraint continues to distinguish camper and admin sessions.
- Reused shared error/no-store helpers in Camper login. Documented same-origin-only API and empty `NEXT_PUBLIC_API_URL`.
- Added automated session, guard and endpoint tests covering missing/malformed/revoked tokens, exact expiry, both roles, cross-role 403s, DB failure, TTL/grace, hashing and failed/successful/repeated logout.

## Merge sequence (not executed)

Do not merge this PR into #4's branch. After #4 is merged using Rebase and merge, fetch main, retarget this PR to main, and rebase only its own commits with `git rebase --onto origin/main <last-reviewed-PR4-head> <PR5-branch>`. Use the parent SHA recorded in the PR description, not the original pre-review SHA. Run all checks again and push with an explicit force-with-lease. Then restack #7 onto this branch. GitHub will not do this automatically because parent branches are retained.

Validation: 26 Node tests, typecheck, lint (zero errors; existing local-tool warnings), full format check, diff check and clean-cache production build pass. The session migration and cleanup regression SQL pass in the isolated local PostgreSQL database.
