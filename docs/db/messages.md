# Messages Database Schema (`[03]` IT-03-BE-01)

Stores house messages, house-targeted announcements, and camp-wide broadcasts for the **House Message Board** feature. Built as a new migration on top of `[01]` (`identity`) without modifying prior migrations.

- **Migration:** `supabase/migrations/20261208144610_messages.sql`
- **Depends on:** `[01]` (`public.houses`, `public.campers`, `public.admins`, `auth.users`)

---

## Table: `public.messages`

Broadcasts are stored as **one row** with `house_id = NULL` (rather than 8 copies), so editing or soft-deleting a broadcast updates every house atomically. Rows are soft-deleted via `deleted_at` and never physically removed.

| Column             | Type          | Nullable | Default             | Constraints / FK                               | Read / Write Rules                                                                                                         |
| ------------------ | ------------- | -------- | ------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `id`               | `uuid`        | No       | `gen_random_uuid()` | Primary key                                    | Read: campers (own house + broadcasts, non-deleted), admins (all). Write: DB-generated on insert; immutable.               |
| `house_id`         | `uuid`        | Yes      | `NULL`              | FK → `public.houses(id)` `ON DELETE RESTRICT`  | Read: campers (own house or `NULL`), admins (all). Write: camper insert = own house from session; admin = house or `NULL`. |
| `kind`             | `text`        | No       | —                   | `CHECK (kind IN ('message', 'announcement'))`  | Read: campers & admins. Write: camper = `'message'` only; admin = `'announcement'` only; immutable after insert.           |
| `author_camper_id` | `uuid`        | Yes      | `NULL`              | FK → `public.campers(id)` `ON DELETE RESTRICT` | Read: API maps to approved public fields (`displayName`, `avatarKey`). Write: set from session for camper messages only.   |
| `author_admin_id`  | `uuid`        | Yes      | `NULL`              | FK → `public.admins(id)` `ON DELETE RESTRICT`  | Read: campers see fixed admin label (D1); admins see author identity. Write: set from session for admin announcements.     |
| `content`          | `text`        | No       | —                   | `CHECK (btrim(content, E' \t\n\r') <> '')`     | Read: campers (non-deleted), admins (all). Write: camper (own message within edit window), admin (any message).            |
| `created_at`       | `timestamptz` | No       | `now()`             | —                                              | Read: campers & admins. Write: DB-generated on insert; immutable.                                                          |
| `edited_at`        | `timestamptz` | Yes      | `NULL`              | —                                              | Read: campers & admins (shows "edited" indicator). Write: server sets on content edit only (not on soft delete).           |
| `deleted_at`       | `timestamptz` | Yes      | `NULL`              | —                                              | Read: hidden from campers (filtered out); visible to admins. Write: camper (own within window) or admin (any).             |
| `deleted_by`       | `uuid`        | Yes      | `NULL`              | FK → `auth.users(id)` `ON DELETE SET NULL`     | Read: admins only (audit/moderation). Write: server sets to actor's `auth.users.id` on soft delete.                        |

---

## Check Constraints

1. **`chk_messages_single_author`**: `num_nonnulls(author_camper_id, author_admin_id) = 1`
   - Rejects rows with both authors set or neither author set.
2. **`chk_messages_kind_and_author`**:
   ```sql
   (kind = 'message' AND house_id IS NOT NULL AND author_camper_id IS NOT NULL)
   OR (kind = 'announcement' AND author_admin_id IS NOT NULL)
   ```
   - Rejects camper-authored announcements, camper broadcasts (`kind = 'message'` with `house_id IS NULL`), and admin-authored regular messages.
3. **`chk_messages_deleted_by_requires_deleted_at`**: `deleted_by IS NULL OR deleted_at IS NOT NULL`
   - Prevents setting `deleted_by` on an active (non-deleted) message while remaining compatible with `ON DELETE SET NULL`.
4. **Inline `content` check**: `btrim(content, E' \t\n\r') <> ''`
   - Rejects empty or whitespace-only (including spaces, tabs, and newlines) message bodies.

---

## Indexes & `EXPLAIN` Verification

| Index                               | Definition                                                                          | Purpose                                                    |
| ----------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `idx_messages_house_created_at`     | `(house_id, created_at DESC, id) WHERE deleted_at IS NULL AND house_id IS NOT NULL` | Main house feed read path + keyset cursor pagination       |
| `idx_messages_broadcast_created_at` | `(created_at DESC, id) WHERE deleted_at IS NULL AND house_id IS NULL`               | Camp-wide broadcast feed read path + cursor pagination     |
| `idx_messages_author_camper_id`     | `(author_camper_id, created_at DESC) WHERE author_camper_id IS NOT NULL`            | Per-camper rate limiting (`BE-02`) and Wrap stats (`[04]`) |

> **Cursor pagination note for `IT-03-BE-02`:** Both feed indexes order by `(created_at DESC, id ASC)`. Keep tie-breaking in `ORDER BY created_at DESC, id ASC` (not `id DESC`) so Postgres can use index order directly without an extra sort.

### `EXPLAIN (ANALYZE, BUFFERS)` — "My House + Broadcasts, Newest First"

Verified on local PostgreSQL 17 with 10,000 house messages across 8 houses (10% soft-deleted) and 100 broadcasts after `ANALYZE public.messages;`:

#### 1. `OR` Query (compatible with PostgREST `.or()`)

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, house_id, kind, content, created_at
FROM public.messages
WHERE deleted_at IS NULL
  AND (house_id = '00000000-0000-4000-8000-000000000001' OR house_id IS NULL)
ORDER BY created_at DESC, id
LIMIT 20;
```

```text
Limit  (cost=305.19..305.24 rows=20 width=61) (actual time=0.639..0.645 rows=20 loops=1)
  Buffers: shared hit=192
  ->  Sort  (cost=305.19..308.20 rows=1205 width=61) (actual time=0.638..0.639 rows=20 loops=1)
        Sort Key: created_at DESC, id
        Sort Method: top-N heapsort  Memory: 27kB
        Buffers: shared hit=192
        ->  Bitmap Heap Scan on messages  (cost=81.92..273.12 rows=1205 width=61) (actual time=0.136..0.473 rows=1100 loops=1)
              Recheck Cond: (((house_id = '00000000-0000-4000-8000-000000000001'::uuid) AND (deleted_at IS NULL)) OR ((deleted_at IS NULL) AND (house_id IS NULL)))
              Heap Blocks: exact=176
              Buffers: shared hit=192
              ->  BitmapOr  (cost=81.92..81.92 rows=1216 width=0) (actual time=0.064..0.064 rows=0 loops=1)
                    Buffers: shared hit=16
                    ->  Bitmap Index Scan on idx_messages_house_created_at  (cost=0.00..72.73 rows=1126 width=0) (actual time=0.057..0.057 rows=1202 loops=1)
                          Index Cond: (house_id = '00000000-0000-4000-8000-000000000001'::uuid)
                          Buffers: shared hit=15
                    ->  Bitmap Index Scan on idx_messages_broadcast_created_at  (cost=0.00..8.59 rows=90 width=0) (actual time=0.006..0.007 rows=151 loops=1)
                          Buffers: shared hit=1
Planning Time: 0.193 ms
Execution Time: 0.668 ms
```

#### 2. `UNION ALL` Query (Zero-Sort `Merge Append` via RPC / Direct SQL)

```sql
EXPLAIN (ANALYZE, BUFFERS)
(
  SELECT id, house_id, kind, content, created_at
  FROM public.messages
  WHERE deleted_at IS NULL AND house_id = '00000000-0000-4000-8000-000000000001'
  ORDER BY created_at DESC, id
  LIMIT 20
)
UNION ALL
(
  SELECT id, house_id, kind, content, created_at
  FROM public.messages
  WHERE deleted_at IS NULL AND house_id IS NULL
  ORDER BY created_at DESC, id
  LIMIT 20
)
ORDER BY created_at DESC, id
LIMIT 20;
```

```text
Limit  (cost=0.44..24.41 rows=20 width=61) (actual time=0.027..0.050 rows=20 loops=1)
  Buffers: shared hit=40
  ->  Merge Append  (cost=0.44..48.39 rows=40 width=61) (actual time=0.027..0.048 rows=20 loops=1)
        Sort Key: messages.created_at DESC, messages.id
        Buffers: shared hit=40
        ->  Limit  (cost=0.29..14.17 rows=20 width=61) (actual time=0.020..0.037 rows=16 loops=1)
              Buffers: shared hit=29
              ->  Index Scan using idx_messages_house_created_at on messages  (cost=0.29..781.98 rows=1126 width=61) (actual time=0.020..0.036 rows=16 loops=1)
                    Index Cond: (house_id = '00000000-0000-4000-8000-000000000001'::uuid)
                    Buffers: shared hit=29
        ->  Limit  (cost=0.14..33.81 rows=20 width=61) (actual time=0.006..0.009 rows=5 loops=1)
              Buffers: shared hit=11
              ->  Index Scan using idx_messages_broadcast_created_at on messages messages_1  (cost=0.14..151.65 rows=90 width=61) (actual time=0.006..0.008 rows=5 loops=1)
                    Buffers: shared hit=11
Planning Time: 0.088 ms
Execution Time: 0.065 ms
```

---

## Security / RLS

- Row-Level Security (RLS) is **enabled (deny-by-default)** on `public.messages` with no policies yet.
- Role-based RLS policies for campers and admins will be added in `IT-03-BE-04` (`IT-139`).

---

## Out of Scope

- RLS policies → `IT-03-BE-04` (`IT-139`)
- Camper and Admin message API routes → `IT-03-BE-02` (`IT-137`), `IT-03-BE-03` (`IT-138`)
- Camper profile or house detail columns → `[02]` (`IT-02-BE-01`)
