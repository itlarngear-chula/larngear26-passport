# FAQ API Contract (`[06]`)

Shared validation limits and cache settings live in `src/config/faq-rules.ts` (`FAQ_RULES`).

- `categoryNameMax`: `100`
- `questionMax`: `300`
- `answerMax`: `5000`
- `searchQueryMax`: `100`
- `allowedFormatting`: `plain-text-with-linebreaks` (real HTML tags, `<script>`, `<style>`, and unsafe URI schemes are stripped while normal `<` / `>` comparisons and email angle brackets are preserved; frontend must render answers as plain text and never use `dangerouslySetInnerHTML`)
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
