# FAQ Database Schema (`[06]` IT-06-BE-01)

Stores FAQ categories and questions/answers for **Larngear 26 Passport**. Built as a new migration without modifying prior migrations.

- **Migration:** `supabase/migrations/20261212171600_faq.sql`
- **Seed Data:** `data/faq-seed.json`
- **Seed Script:** `scripts/seed-faq.ts` (`pnpm seed:faq`)
- **Tests:** `supabase/tests/faq.test.sql` (pgTAP), `tests/faq-seed.test.ts` (seed validator)
- **Depends on:** `[01]` (`public.admins`, `public.set_updated_at()`)

---

## Tables

### 1. `public.faq_categories`

Categories used to group and order FAQs. Rows are soft-deleted via `deleted_at` and never physically removed.

| Column       | Type          | Nullable | Default             | Constraints / FK                                                                         | Read / Write Rules                                                                                                          |
| ------------ | ------------- | -------- | ------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `uuid`        | No       | `gen_random_uuid()` | Primary key                                                                              | Read: campers (non-deleted categories with published FAQs), admins (all). Write: DB-generated; immutable (enforced by API). |
| `name`       | `text`        | No       | —                   | `CHECK (btrim(name, E' \t\n\r') <> '' AND char_length(name) <= 100)`, unique active name | Read: campers & admins. Write: admins only.                                                                                 |
| `sort_order` | `integer`     | No       | `0`                 | `CHECK (sort_order >= 0)`                                                                | Read: campers & admins. Write: admins only.                                                                                 |
| `created_at` | `timestamptz` | No       | `now()`             | —                                                                                        | Read: admins. Write: DB-generated; immutable (enforced by API).                                                             |
| `updated_at` | `timestamptz` | No       | `now()`             | Auto-updated via `trg_faq_categories_updated_at`                                         | Read: campers (for cache freshness) & admins. Write: DB trigger on update.                                                  |
| `deleted_at` | `timestamptz` | Yes      | `NULL`              | —                                                                                        | Read: hidden from campers; visible to admins. Write: admins only (blocked if category has active FAQs).                     |

### 2. `public.faqs`

Individual FAQ entries linked to a category. Defaults to unpublished (`is_published = false`) so drafts stay hidden until an admin publishes them.

| Column         | Type          | Nullable | Default             | Constraints / FK                                                             | Read / Write Rules                                                                                       |
| -------------- | ------------- | -------- | ------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `id`           | `uuid`        | No       | `gen_random_uuid()` | Primary key                                                                  | Read: campers (published, non-deleted), admins (all). Write: DB-generated; immutable (enforced by API).  |
| `category_id`  | `uuid`        | No       | —                   | FK → `public.faq_categories(id)` `ON DELETE RESTRICT`                        | Read: campers & admins. Write: admins only.                                                              |
| `question`     | `text`        | No       | —                   | `CHECK (btrim(question, E' \t\n\r') <> '' AND char_length(question) <= 300)` | Read: campers (published, non-deleted), admins (all). Write: admins only.                                |
| `answer`       | `text`        | No       | —                   | `CHECK (btrim(answer, E' \t\n\r') <> '' AND char_length(answer) <= 5000)`    | Read: campers (published, non-deleted), admins (all). Write: admins only (sanitized in `BE-02`/`BE-03`). |
| `sort_order`   | `integer`     | No       | `0`                 | `CHECK (sort_order >= 0)`                                                    | Read: campers & admins. Write: admins only.                                                              |
| `is_published` | `boolean`     | No       | `false`             | —                                                                            | Read: campers only see `true`; admins see all. Write: admins only.                                       |
| `created_at`   | `timestamptz` | No       | `now()`             | —                                                                            | Read: admins. Write: DB-generated; immutable (enforced by API).                                          |
| `updated_at`   | `timestamptz` | No       | `now()`             | Auto-updated via `trg_faqs_updated_at`                                       | Read: campers (cache timestamp) & admins. Write: DB trigger on update.                                   |
| `updated_by`   | `uuid`        | Yes      | `NULL`              | FK → `public.admins(id)` `ON DELETE RESTRICT`                                | Read: admins only. Write: server sets to `session.adminId` on admin create/edit.                         |
| `deleted_at`   | `timestamptz` | Yes      | `NULL`              | —                                                                            | Read: hidden from campers; visible to admins. Write: admins only.                                        |
| `deleted_by`   | `uuid`        | Yes      | `NULL`              | FK → `public.admins(id)` `ON DELETE RESTRICT`                                | Read: admins only. Write: server sets to `session.adminId` on soft delete.                               |

> **Admin offboarding note:** Because `admins.auth_user_id` uses `ON DELETE CASCADE` while `faqs.updated_by` and `faqs.deleted_by` use `ON DELETE RESTRICT`, deleting an admin's Supabase Auth user who has edited or deleted FAQs will fail with an FK violation. Ban the admin in Supabase Auth rather than deleting the Auth user unless references are reassigned first.

---

## Check Constraints & Indexes

- **`uq_faq_categories_active_name`**: `UNIQUE (lower(btrim(name, E' \t\n\r'))) WHERE deleted_at IS NULL` — rejects duplicate active category names (case and ASCII whitespace insensitive) while allowing a soft-deleted name to be reused.
- **`trg_faq_categories_block_nonempty_soft_delete`**: `BEFORE UPDATE OF deleted_at ON public.faq_categories` — raises `23503` if a soft-delete is attempted while non-deleted FAQs still reference that category.
- **`idx_faq_categories_active_sort`**: `(sort_order, id) WHERE deleted_at IS NULL` — ordered active category listing.
- **`idx_faqs_category_sort`**: `(category_id, sort_order, id)` — ordered FAQs per category.
- **`idx_faqs_published_active`**: `(is_published, deleted_at)` — camper published-only filtering.
- **`idx_faqs_updated_by`** & **`idx_faqs_deleted_by`**: partial FK indexes on `updated_by` and `deleted_by`.
- **`chk_faqs_deleted_by_requires_deleted_at`**: `deleted_by IS NULL OR deleted_at IS NOT NULL`.
- **Length limits:** category `name <= 100`, `question <= 300`, `answer <= 5000` (with ASCII whitespace blank rejection; route validators in `BE-02`/`BE-03` should also reject Unicode-only blank strings).

---

## Seeding

`data/faq-seed.json` stores versioned initial categories and FAQs with deterministic UUIDs. `scripts/seed-faq.ts` validates the entire file before inserting with `onConflict: "id"` and `ignoreDuplicates: true` (bootstrap-only), so re-running never creates duplicates and never overwrites admin edits. Unknown CLI flags (for example a mistyped `--dryrun`) are rejected before any database call.

Requires Node `23.6+` (or Node `22.6+` with `--experimental-strip-types`) and `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`:

```bash
# Validate only (no database writes)
pnpm seed:faq --dry-run

# Idempotent upsert into Supabase
pnpm seed:faq
```

---

## Security & Access Model

- Row-Level Security (RLS) is enabled with no policies, and `REVOKE ALL` removes `anon` and `authenticated` table grants on both `public.faq_categories` and `public.faqs`.
- Both tables are service-role only by default; route handlers (`requireAuth` / `requireAdmin`) enforce access, with any follow-up DB policies tracked in `IT-06-BE-04` (`IT-174`).

---

## Testing

- **DB constraints & grants:** `supabase/tests/faq.test.sql` (17 pgTAP assertions, run via `pnpm supabase test db`).
- **Seed validation:** `tests/faq-seed.test.ts` (run via `pnpm test`).
