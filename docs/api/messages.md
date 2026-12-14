# Camper Christmas Tree API

Camper API contract for [IT-137](https://linear.app/it-lg26/issue/IT-137), aligned with the provisional FE contract in [PR #23](https://github.com/itlarngear-chula/larngear26-passport/pull/23). The board uses one shared tree for the entire camp, following the Figma design. The current Linear description still specifies separate house boards. Admin moderation belongs to IT-138.

Both endpoints require a Camper session. POST requires a same-origin browser request and a JSON content type. The server derives ownership and the daily posting allowance from the authenticated Camper. The submitted name is a display label for that message.

## GET /api/messages

Returns HTTP 200 with `{ messages: TreeMessage[] }`.

```ts
type Decoration = "sock" | "candy" | "letter" | "bell" | "snowman" | "cookie";

type TreeMessage = {
  id: string;
  decoration: Decoration;
  name: string;
  content: string;
  isOwn: boolean;
};
```

Return at most 12 messages posted on the current calendar day in `Asia/Bangkok`. Always include the caller's own message if present, leaving up to 11 slots for other Campers. Otherwise, fill up to 12 slots with other Campers' messages. Sample other messages without duplicates on each request. The response is `{ messages, hasPostedToday }`. An empty tree has an empty `messages` array. Use `hasPostedToday` to disable posting even when an Admin hides the post. Use `isOwn` to identify the visible own decoration and put it first.

This endpoint takes no pagination or house filters. The FE uses manual refresh. Each new request uses the current Thai calendar day, including the first refresh after midnight.

## POST /api/messages

Send JSON `{ decoration, name, content }`. On success, return HTTP 201 with `{ message: TreeMessage }` and `isOwn: true`.

- `decoration` must be one of the six values above.
- `name` and `content` are required strings. Trim both with JavaScript `trim()` before validation and storage. Reject empty results, NUL characters and unpaired UTF-16 surrogates.
- Count lengths using JavaScript `string.length` after trimming. Limits are 10 for `name` and 120 for `content`.
- Allow one successful post per Camper per calendar day in `Asia/Bangkok`. The allowance resets at midnight in that timezone. Concurrent submissions for the same Camper and day can produce only one successful post.

If the authenticated Camper has already posted today, return 429 before checking individual fields, matching the FE mock. The Camper contract covers reading and creating decorations.

## Errors

Return `{ error: { code, details? } }`. For validation, `details` maps invalid fields to strings for display by the form.

| HTTP | Code                               | When                                                                                                          |
| ---- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`                 | Invalid payload or field values. Field errors use the keys `decoration`, `name`, and `content` as applicable. |
| 401  | `UNAUTHORIZED` / `SESSION_EXPIRED` | Missing, revoked, or expired session, following the shared auth contract.                                     |
| 403  | `FORBIDDEN`                        | The session does not belong to a Camper, or the POST is not same-origin.                                      |
| 429  | `RATE_LIMITED`                     | This Camper has already posted for the current Thai calendar day.                                             |
| 500  | `INTERNAL_ERROR`                   | Unexpected server failure.                                                                                    |

## Local verification

Run `./scripts/test-christmas-tree-local.ps1` from PowerShell with the local Supabase Docker stack already running. The runner creates a temporary PostgreSQL database and a loopback PostgREST service, then exercises the Next.js route over HTTP with real stored app-session tokens. It removes the temporary database and services afterwards. It does not test hosted Supabase or the GoTrue login flow.

The service-role feed functions take the Camper ID from the authenticated server route. The insert uses the database's creation timestamp and unique daily index. Direct client grants stay revoked. The route bounds JSON request bodies to 1 KiB and returns `VALIDATION_ERROR` for oversized bodies.

## Camper announcements

`GET /api/messages/announcements` requires a Camper session. It returns HTTP 200 with `{ announcements }` and up to 50 active announcements, newest first with ID as the tie-breaker. Each item includes `id`, `content`, `createdAt`, `editedAt` (nullable), and `isBroadcast`.

The server returns announcements targeting the Camper's current house plus camp-wide broadcasts. Unassigned Campers receive broadcasts only. The server derives the house from the app session and ignores any caller-supplied house filter. After an Admin edit or soft delete, the next request reflects the change. Standard Camper session errors apply.

The client can load this endpoint alongside the shared-tree feed and refresh both together. Announcement items have no decoration and do not use any of the 12 decoration slots or affect daily posting eligibility.

## Admin API (draft)

Draft for [IT-138](https://linear.app/it-lg26/issue/IT-138). The Admin scope follows IT-138 and IT-144, including listing, editing, soft deletion, house announcements and camp-wide broadcasts. Camper decorations use one shared tree for the whole camp per PR #23. Confirm the contract before FE-05 starts live integration.

All routes require an Admin session through `requireAdmin()`. Writes require a same-origin request. The server takes the author and moderation actor from the session.

| Method and path                   | Request                                     | Success                          |
| --------------------------------- | ------------------------------------------- | -------------------------------- |
| GET `/api/admin/messages`         | Optional filters and cursor described below | 200 with `{ items, nextCursor }` |
| GET `/api/admin/messages/targets` | None                                        | 200 with `{ targets }`           |
| POST `/api/admin/messages`        | JSON `{ target, content }`                  | 201 with `{ item }`              |
| PATCH `/api/admin/messages/:id`   | Message UUID and JSON `{ content }`         | 200 with `{ item }`              |
| DELETE `/api/admin/messages/:id`  | Message UUID                                | 204 with no body                 |

### List and targets

- `target`: omit for all messages. A house UUID selects rows targeting that house only. The literal `all` selects Admin broadcasts only. Shared Camper decorations are included in the unfiltered list and do not belong to a house target.
- `kind`: optional `message` or `announcement`.
- `includeDeleted`: `false` by default. `true` includes both active and soft-deleted messages.
- `limit`: integer 1–100, default 20.
- `before`: pass back the opaque `nextCursor` with the same filters. The list sorts by `createdAt DESC, id DESC`. A null cursor means there are no more results. Reset the cursor after changing filters.

Each target has shape `{ id: string, name: string }`. The targets response includes the eight houses with only their IDs and names, plus `{ "id": "all", "name": "All houses" }`.

Each item includes `id`, `kind`, `content`, `createdAt`, `editedAt`, `deletedAt`, `target` and `author`. Each item also includes `decoration`, one of the six Camper decoration values or null. The target is a house UUID for a house-targeted row, `all` for an Admin broadcast, or null for a shared Camper tree entry. Distinguish a tree entry from an Admin broadcast using its kind and decoration, since both can have a null house ID in storage. Timestamps are ISO 8601. `editedAt` and `deletedAt` are nullable. The draft author shape is `{ role: "camper" | "admin", displayName: string, avatarKey: string | null }`. Tree entries use the submitted display name. Legacy Camper rows use the Camper nickname or Camper as a fallback. Admin entries use Larngear Staff. Avatar keys are null until profile data is integrated.

### Write behavior

POST creates an announcement. A house UUID targets that house. The literal `all` stores one broadcast row with a null house ID. The Camper announcements endpoint delivers these rows according to the target. The decoration feed remains available through `GET /api/messages`.

Admins can moderate messages from any house or author without the Camper edit window. PATCH changes content and sets `editedAt`. DELETE sets `deletedAt` and records the Admin actor. A broadcast edit or deletion applies to its single row. A hidden Camper decoration disappears on the next tree refresh. It still consumes the Camper daily allowance. Since FE currently derives posting state from visible isOwn, coordinate how to present a hidden own entry without exposing its content. Deleted rows are hidden from Camper feeds; PATCH and DELETE on missing or already deleted rows return 404 in this draft.

Content validation follows the shared BE-02 rules and D4. Tree edits follow the Camper content ceiling of 120 UTF-16 units. Announcement and legacy message writes use a provisional ceiling of 500 UTF-16 units. Admin posting has no separate quota in this implementation.

### Errors

All errors use `{ error: { code, message? } }`.

| Status | Code                               | Condition                                                  |
| ------ | ---------------------------------- | ---------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`                 | Invalid filter, cursor, body, identifier format or content |
| 401    | `UNAUTHORIZED` / `SESSION_EXPIRED` | Missing, revoked or expired session                        |
| 403    | `FORBIDDEN`                        | Camper session or cross-origin write                       |
| 404    | `NOT_FOUND`                        | Unknown house target or missing/soft-deleted message       |
| 500    | `INTERNAL_ERROR`                   | Unexpected server failure                                  |

The implementation reuses BE-02 message helpers and shared error codes. Verify Camper rejection for every route, house-targeted announcements, single-row broadcasts, distinction between broadcasts and shared tree entries, Admin edits, stable filtered pagination, and visibility of deleted rows only when Admin opts in with `includeDeleted=true`.
