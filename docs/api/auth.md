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

The four display and house fields are nullable. The response body does not include the date of birth or session credentials. The server issues an opaque `lg_passport_session` HTTP-only cookie, Secure in production, with SameSite=Lax and Path=/. The database stores only the SHA-256 token hash, the Camper ID and the absolute expiry. IT-114 can use the hash to look up or revoke the session.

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

- Apply the Camper login migration in the target environment. Import confirmed registration birthdays into `camper_login_credentials`, keyed by the Camper UUID and stored as Gregorian `YYYY-MM-DD` dates. A Camper without a credential row cannot sign in.
- Configure the server-only `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` variables. Set `CAMPER_SESSION_TTL_SECONDS` to the approved absolute session lifetime in seconds (maximum 30 days).
- In production, set `AUTH_TRUSTED_IP_HEADER` to a header that trusted ingress overwrites with exactly one client IP on every request. Prevent direct access that bypasses ingress. Local development without this setting shares a loopback bucket.
- The database enforces 30 attempts per IP (IPv6 /64) per 15 minutes, 5 per (LG ID + IP prefix) per 15 minutes, and 20 per LG ID per 24 hours. Each eligible request consumes a slot, including successes. The daily cap limits distributed guessing but can still cause targeted lockout; it is not a substitute for a strong password. A daily rejection emits a warning without personal data; operators should monitor that event. A 429 response includes `Retry-After` in seconds.
- Each rate-limit RPC deletes up to 100 expired buckets and 100 sessions expired for more than 7 days, using `SKIP LOCKED`. This bounds cleanup work and needs no external scheduler. On an idle deployment, expired rows remain until the next login attempt.

## Credential import and local development

Import identities first, then a private CSV with `lg_id,birth_date`. Birth dates use eight digits `DDMMYYYY` with a Buddhist Era year, matching login input; preserve leading zeros. The importer reuses the login date validator and stores Gregorian dates. It validates the entire file and resolves case-sensitive LG IDs before writing, rejects duplicates/unknown IDs, and upserts by camper ID so reruns are safe. It prints row numbers and counts, never birth dates. Keep registration CSVs outside the repository.

```sh
node --env-file=.env.local scripts/seed-camper-credentials.ts campers-private.csv --dry-run
node --env-file=.env.local scripts/seed-camper-credentials.ts campers-private.csv
```

`supabase db reset` seeds a synthetic local-only login `LG-LOCAL-001` / `01022550`. Never run `supabase/seed.sql` on production.

Run `pnpm test` with Node 24 to check credentials, IP normalization, body limits, imports and login responses. SQL regression checks live in `supabase/tests/login_limits.sql`; run them against an isolated local database after migrations. The SQL test rolls back its fixtures.
