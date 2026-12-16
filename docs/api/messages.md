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
