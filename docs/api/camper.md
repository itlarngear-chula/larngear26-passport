# Camper & House API Contract (`[02]`)

All endpoints require an active Camper session cookie (`lg_passport_session`, enforced via `requireCamper()`). Identity is always derived from the session, never from request parameters or body. Responses use `Cache-Control: no-store`.

---

## Profile (`IT-02-BE-02`)

### `GET /api/camper/profile`

Returns the authenticated camper's full profile, onboarding status, and assigned house summary.

**Response `200 OK`:**

```json
{
  "profile": {
    "id": "3f741db2-1394-4a2b-a3c2-557531f231e8",
    "lgId": "LG-001",
    "firstName": "Somchai",
    "lastName": "Jaidee",
    "nickname": "Chai",
    "displayName": "ลานเกียร์ น่ารัก",
    "avatarKey": "preset:dog-1",
    "department": "คอมพิวเตอร์",
    "onboardingCompleted": true,
    "onboardingCompletedAt": "2026-12-12T10:00:00.000Z"
  },
  "house": {
    "id": "00000000-0000-4000-8000-000000000001",
    "name": "House 1",
    "color": "#3F3F95",
    "themeKey": "house-1"
  }
}
```

If the camper has no house assigned yet, `house` is `null`.

---

### `PATCH /api/camper/profile`

Updates editable fields on the authenticated camper's own row. Requires same-origin headers (`requireSameOrigin`).

**Editable fields:**

- `displayName` (`string`, trimmed, non-blank, 1–50 chars)
- `avatarKey` (`string | null`, non-blank if string, max 128 chars)
- `department` (`string | null`, max 100 chars; blank string clears to `null`)

**Read-only fields (rejected with `400 VALIDATION_ERROR`):**
`id`, `lgId`, `firstName`, `lastName`, `nickname`, `houseId`, `onboardingCompleted`, `onboardingCompletedAt`, and any unknown field.

**Response `200 OK`:** same shape as `GET /api/camper/profile`.

**Response `400 Bad Request` (`VALIDATION_ERROR`):**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "details": {
      "lgId": "Field \"lgId\" is read-only or not supported.",
      "displayName": "Display name cannot be empty."
    }
  }
}
```

---

## Onboarding (`IT-02-BE-02`)

### `POST /api/camper/onboarding/complete`

Saves initial setup fields and stamps `onboarding_completed_at`. Requires same-origin headers (`requireSameOrigin`).

**Request body:**

- `displayName` (**required**, `string`, trimmed, non-blank, 1–50 chars)
- `avatarKey` (optional, `string | null`, max 128 chars)
- `department` (optional, `string | null`, max 100 chars)

**Response `200 OK`:** same shape as `GET /api/camper/profile` with `onboardingCompleted: true`.

---

## Shared Error Codes

| Status | Code                | Meaning                                                                              |
| ------ | ------------------- | ------------------------------------------------------------------------------------ |
| 400    | `VALIDATION_ERROR`  | Invalid input or attempt to edit a read-only field (`details` maps field -> message) |
| 401    | `UNAUTHORIZED`      | Missing or invalid session                                                           |
| 401    | `SESSION_EXPIRED`   | Session has expired (cookie cleared)                                                 |
| 403    | `FORBIDDEN`         | Authenticated as Admin (not Camper) or cross-origin mutation                         |
| 404    | `ACCOUNT_NOT_FOUND` | Camper row no longer exists                                                          |
| 500    | `INTERNAL_ERROR`    | Unexpected database or server failure                                                |
