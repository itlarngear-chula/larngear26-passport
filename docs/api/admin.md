# Admin API (IT-183)

## Permissions

The Admin UI and API share `ADMIN_PERMISSIONS` in `src/config/admin-permissions.ts`. UI permission checks control which actions are shown. Every Admin API must enforce permissions on the server using the session cookie.

| Permission                                                       | Admin (`staff`) | Super Admin (`super_admin`) |
| ---------------------------------------------------------------- | --------------- | --------------------------- |
| `dashboard.read`, `campers.read`, `houses.read`                  | Yes             | Yes                         |
| `campers.write`, `houses.write`                                  | Yes             | Yes                         |
| `campers.import.preview`                                         | Yes             | Yes                         |
| `campers.import`, `campers.deactivate`                           |                 | Yes                         |
| `messages.manage`, `letters.moderate`, `faq.manage`, `wrap.edit` | Yes             | Yes                         |
| `letters.settings`, `wrap.publish`, `audit.read`                 |                 | Yes                         |

Permissions for feature modules are available for those routes to adopt. In each Admin handler, call the guard before reading or writing application data.

```ts
const auth = await requireAdminPermission(request, "campers.write");
if (!auth.ok) return auth.response;
```

Use `auth.user.id` as the acting Admin ID. The guard returns `401 UNAUTHORIZED` for a missing session, `401 SESSION_EXPIRED` for an expired session, and `403 FORBIDDEN` for campers and Admins without the required permission. For browser mutations, call the existing `requireSameOrigin` guard as well.

## Audit

### GET /api/admin/audit

Requires `audit.read` (Super Admin). The response is read-only and uses `Cache-Control: no-store`.

| Optional query parameter | Meaning                                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------------------- |
| `adminId`                | Acting Admin UUID                                                                                    |
| `action`                 | `campers.update`, `campers.deactivate`, `campers.reactivate`, `campers.import`, or `houses.update`   |
| `entityType`             | `camper`, `house`, or `camper_import_batch`                                                          |
| `entityId`               | Record or batch UUID                                                                                 |
| `from`, `to`             | Inclusive ISO 8601 timestamps with an explicit timezone                                              |
| `limit`                  | Page size from 1–100. Defaults to 25.                                                                |
| `cursor`                 | Opaque `nextCursor` from the previous response. Keep the same filters when requesting the next page. |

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

| Entity           | Allowed metadata                                                 |
| ---------------- | ---------------------------------------------------------------- |
| Camper           | House UUID and active status                                     |
| House            | Hex color                                                        |
| CSV import batch | Batch status and created, updated, unchanged, and invalid counts |

The log still records the actor, action and entity when all changed fields are excluded from metadata. Keep names, login data, birth dates, deactivation reasons, CSV filenames, raw CSV rows, and other free text out of audit metadata. The helper throws on failed insert so callers can handle the failure. A route that guarantees an atomic mutation and audit entry must use a database transaction that covers both writes. Audit entries are append-only and the API exposes only GET.
