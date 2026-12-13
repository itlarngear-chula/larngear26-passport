# FAQ API Contract (`[06]`)

Shared validation limits and cache settings live in `src/config/faq-rules.ts` (`FAQ_RULES`).

- `categoryNameMax`: `100`
- `questionMax`: `300`
- `answerMax`: `5000`
- `searchQueryMax`: `100`
- `allowedFormatting`: `plain-text-with-linebreaks` (HTML tags, `<script>`, `<style>`, and unsafe URI schemes are stripped)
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

All endpoints require an Admin session (`requireAdmin`, returning `403 FORBIDDEN` for campers). All mutations (`POST`, `PATCH`, `PUT`, `DELETE`) also enforce `requireSameOrigin`. Responses use `Cache-Control: no-store`. Changes become visible on `GET /api/faq` within the documented 60-second camper cache window.

### Categories

- **`GET /api/admin/faq/categories`** (optional `?includeDeleted=true`): returns `{ categories }`.
- **`POST /api/admin/faq/categories`**: body `{ name, sortOrder? }` -> `201 Created` `{ category }`.
- **`PATCH /api/admin/faq/categories/:id`**: body `{ name?, sortOrder? }` -> `200 OK` `{ category }` (or `404 NOT_FOUND`).
- **`DELETE /api/admin/faq/categories/:id`**: soft-deletes the category. Returns `409 CATEGORY_NOT_EMPTY` if any non-deleted FAQs still belong to it.

### FAQs

- **`GET /api/admin/faq`**: supports `?categoryId=<uuid>&status=all|published|hidden&q=<keyword>&includeDeleted=true|false&limit=1..100&offset=0..10000`. Returns `{ items, pagination: { limit, offset, total, hasMore, nextOffset } }`.
- **`POST /api/admin/faq`**: body `{ categoryId, question, answer, sortOrder?, isPublished? }` -> sanitizes `answer`, records `updatedBy`, returns `201 Created` `{ faq }`.
- **`PATCH /api/admin/faq/:id`**: body `{ categoryId?, question?, answer?, sortOrder?, isPublished? }` -> sanitizes `answer` if provided, records `updatedBy`, returns `200 OK` `{ faq }`.
- **`DELETE /api/admin/faq/:id`**: soft-deletes the FAQ (`deletedAt`, `deletedBy`, `updatedBy`) -> `200 OK` `{ faq }`.
- **`POST /api/admin/faq/:id/restore`**: restores a soft-deleted FAQ (clears `deletedAt` and `deletedBy`, updates `updatedBy`) -> `200 OK` `{ faq }`.

### Reordering

- **`PUT /api/admin/faq/order`**:
  - Categories: `{ "target": "categories", "ids": ["<uuid>", ...] }`
  - FAQs within a category: `{ "target": "faqs", "categoryId": "<uuid>", "ids": ["<uuid>", ...] }`
  - Rejects empty or duplicate `ids` with `400 VALIDATION_ERROR`, missing IDs with `404 NOT_FOUND`, and writes sequential `sort_order` values `0..n-1`.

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
| 500    | `INTERNAL_ERROR`     | Unexpected database or server failure                                   |
