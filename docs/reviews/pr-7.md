# PR #7 review resolution

- Restacked onto revised #5; inherits main's Next 16.5.1 security fix, shared frontend types, the env/error conflict resolution and passing Supabase config formatting.
- Every valid request checks the fallback Auth account and confirms it has an email and is not an Admin before looking up the submitted student ID. Missing, email-less, privileged or unreadable fallback configuration fails uniformly, with automated checks that no student-ID lookup or password check occurs.
- Added a diagnostic warning for upstream Auth 429 after app limiting, plus `Retry-After: 60`. This implements the review's observability option; the hosted IP-forwarding setting itself has not been verified. Deployment must enable and verify it. No personal data or secrets are logged in this warning.
- Uses the shared limiter and error/no-store helper from #4/#5. IPv6 /64 is used only for app limiting; the full canonical IP is forwarded to Supabase.
- Retained the 5/student-ID/15-minute limiter as the review's explicitly permitted launch tradeoff. It counts successes too and can cause targeted lockout. This is documented, not silently treated as eliminated.
- Updated shared-error docs, `admins.student_id` schema/constraint docs and env format hints. Added a distinct `AdminLoginRequest` wire type for FE-03.
- Added tests for known/unknown credentials, fallback guards, response mapping, both rate-limit buckets, failure closure, session issuance and provisioning rollback (including ambiguous insert success and uncertain linkage). No new test dependency: uses Node 24's built-in runner and experimental module mocking.

## Merge sequence (not executed)

This PR remains based on #5 while its parent is open. After #5 is merged using Rebase and merge, fetch main, retarget this PR to main, and run `git rebase --onto origin/main <last-reviewed-PR5-head> <PR7-branch>`. Use the parent SHA recorded in the PR description, then rerun checks and push with an explicit force-with-lease. Do not merge into the retained parent branch.

## Validation

49 automated Node tests and TypeScript pass. SQL assertions cover Admin student-ID constraints, single-role sessions, role privileges, limiter reset/windows and cleanup in an isolated local PostgreSQL database. API tests mock Supabase; they do not verify the hosted Auth configuration. Clean-cache production build, lint (zero errors; existing local-tool warnings), full formatting and diff checks pass. All migrations also applied from scratch in a second isolated database with a minimal `auth.users` fixture, and the seed ran twice without duplicates. This validates the application SQL against real PostgreSQL, not the full hosted Auth deployment.

## Follow-up review (local changes)

- Selected the smallest proposed timing fix: known and unknown IDs both perform fallback validation, the second account lookup, and password verification. Tests assert the exact lookup sequence and equal call counts, not unreliable elapsed-time thresholds.
- No-email, failed and thrown account lookups continue with fallback verification and cannot create an app session. Tests verify 401 parity and rejection even if fallback verification succeeds.
- Applied #5's Origin guard and old-session retirement to Admin login, with tests proving rejected cross-origin and invalid-credential requests have no session side effects.
- Hosted forwarding remains a deployment verification item; no hosted settings were changed or claimed verified.

Follow-up validation: 75 Node tests, typecheck, clean production build, full format check and diff check pass. ESLint reports zero errors and four existing local-tool warnings. The Admin migration and both session/Admin and limiter SQL regression suites pass in isolated local PostgreSQL database `codex_review3_local_20261212`. API/Auth calls remain mocked in Node tests; hosted Auth and proxy forwarding were not exercised.
