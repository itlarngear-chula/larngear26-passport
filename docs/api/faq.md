# FAQ API Contract (`[06]`)

Shared validation limits and cache settings live in `src/config/faq-rules.ts` (`FAQ_RULES`).

- `categoryNameMax`: `100`
- `questionMax`: `300`
- `answerMax`: `5000`
- `searchQueryMax`: `100`
- `allowedFormatting`: `plain-text-with-linebreaks` (answers are stored and returned verbatim with `\r\n`/`\r` line-break normalization and outer whitespace trimming only; frontend must render answers as plain text and never use `dangerouslySetInnerHTML`)
- `camperCacheMaxAgeSeconds`: `60` (`Cache-Control: private, max-age=60, stale-while-revalidate=30`, `Vary: Cookie`)

---

## Camper FAQ (`IT-06-BE-02`)

### `GET /api/faq`

Requires an active authenticated session (`requireAuth`, allows both Camper and Admin). Returns published, non-deleted FAQs grouped by active category in Admin-defined order. Categories with no published FAQs are omitted.

**Optional query parameters:**

- `q`: case-insensitive keyword filter (Thai and Latin text supported, max 100 chars). Matches across `question`, `answer`, and category `name`. Omit to fetch all published FAQs for local filtering.

**Response `200 OK`:**

```json
{
  "categories": [
    {
      "id": "11111111-1111-4111-8111-111111111101",
      "name": "การเข้าค่ายและอุปกรณ์",
      "sortOrder": 0,
      "faqs": [
        {
          "id": "22222222-2222-4222-8222-222222222201",
          "question": "ต้องเตรียมชุดอะไรไปบ้าง?",
          "answer": "เตรียมชุดลำลองที่ใส่สบายและรองเท้าผ้าใบครับ",
          "sortOrder": 0,
          "updatedAt": "2026-12-12T10:00:00.000Z"
        }
      ]
    }
  ],
  "updatedAt": "2026-12-12T10:00:00.000Z"
}
```

When no published FAQs match, returns `{ "categories": [], "updatedAt": null }`.

---

## Admin FAQ (`IT-06-BE-03`)

Every route requires an Admin session (`requireAdmin`); campers get `403 FORBIDDEN`. Mutations also require a same-origin request. Responses are `Cache-Control: no-store`. JSON bodies are limited to 64 KB (`413 PAYLOAD_TOO_LARGE`).

Needs the migrations `20261212171600_faq.sql` (BE-01) and `20261216110000_faq_admin_api.sql`.

| Method and path                        | Body                                                   | Success                     |
| -------------------------------------- | ------------------------------------------------------ | --------------------------- |
| `GET /api/admin/faq/categories`        | -                                                      | `200 { categories }`        |
| `POST /api/admin/faq/categories`       | `{ name }`                                             | `201 { category }`          |
| `PATCH /api/admin/faq/categories/:id`  | `{ name }`                                             | `200 { category }`          |
| `DELETE /api/admin/faq/categories/:id` | -                                                      | `204`                       |
| `GET /api/admin/faq`                   | -                                                      | `200 { items, nextCursor }` |
| `POST /api/admin/faq`                  | `{ categoryId, question, answer, isPublished? }`       | `201 { faq }`               |
| `PATCH /api/admin/faq/:id`             | any of `{ categoryId, question, answer, isPublished }` | `200 { faq }`               |
| `DELETE /api/admin/faq/:id`            | -                                                      | `204`                       |
| `POST /api/admin/faq/:id/restore`      | none, or `{ categoryId }`                              | `200 { faq }`               |
| `PUT /api/admin/faq/order`             | see [Reordering](#reordering)                          | `204`                       |

```ts
type AdminFaqCategory = {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

type AdminFaqItem = {
  id: string;
  categoryId: string;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null; // admins.id
  deletedAt: string | null;
  deletedBy: string | null; // admins.id
};
```

### Categories

- Listed in camper order. `?includeDeleted=true` adds soft-deleted ones.
- Names are unique among non-deleted categories, ignoring case. A duplicate returns `VALIDATION_ERROR` on `name`.
- Deleting a category that still has non-deleted FAQs, hidden ones included, returns `409 CATEGORY_NOT_EMPTY`. A deleted category cannot be restored.

### Listing FAQs

`GET /api/admin/faq` returns FAQs in camper order: category order, then FAQ order.

| Query            | Value                                                                     |
| ---------------- | ------------------------------------------------------------------------- |
| `category`       | Category UUID                                                             |
| `status`         | `published` or `hidden`; omit for both                                    |
| `keyword`        | Literal, case-insensitive match on question or answer, max 100 characters |
| `includeDeleted` | `true` or `false` (default)                                               |
| `limit`          | 1 to 100, default 20                                                      |
| `cursor`         | `nextCursor` from the previous page; `null` there means the last page     |

Cursors are opaque. Keep the other filters unchanged between pages, and start again from the first page after a reorder.

### Writing FAQs

- New FAQs are hidden unless `isPublished` is `true`. Publish or hide with `PATCH { "isPublished": true | false }`.
- Answers are trimmed and their line breaks normalized to `\n` before the length check. Nothing else is removed, so render answers, questions, and category names as text, never as HTML.
- A `categoryId` that is missing or deleted returns `VALIDATION_ERROR` on `categoryId`.
- New, moved, and restored FAQs go to the end of their category. Change positions only with `PUT /api/admin/faq/order`; `sortOrder` in a body is rejected.
- Restoring keeps the previous `isPublished` value. If the FAQ's category has been deleted since, send another `categoryId`.
- Editing a deleted FAQ, deleting it again, or restoring one that is not deleted returns `404 NOT_FOUND`.
- Every write sets `updatedBy`. Deleting also sets `deletedBy`, and restoring clears it. Categories have no audit columns.

### Reordering

```json
{ "target": "categories", "ids": ["<uuid>", "..."] }
```

```json
{ "target": "faqs", "categoryId": "<uuid>", "ids": ["<uuid>", "..."] }
```

`ids` must list every non-deleted category, or every non-deleted FAQ in the category (hidden ones included), exactly once. Positions become `0..n-1` in one transaction. Any other list returns `VALIDATION_ERROR` on `ids` and changes nothing, which also happens when another admin has just added or deleted an item: reload and try again.

Deletes can leave gaps in `sortOrder` until the next reorder. Sort by `sortOrder`, then `id`.

### When campers see a change

The server does not cache FAQs, so the next uncached `GET /api/faq` has the change. A camper's browser can reuse its copy for 60 seconds, and for 30 more while it refreshes in the background.

---

## Shared Error Codes

| Status | Code                 | Meaning                                                                 |
| ------ | -------------------- | ----------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`   | Invalid input or query parameter (`details` maps field name -> message) |
| 401    | `UNAUTHORIZED`       | Missing or invalid session                                              |
| 401    | `SESSION_EXPIRED`    | Session has expired (cookie cleared)                                    |
| 403    | `FORBIDDEN`          | Non-admin calling an Admin endpoint or cross-origin mutation            |
| 404    | `NOT_FOUND`          | Target FAQ or category does not exist                                   |
| 409    | `CATEGORY_NOT_EMPTY` | Attempted to delete a category that still has non-deleted FAQs          |
| 413    | `PAYLOAD_TOO_LARGE`  | Admin request body is over 64 KB                                        |
| 500    | `INTERNAL_ERROR`     | Unexpected database or server failure                                   |
