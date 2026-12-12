# Authentication API

## Camper login

`POST /api/auth/camper/login` accepts a JSON body with two string fields.

| Field        | Value                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `identifier` | LG ID. Trim surrounding whitespace.                                                                                                          |
| `password`   | Date of birth as eight digits in `DDMMYYYY` format with a Buddhist Era year. Keep leading zeros. For example, 1 February 2550 is `01022550`. |

The shared contract lives in `src/lib/auth/types.ts` (`LoginRequest`, `CamperUser`, `ApiErrorCode`, `SessionResponse`). Update those types together with this document.

The JSON body is limited to 1,024 bytes. LG IDs are case-sensitive for both lookup and rate limiting.

On success, return `200 OK`, set the session cookie, and return a JSON body with `user`.

```json
{
  "user": {
    "role": "camper",
    "id": "3f741db2-1394-4a2b-a3c2-557531f231e8",
    "lgId": "LG-001",
    "firstName": null,
    "lastName": null,
    "nickname": null,
    "houseId": null
  }
}
```

The four display and house fields are nullable. The response body does not include the date of birth or session credentials. The server issues an opaque `lg_passport_session` HTTP-only cookie, Secure in production, with SameSite=Lax and Path=/. The database stores only the SHA-256 token hash, the linked Camper or Admin ID and the absolute expiry.

## Current session and logout

A Camper session expires 7 days after login. An Admin session expires 24 hours after login. Activity does not extend either expiry. Existing Camper sessions keep their original stored expiry.

- `GET /api/auth/me` returns `200` with `{ user }` for an active session. Camper users have the same shape as the login response above. An Admin user has `{ role: "admin", id, adminRole }`, where `adminRole` is `staff` or `super_admin`.
- `POST /api/auth/logout` deletes the server-side session, clears the cookie and returns `204`. Repeated logout requests also return `204`. A database failure returns `500` and still clears the browser cookie; the server-side row may remain valid until expiry, so a previously stolen token is not revoked in this failure case.
- A missing, invalid or revoked token returns `401 UNAUTHORIZED` on protected routes. A session with a stored expiry in the past returns `401 SESSION_EXPIRED` and clears the cookie. The cookie outlives the server session by seven days solely to deliver that signal; database expiry remains authoritative. After that grace period (or with older cookies), the browser sends no token and gets `UNAUTHORIZED`. Auth responses use `Cache-Control: no-store`.

Protected route handlers can use `requireAuth(request)`, `requireCamper(request)`, or `requireAdmin(request)`. Role-specific helpers return `403 FORBIDDEN` for a live session of the other role.

```ts
const auth = await requireAdmin(request);
if (!auth.ok) return auth.response;
const adminId = auth.user.id;
```

## Shared errors

Errors use `{ "error": { "code": "INVALID_CREDENTIALS" } }`. Clients should branch on `code`.

| Status | Code                  | Meaning                                                                                                                             |
| ------ | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 401    | `INVALID_CREDENTIALS` | Camper login input is invalid or does not match. Unknown LG IDs, missing dates of birth and mismatched dates use the same response. |
| 404    | `ACCOUNT_NOT_FOUND`   | Reserved for contexts where the caller may know whether the account exists. Never returned by Camper login.                         |
| 429    | `RATE_LIMITED`        | The login attempt limit for the IP or LG ID has been reached. Apply limits to both known and unknown LG IDs.                        |
| 413    | `PAYLOAD_TOO_LARGE`   | The JSON body exceeds 1,024 bytes.                                                                                                  |
| 401    | `UNAUTHORIZED`        | No valid session is available for a protected operation.                                                                            |
| 403    | `FORBIDDEN`           | The current user lacks the required role.                                                                                           |
| 401    | `SESSION_EXPIRED`     | The session has expired.                                                                                                            |
| 500    | `INTERNAL_ERROR`      | Authentication infrastructure is unavailable or misconfigured.                                                                      |

## Server setup

- Apply the Camper login and auth session migrations in the target environment. Import confirmed registration birthdays into `camper_login_credentials`, keyed by the Camper UUID and stored as Gregorian `YYYY-MM-DD` dates. A Camper without a credential row cannot sign in.
- Configure the server-only `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` variables.
- In production, set `AUTH_TRUSTED_IP_HEADER` to a header that trusted ingress overwrites with exactly one client IP on every request. Prevent direct access that bypasses ingress. Local development without this setting shares a loopback bucket.
- The database enforces 300 attempts per IP (IPv6 /64) per 15 minutes, 5 per (LG ID + IP prefix) per 15 minutes, and 20 per LG ID per 24 hours. Each eligible request consumes a slot, including successes. The daily cap limits distributed guessing but can still cause targeted lockout; it is not a substitute for a strong password. A daily rejection emits a warning without personal data; operators should monitor that event. A 429 response includes `Retry-After` in seconds.
- Each rate-limit RPC deletes up to 100 expired buckets and 100 sessions expired for more than 7 days, using `SKIP LOCKED`. This bounds cleanup work and needs no external scheduler. On an idle deployment, expired rows remain until the next login attempt.

## Credential import and local development

Import identities first, then a private CSV with `lg_id,birth_date`. Birth dates use eight digits `DDMMYYYY` with a Buddhist Era year, matching login input; preserve leading zeros. The importer reuses the login date validator and stores Gregorian dates. It validates the entire file and resolves case-sensitive LG IDs before writing, rejects duplicates/unknown IDs, and upserts by camper ID so reruns are safe. It prints row numbers and counts, never birth dates. Keep registration CSVs outside the repository.

```sh
node --env-file=.env.local scripts/seed-camper-credentials.ts campers-private.csv --dry-run
node --env-file=.env.local scripts/seed-camper-credentials.ts campers-private.csv
```

The default seed contains houses only. Synthetic credentials are in `supabase/seeds/local.sql`, excluded from `sql_paths` and guarded by `app.env=local`. A normal reset or `db push --include-seed` does not create a known login. To seed an explicitly selected local database, run the following in a local psql session after migrations and the house seed (never on a linked/hosted database):

```sql
BEGIN;
SET LOCAL app.env = 'local';
\i supabase/seeds/local.sql
COMMIT;
```

This creates the synthetic login `LG-LOCAL-001` / `01022550`. The opt-in is an operator guard, not proof of the server's location. SQL regression tests that reference this fixture need the explicit local seed first.

Run `pnpm test` with Node 24 to check credentials, IP normalization, body limits, imports and login responses. SQL regression checks live in `supabase/tests/login_limits.sql`; run them against an isolated local database after migrations. The SQL test rolls back its fixtures.

## Recovering a Camper daily lockout

The daily limit counts all eligible attempts, including successes, and can lock an LG ID for up to **24 hours** from its first attempt. We chose review option 2: an operator recovery path, retaining the online guessing cap. Increasing the shared-IP limit to 300 per 15 minutes supports larger NAT groups but does not eliminate deliberate lockout. More than 300 attempts from one IP prefix still receive 429; review venue capacity before launch.

After independently verifying the camper's identity, a staff operator with server credentials can clear only that account's daily bucket:

```sh
node --env-file=.env.local scripts/unlock-camper.ts LG-001
```

This is idempotent and case-sensitive. It does not reset other accounts, IP buckets, or the 5-per-ID/IP short-window limit; wait up to 15 minutes for that bucket or have the camper retry from a different trusted network. The script must not be exposed as a public endpoint. Investigate repeated lockouts; a continuing attacker can exhaust the daily quota again.

## Origin and session storage

This API supports same-origin browser requests only. Keep `NEXT_PUBLIC_API_URL` empty; the reverse proxy must serve the app and `/api/auth` on the same origin. Cross-origin CORS and cross-site cookies are not supported.

The table retains its existing name `camper_login_sessions` even though it now stores both roles. This deliberately preserves compatibility with the original migration, cleanup RPC and existing installations; `auth_session_one_identity` enforces exactly one identity. A future rename would need to update the cleanup function as well.

## Auth POST origin checks and replacement sessions

Both login endpoints and logout reject cross-origin requests with 403 FORBIDDEN before changing cookies, sessions or limiter state. Requests need a matching Origin or Sec-Fetch-Site: same-origin; conflicting headers and missing evidence are rejected. Non-browser integration clients must set the exact application Origin. Deploy the app so the request URL represents the public origin; trusted ingress must sanitize forwarded host/protocol headers.

After successful credential verification, login attempts to revoke the session represented by the incoming browser cookie before issuing a new one. Other-device sessions are unchanged. Revocation failure is logged without tokens or personal data and does not prevent the new login; the previous token can then survive until server expiry. Invalid login attempts do not revoke existing sessions.

Camper server-session lifetime remains **7 days**. On 12 December 2026, the requester confirmed that the PM requested seven days to cover the camp period. Admin lifetime remains 24 hours. Cookie grace does not extend authentication validity.
