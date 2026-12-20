# Camper Avatar Upload & Resolution Contract

Supports both preset avatars and custom camper-uploaded images stored in the Supabase Storage `avatars` bucket (`supabase/migrations/20261215163000_avatars_bucket.sql`).

## Storage & Auth Model

- Campers authenticate via the opaque `lg_passport_session` cookie rather than a Supabase Auth JWT, so clients never upload directly to Supabase Storage with the anon key.
- Uploads go through `POST /api/camper/avatar` using `service_role`, writing to `avatars/campers/<camperId>` (`upsert: true`, overwriting the previous upload so storage stays bounded).
- When `PATCH /api/camper/profile` or `POST /api/camper/onboarding/complete` saves an `avatarKey` that is not the camper's photo, the photo is deleted from the bucket. If the delete fails, the save still succeeds and the error is logged. A cached copy can stay reachable for up to an hour (`cacheControl: 3600`).
- The `avatars` bucket allows public `SELECT` reads only and enforces a 2 MB limit and `image/jpeg`, `image/png`, `image/webp` MIME types.

---

## `POST /api/camper/avatar`

Requires an active Camper session (`requireCamper`) and same-origin headers (`requireSameOrigin`). Response uses `Cache-Control: no-store`.

**Request:** `multipart/form-data` with field `file` (`image/jpeg`, `image/png`, or `image/webp`, verified by magic bytes, max `2 MB`).

**Response `200 OK`:**

```json
{
  "avatarKey": "storage:campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1797350000000",
  "avatarUrl": "https://<project>.supabase.co/storage/v1/object/public/avatars/campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1797350000000"
}
```

**Error responses:**

| Status | Code                | Meaning                                                |
| ------ | ------------------- | ------------------------------------------------------ |
| 400    | `VALIDATION_ERROR`  | Missing `file`, empty file, or unsupported file format |
| 401    | `UNAUTHORIZED`      | Missing or invalid session                             |
| 401    | `SESSION_EXPIRED`   | Session has expired                                    |
| 403    | `FORBIDDEN`         | Admin role or cross-origin request                     |
| 404    | `ACCOUNT_NOT_FOUND` | Camper row no longer exists                            |
| 413    | `PAYLOAD_TOO_LARGE` | File exceeds 2 MB                                      |
| 500    | `INTERNAL_ERROR`    | Storage upload or database update failure              |

---

## Frontend Resolution (`resolveAvatarUrl`)

Import `resolveAvatarUrl` from `@/lib/camper/avatar-keys` in client code. `@/lib/camper/avatar` re-exports it but also imports the service-role database client, so keep that module on the server:

- `null` / empty -> `/images/avatars/capricorn.png` (the default, same as `preset:capricorn`)
- `preset:<sign>` (the 12 zodiac presets in `src/config/avatars.ts`, e.g. `preset:leo`) -> `/images/avatars/<sign>.png`
- `preset:dog-1` .. `preset:dog-4` (old keys, no longer offered) -> the default picture
- `storage:campers/<id>?v=<ts>` -> public Supabase Storage URL (`NEXT_PUBLIC_SUPABASE_URL`)
- Any unrecognized or unsafe key -> falls back to `/images/avatars/capricorn.png`
