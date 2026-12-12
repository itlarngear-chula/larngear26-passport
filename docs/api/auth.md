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

## Admin login

`POST /api/auth/admin/login` accepts JSON with `identifier` (student ID as a string of digits, preserving leading zeros) and `password` (the Admin account password). The body limit is 1,024 bytes.

Successful requests return `200` with `{ "user": { "role": "admin", "id": "<admin UUID>", "adminRole": "staff" } }` and the same HTTP-only session cookie as Camper login. The session expires 24 hours after login. An unknown student ID, a non-Admin account and a wrong password return the same `401 INVALID_CREDENTIALS`. The endpoint applies separate Admin attempt limits of 30 per IP (IPv6 /64) and 5 per student ID per 15 minutes. These count all eligible attempts; targeted student-ID lockout remains a known launch tradeoff, as noted in the review. `AdminLoginRequest` defines the student-ID/password wire contract separately from Camper `LoginRequest`.

The backend resolves the student ID through `admins.student_id` and verifies the password through Supabase Auth. Unknown IDs use a dedicated non-Admin Auth account for the password check and can never create an app session. Email is only used internally. Every valid login request verifies that the fallback exists, has an email and is absent from `admins` before looking up the supplied student ID. Invalid fallback configuration fails uniformly with `500`, rather than revealing account existence.

Set `SUPABASE_AUTH_SECRET_KEY` to a server-only `sb_secret_` key. In the hosted project, enable **Authentication → Rate Limits → Enable IP address forwarding** so Auth uses the trusted end-user IP sent in `Sb-Forwarded-For`. Supabase Local can use the `SECRET_KEY` reported by its CLI. Sending the header alone does not enable forwarding in the Auth service. This setting has not been verified on the hosted project by this code change. If Auth returns 429 after the app limiter allows a request, the route emits a warning without personal data and returns `Retry-After: 60` (a suggested retry delay, not a guarantee that the upstream limit has reset). Monitor this warning and verify forwarding before deployment.

### Provision Admin accounts

Apply the Admin student ID migration and disable public sign-up in the target Supabase project's Auth settings. Supabase Local sets `auth.enable_signup` to false. An operator with the server credentials provisions accounts using Node 24:

```sh
node --env-file=.env.local scripts/create-admin.ts --create-login-fallback <dedicated-email>
```

Run this once per environment using a dedicated address controlled by the team. The script generates a random password and does not print it. Set the returned `ADMIN_LOGIN_FALLBACK_USER_ID` in the server environment and keep this Auth user out of `admins`.

```sh
node --env-file=.env.local scripts/create-admin.ts <student-id> <email> [staff|super_admin]
```

Supply `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `LG_ADMIN_PASSWORD` through the operator's environment or a private local env file. Remove the initial password from the environment or file after provisioning. The password must have at least 12 characters and fit in 72 UTF-8 bytes. Use a verified email belonging to the intended Admin. The default role is `staff`. The script creates new accounts only. Existing Admin rows retain their current linkage and need an operator to set `student_id` before they can use this endpoint.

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

| Status | Code                  | Meaning                                                                                                              |
| ------ | --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 401    | `INVALID_CREDENTIALS` | Camper or Admin credentials are invalid. Unknown IDs and incorrect credentials use the same response.                |
| 404    | `ACCOUNT_NOT_FOUND`   | Reserved for contexts where the caller may know whether the account exists. Never returned by Camper or Admin login. |
| 429    | `RATE_LIMITED`        | The IP, LG ID or Admin student ID limit has been reached, or Supabase Auth throttled the request.                    |
| 413    | `PAYLOAD_TOO_LARGE`   | The JSON body exceeds 1,024 bytes.                                                                                   |
| 401    | `UNAUTHORIZED`        | No valid session is available for a protected operation.                                                             |
| 403    | `FORBIDDEN`           | The current user lacks the required role.                                                                            |
| 401    | `SESSION_EXPIRED`     | The session has expired.                                                                                             |
| 500    | `INTERNAL_ERROR`      | Authentication infrastructure is unavailable or misconfigured.                                                       |

## Server setup

- Apply the Camper login, auth session and Admin student ID migrations in the target environment. Import confirmed registration birthdays into `camper_login_credentials`, keyed by the Camper UUID and stored as Gregorian `YYYY-MM-DD` dates. A Camper without a credential row cannot sign in.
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

## Admin account lookup parity

After validating the fallback configuration, both known and unknown student IDs make a second Auth account lookup, followed by password verification. Unknown IDs repeat the fallback lookup. This removes the extra-network-call distinction identified in review; it is not a claim of constant wall-clock time across network services.

If the selected Admin Auth account has no email or its lookup fails, emit a non-personal diagnostic and use the validated fallback email for password verification. That path cannot issue an app session, even if verification succeeds. Invalid credentials return the same 401 body as unknown IDs; common upstream failures retain the existing 429/500 mapping.
