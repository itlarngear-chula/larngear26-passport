# Admin API (IT-183)

## Permissions

The Admin UI and API share `ADMIN_PERMISSIONS` in `src/config/admin-permissions.ts`. UI permission checks control which actions are shown. Every Admin API must enforce permissions on the server using the session cookie.

| Permission                                                                                             | Admin (`staff`) | Super Admin (`super_admin`) |
| ------------------------------------------------------------------------------------------------------ | --------------- | --------------------------- |
| `dashboard.read`, `campers.read`, `houses.read`                                                        | Yes             | Yes                         |
| `campers.write`                                                                                        | Yes             | Yes                         |
| `campers.import.preview`                                                                               | Yes             | Yes                         |
| `houses.write`, `campers.import`, `campers.deactivate`, `campers.reassign`, `campers.onboarding.reset` |                 | Yes                         |
| `messages.manage`, `letters.moderate`, `faq.manage`, `wrap.edit`, `wordle.manage`                      | Yes             | Yes                         |
| `letters.settings`, `wrap.publish`, `audit.read`                                                       |                 | Yes                         |

Permissions for feature modules are available for those routes to adopt. In each Admin handler, call the guard before reading or writing application data.

```ts
const auth = await requireAdminPermission(request, "campers.write");
if (!auth.ok) return auth.response;
```

Use `auth.user.id` as the acting Admin ID. The guard returns `401 UNAUTHORIZED` for a missing session, `401 SESSION_EXPIRED` for an expired session, and `403 FORBIDDEN` for campers and Admins without the required permission. For browser mutations, call the existing `requireSameOrigin` guard as well.

## Audit

### GET /api/admin/audit

Requires `audit.read` (Super Admin). The response is read-only and uses `Cache-Control: no-store`.

| Optional query parameter | Meaning                                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adminId`                | Acting Admin UUID                                                                                                                                                               |
| `action`                 | `campers.update`, `campers.deactivate`, `campers.reactivate`, `campers.reset_onboarding`, `campers.import.preview`, `campers.import`, `houses.update`, or `wordle.words.update` |
| `entityType`             | `camper`, `house`, `camper_import_batch`, or `wordle_word`                                                                                                                      |
| `entityId`               | Record or batch UUID                                                                                                                                                            |
| `from`, `to`             | Inclusive ISO 8601 timestamps with an explicit timezone                                                                                                                         |
| `limit`                  | Page size from 1–100. Defaults to 25.                                                                                                                                           |
| `cursor`                 | Opaque `nextCursor` from the previous response. Keep the same filters when requesting the next page.                                                                            |

```json
{
  "items": [
    {
      "id": "7acaa27f-89c4-4f45-812e-6ea03c6cf672",
      "adminId": "34034794-e8dc-4a76-b406-d80b0260a86d",
      "action": "campers.deactivate",
      "entityType": "camper",
      "entityId": "9050719c-9aba-4624-a205-ce0f9a71cc13",
      "meta": { "before": { "active": true }, "after": { "active": false } },
      "createdAt": "2026-12-15T02:30:00+00:00"
    }
  ],
  "nextCursor": null
}
```

Results sort by `createdAt` descending and then by ID descending. A null `nextCursor` marks the last page. Malformed filters or cursor return `400 INVALID_QUERY`. Database failures return `500 INTERNAL_ERROR`. Errors use `{ "error": { "code": "..." } }`.

### Writing audit entries

Admin mutation handlers should call `logAdminAction(auth.user, event)` with the action, affected record or batch UUID, and the before and after snapshots from the write. The helper derives the entity type from the action and stores only changed values from its allowlist.

| Entity           | Allowed metadata                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------- |
| Camper           | House UUID, active status, and onboarding status                                             |
| House            | Hex color                                                                                    |
| CSV import batch | Batch status and created, updated, unchanged, and invalid counts                             |
| Wordle word      | Written in SQL by `admin_update_wordle_word()`, not by this helper. See `docs/api/wordle.md` |

The log still records the actor, action and entity when all changed fields are excluded from metadata. Keep names, login data, birth dates, deactivation reasons, CSV filenames, raw CSV rows, and other free text out of audit metadata. The helper throws on failed insert so callers can handle the failure. A route that guarantees an atomic mutation and audit entry must use a database transaction that covers both writes. Audit entries are append-only and the API exposes only GET.

## Campers (IT-184)

These endpoints require the Camper profile and house schema from IT-123 and the Admin extensions from IT-182. API replies use `Cache-Control: no-store`. Mutations also require a same-origin request. Example calls from a browser should send the session cookie and use the app origin.

| Method and path                                  | Required permission                                                 | Response                                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `GET /api/admin/campers`                         | `campers.read`                                                      | `{ items, nextCursor }`                                                                      |
| `GET /api/admin/campers/:id`                     | `campers.read`                                                      | `{ camper }`                                                                                 |
| `PATCH /api/admin/campers/:id`                   | `campers.write`; assigning or clearing a house requires Super Admin | `{ camper }`                                                                                 |
| `POST /api/admin/campers/:id/deactivate`         | `campers.deactivate`                                                | `{ camper }`                                                                                 |
| `POST /api/admin/campers/:id/reactivate`         | `campers.deactivate`                                                | `{ camper }`                                                                                 |
| `POST /api/admin/campers/:id/reset-onboarding`   | `campers.onboarding.reset`                                          | `{ camper }`                                                                                 |
| `POST /api/admin/campers/import/preview`         | `campers.import.preview`                                            | `{ batchId, status, summary }`                                                               |
| `GET /api/admin/campers/import/:batchId`         | `campers.import.preview`                                            | `{ batchId, uploadedByAdminId, fileName, status, summary, createdAt, committedAt, review? }` |
| `POST /api/admin/campers/import/:batchId/commit` | `campers.import`                                                    | `{ batchId, status, summary }`                                                               |

### Search, details and edits

- `q` searches LG ID, Thai or other names, nickname and display name as a case-insensitive literal substring. It accepts up to 100 characters. Other optional filters are `houseId` (UUID), `onboarded` and `active` (each `true` or `false`).
- `sort` is `lg_id_asc` (default), `lg_id_desc`, `name_asc`, or `name_desc`. The name sort uses display name, nickname, full name, then LG ID as fallbacks. `limit` defaults to 25 and accepts 1–100. Pass `nextCursor` back as `cursor` with the same filters and sort. A null cursor marks the end.
- Camper objects include `id`, `lgId`, `firstName`, `lastName`, `nickname`, `displayName`, `department`, `avatarKey`, `houseId`, `onboardingCompletedAt`, `deactivatedAt`, `createdAt`, and `updatedAt`. A null `deactivatedAt` means active.
- PATCH accepts only `displayName`, `department`, `avatarKey`, `nickname`, and `houseId`. Pass null to clear an optional field. LG ID is immutable. First and last names can be updated via the authorized CSV import.
- Deactivate accepts `{ "reason": "..." }` with 1–500 characters. It ends all of the camper's existing sessions and retains their record. Reactivate clears deactivation fields. Reset onboarding clears only `onboardingCompletedAt`. Reactivate and reset accept no body. Deactivated accounts cannot sign in or use an existing session. Reactivation permits a fresh sign-in. Use deactivation for withdrawal or cancellation of participation. Temporary absences are outside this account workflow.

### CSV upload and commit

Send the file as a raw UTF-8 `text/csv` body with query parameters `fileName` (required) and `updateExisting` (defaults to `false`). The limit is **1 MiB and 2,000 data rows**. The identity seed format accepts `lg_id` (required), `first_name`, `last_name`, `nickname`, and `house_id`, `house_name`, or `house`. If multiple house columns are supplied, the first non-blank one in that order is used.

Preview persists a batch and audit entry without writing camper records. The `summary` contains `created`, `updated`, `unchanged`, `invalid`, `updateExisting` and `errors` (each with a physical CSV `row` number, `field` and `message`). A valid preview returns `201`. An invalid preview returns `422 VALIDATION_ERROR` with the batch and row errors. Fix and preview a new file before committing. A batch with validation errors retains its summary and errors without staging camper rows. Admins can read their own batches. Super Admins can read and commit any batch.

Commit accepts no body and uses the preview's `updateExisting` choice. LG IDs match stored spelling exactly. A case-only collision with any existing LG ID is a row-level validation error. Repeated LG IDs inside a file are detected case-insensitively. Blank values on existing campers preserve the previous values. Commit verifies the reviewed changes against the live database and clears the staged rows when it succeeds. A batch from an older preview or a batch whose proposed changes have drifted returns `409 IMPORT_PREVIEW_STALE`. Preview the file again before committing. Repeat commits return the original result without duplicating writes. Camper writes, session revocations, batch transitions, and associated audit entries are atomic at the database transaction boundary.

Malformed input returns `400 VALIDATION_ERROR` with field details. Oversized bodies return `413 PAYLOAD_TOO_LARGE`, wrong preview media types return `415 UNSUPPORTED_MEDIA_TYPE`, and unknown campers or inaccessible batches return `404 NOT_FOUND`. Permission and session errors follow the common Admin guard.

For a valid pending batch, Super Admins receive `review.changes` with the rows to create or update. Each entry includes the CSV row number, LG ID, existing Camper ID when applicable, and the before and after values for names, nickname, and house. House values include both ID and name. Display `uploadedByAdminId` and these changes before confirming. If `review.requiresNewPreview` is true, prompt the operator to upload the file for a fresh preview. Staff receive the batch summary for their own uploads.

## Houses (IT-185)

| Method and path               | Permission                   | Response                                    |
| ----------------------------- | ---------------------------- | ------------------------------------------- |
| `GET /api/admin/houses`       | `campers.read`               | `{ items }`                                 |
| `GET /api/admin/houses/:id`   | `campers.read`               | `{ house, members: { items, nextCursor } }` |
| `PATCH /api/admin/houses/:id` | `houses.write` (Super Admin) | `{ house }`                                 |

The list returns all seeded houses, including empty houses, ordered by name and ID. A house object has `id`, `name`, `color`, `themeKey`, `description`, `motto`, `imageReference`, `memberCount`, `onboardingCompleted`, `createdAt`, and `updatedAt`. Counts include active assigned campers. The Admin member list also includes deactivated campers so Admins can reach their records.

Detail accepts `limit` (1–100, default 25) and `cursor` from the previous page. Members are sorted by UUID ascending and return `id`, `lgId`, names, `nickname`, `displayName`, `department`, `avatarKey`, `onboardingCompletedAt`, and `deactivatedAt`.

PATCH accepts only `description` (500 characters), `motto` (160 characters), and `imageReference` (one of `/images/houses/house-1.png` through `/images/houses/house-8.png`, per the house theme asset catalog). Pass null to clear an optional field. House name, theme, color, and member assignments are read-only on this endpoint. Admins with the Staff role receive `403 FORBIDDEN` on PATCH. The change and its audit entry are written in the same database transaction. Audit metadata records changed field names and safe catalog image references. Free-text house description and motto are excluded from the audit metadata.

All endpoints use `Cache-Control: no-store`. Invalid input returns `400 VALIDATION_ERROR` with field details. An unknown house returns `404 NOT_FOUND`, and an oversized request body returns `413 PAYLOAD_TOO_LARGE`.

## Dashboard summary (IT-185)

`GET /api/admin/dashboard/summary` requires `dashboard.read`. It reads aggregate SQL views in one database request. The server coalesces concurrent refreshes and caches successful results for **30 seconds per server process**. Clients receive `Cache-Control: no-store`.

| Field                                       | Definition                                                                                        |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `campers.total`, `active`, `deactivated`    | All Camper records, split by deactivation status                                                  |
| `campers.onboardingCompleted`, `unassigned` | Active Campers who completed onboarding or have no house, respectively                            |
| `houses`                                    | House ID, name, active member and onboarding counts, and `wrapStatus` per house                   |
| `messagesLast24Hours`                       | Messages created in the rolling 24-hour window with no soft deletion                              |
| `lettersAwaitingReview`                     | Distinct non-removed letters that are held or have an open report                                 |
| `publishedFaqCount`                         | Published, non-deleted questions in non-deleted categories                                        |
| `sources`                                   | Booleans for `messages`, `letters`, `wrap`, and `faq` indicating whether their tables are present |
| `generatedAt`                               | UTC timestamp of the database snapshot                                                            |

A house's Wrap status prefers a published snapshot, otherwise the latest version. It is `"unavailable"` when there is no snapshot. A missing count source returns zero and a false availability flag. An empty existing source returns zero and a true flag. The API returns aggregates, house identifiers and labels, and timestamps. It excludes Camper identities, message or letter content, FAQ content, and Wrap slides.
