# Academic Badge Collection API Contract (`[10]`)

All Camper endpoints require an active Camper session (`requireCamper`, opaque `lg_passport_session` cookie). `camper_id` and `house_id` are always derived from the authenticated session, never from the request body. Secret booth fields (`qr_token` and `manual_code`) are never returned in any Camper response.

---

## Camper Endpoints (`IT-10-BE-02`)

### `GET /api/badges/me`

Returns all 18 academic booths together with the authenticated camper's earned status, ISO-8601 `earnedAt` timestamp (the UI formats this as a Buddhist Era date), and earned/total counters.

**Ordering:**

- Earned badges appear first (most recently earned first, tie-broken by ascending booth `number`).
- Unearned badges follow in ascending booth `number` order.

**Response `200 OK`** (`Cache-Control: no-store`):

```json
{
  "earnedCount": 2,
  "totalCount": 18,
  "badges": [
    {
      "id": "30000000-0000-4000-8000-000000000002",
      "number": 2,
      "name": "วิศวกรรมไฟฟ้า",
      "abbreviation": "EE",
      "badgeImage": null,
      "isActive": true,
      "earned": true,
      "earnedAt": "2026-12-19T10:15:00.000Z"
    },
    {
      "id": "30000000-0000-4000-8000-000000000001",
      "number": 1,
      "name": "วิศวกรรมคอมพิวเตอร์และเทคโนโลยีดิจิทัล",
      "abbreviation": "CP&CEDT",
      "badgeImage": null,
      "isActive": true,
      "earned": true,
      "earnedAt": "2026-12-19T09:30:00.000Z"
    },
    {
      "id": "30000000-0000-4000-8000-000000000003",
      "number": 3,
      "name": "วิศวกรรมเครื่องกล",
      "abbreviation": "ME",
      "badgeImage": null,
      "isActive": true,
      "earned": false,
      "earnedAt": null
    }
  ]
}
```

---

### `POST /api/badges/scan`

Records a badge collection for the authenticated camper using either a camera QR scan or a typed 8-character short code. Requires same-origin headers (`requireSameOrigin`) and `Content-Type: application/json`.

**Request body:**

```json
{
  "code": "cp2k-7m9x",
  "method": "manual"
}
```

- `code` (required, string, 1-128 chars): either the booth's `qr_token` or its 8-character `manual_code`. Typed manual codes are normalized server-side (spaces and hyphens removed, uppercased).
- `method` (required): `"qr"` or `"manual"`. Both methods resolve to the same booth and share the single `(camper_id, booth_id)` uniqueness guarantee.

**Rate limits (per camper, backed by Postgres):**

- General scan limit: 1 scan per second per camper (`badge:scan:<camperId>`).
- Wrong manual code limit: 5 wrong manual attempts per 60 seconds per camper (`badge:manual-wrong:<camperId>`). Once 5 wrong manual codes are submitted within the window, further manual attempts return `rate_limited` until the window expires.

**No opening-hours check:** Scanning is allowed at any time. Only invalid/regenerated codes, inactive booths, rate limits, or unassigned campers (`no_house`) are rejected.

**Scan outcome responses (`Cache-Control: no-store`):**

| HTTP  | `status`            | Meaning                                                                                                                            |
| ----- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `201` | `success`           | Newly earned badge inserted once for `(camper_id, booth_id)`                                                                       |
| `200` | `already_collected` | Camper already collected this booth (repeat QR, manual after QR, or concurrent request); not an error and no duplicate row created |
| `400` | `invalid`           | Code does not match any booth (wrong code or regenerated old QR/manual code)                                                       |
| `409` | `inactive`          | Booth exists but `is_active = false`                                                                                               |
| `409` | `no_house`          | Authenticated camper has no assigned house (`house_id IS NULL`)                                                                    |
| `429` | `rate_limited`      | Per-camper scan rate limit or wrong manual code limit exceeded (`Retry-After` header and `retryAfter` seconds included)            |

**Example `201 Created` (`success`):**

```json
{
  "status": "success",
  "badge": {
    "id": "30000000-0000-4000-8000-000000000001",
    "number": 1,
    "name": "วิศวกรรมคอมพิวเตอร์และเทคโนโลยีดิจิทัล",
    "abbreviation": "CP&CEDT",
    "badgeImage": null,
    "earnedAt": "2026-12-19T09:30:00.000Z"
  }
}
```

**Example `200 OK` (`already_collected`):**

```json
{
  "status": "already_collected",
  "badge": {
    "id": "30000000-0000-4000-8000-000000000001",
    "number": 1,
    "name": "วิศวกรรมคอมพิวเตอร์และเทคโนโลยีดิจิทัล",
    "abbreviation": "CP&CEDT",
    "badgeImage": null,
    "earnedAt": "2026-12-19T09:30:00.000Z"
  }
}
```

**Example `400 Bad Request` (`invalid`):**

```json
{
  "status": "invalid",
  "badge": null
}
```

**Example `429 Too Many Requests` (`rate_limited`):**

```json
{
  "status": "rate_limited",
  "badge": null,
  "retryAfter": 42
}
```

---

## Shared Auth & Validation Errors

| HTTP  | Code                | Meaning                                                                     |
| ----- | ------------------- | --------------------------------------------------------------------------- |
| `400` | `VALIDATION_ERROR`  | Malformed JSON body, missing `code`, or invalid `method`                    |
| `401` | `UNAUTHORIZED`      | Missing or invalid session cookie                                           |
| `401` | `SESSION_EXPIRED`   | Session expired (cookie cleared)                                            |
| `403` | `FORBIDDEN`         | Non-camper role (e.g. Admin calling Camper endpoint) or cross-origin `POST` |
| `413` | `PAYLOAD_TOO_LARGE` | Request body exceeds maximum allowed size                                   |
| `500` | `INTERNAL_ERROR`    | Unexpected database or server failure                                       |
