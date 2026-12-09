# Authentication API

## Camper login

`POST /api/auth/camper/login` accepts a JSON body with two string fields.

| Field        | Value                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `identifier` | LG ID. Trim surrounding whitespace.                                                                                                          |
| `password`   | Date of birth as eight digits in `DDMMYYYY` format with a Buddhist Era year. Keep leading zeros. For example, 1 February 2550 is `01022550`. |

The field names match the provisional Frontend request type. The Camper client should use the endpoint above.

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
- The database enforces up to 30 attempts per IP and 5 per LG ID per 15-minute window. Each eligible request consumes a slot, including successful requests. A 429 response includes `Retry-After` in seconds.
- Schedule database-owner cleanup of expired limit buckets and session rows in the deployment environment.
