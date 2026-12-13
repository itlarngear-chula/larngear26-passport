# Camper Message Board API

Draft contract for [IT-137](https://linear.app/it-lg26/issue/IT-137). The routes and shared error codes below are planned for the API implementation.

## Requests and responses

All endpoints require a Camper session. Writes accept same-origin requests. House and author IDs come from the authenticated session. Write bodies accept only `content`.

| Method and route               | Input                                                          | Success                          |
| ------------------------------ | -------------------------------------------------------------- | -------------------------------- |
| GET `/api/houses/me/messages`  | Optional `before` cursor and `limit` (default 20, range 1–100) | 200 with `{ items, nextCursor }` |
| POST `/api/houses/me/messages` | JSON `{ content: string }`                                     | 201 with `{ item }`              |
| PATCH `/api/messages/:id`      | Message UUID and JSON `{ content: string }`                    | 200 with `{ item }`              |
| DELETE `/api/messages/:id`     | Message UUID                                                   | 204 with no body                 |

The feed contains active messages from the Camper's house and camp-wide broadcasts. A Camper without a house gets `{ "items": [], "nextCursor": null }`; posting requires a house. The feed sorts by `createdAt DESC, id DESC`. Pass the opaque `nextCursor` back as `before` for the next page. The cursor represents both sort keys so messages with identical timestamps paginate without duplicates. A null cursor means there are no more items.

An item has this shape:

```ts
type MessageItem = {
  id: string;
  kind: "message" | "announcement";
  content: string;
  createdAt: string;
  editedAt: string | null;
  isOwn: boolean;
  isBroadcast: boolean;
  author: { displayName: string; avatarKey: string | null };
};
```

Timestamps use ISO 8601. Camper authors expose only approved public profile fields. Admin announcements use the fixed staff label and a null avatar. The server sets `editedAt` on edit. Delete sets the soft-delete fields and removes the item from Camper feeds.

## Errors

Use the shared response shape `{ error: { code, message? } }`.

| Status | Code                               | When                                                                                                                 |
| ------ | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`                 | Invalid body, cursor, limit or content                                                                               |
| 401    | `UNAUTHORIZED` / `SESSION_EXPIRED` | Missing, revoked or expired session                                                                                  |
| 403    | `FORBIDDEN`                        | Wrong role, cross-origin write, posting without a house, or editing/deleting one's own message after the edit window |
| 404    | `NOT_FOUND`                        | Missing or deleted message, another house's message or another author's message                                      |
| 429    | `RATE_LIMITED`                     | The Camper has reached the posting limit. Includes `Retry-After` in seconds                                          |
| 500    | `INTERNAL_ERROR`                   | Unexpected server failure                                                                                            |

The API implementation must use the shared `NOT_FOUND` and `VALIDATION_ERROR` codes. It should check message ownership before returning the edit-window error.

## Proposed shared rules

[IT-133](https://linear.app/it-lg26/issue/IT-133) and [IT-134](https://linear.app/it-lg26/issue/IT-134) propose the following. Treat these values as provisional until D1, D3 and D4 are confirmed.

- Content is plain text, trimmed, 1–500 Unicode code points. Emoji and internal line breaks are allowed. Render markup and links as literal text. The database storage ceiling is separate.
- Campers can edit or soft-delete their own messages for 15 minutes from creation. Editing does not restart the window.
- Posting is limited to five per Camper per 60 seconds.
- Admin announcements display “Larngear Staff”.

The shared draft constants and content validator live in `src/config/message-rules.ts`. Confirm the contract before frontend integration. The API follow-up will verify house and author isolation, rate limits, the edit deadline, soft deletion and pagination over at least 1,000 rows.
