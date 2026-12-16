# Messages Database Schema (`[03]` IT-03-BE-01)

Stores house messages, house-targeted announcements, and camp-wide broadcasts for the **House Message Board** feature. Built as a new migration on top of `[01]` (`identity`) without modifying prior migrations.

- **Migration:** `supabase/migrations/20261212085300_messages.sql`
- **Follow-up migration:** `supabase/migrations/20261213090000_messages_storage_permissions.sql` (explicit application grants, soft-delete-only app access, house FK index)
- **Tests:** `supabase/tests/messages.test.sql` (pgTAP, run via `pnpm supabase test db`)
- **Depends on:** `[01]` (`public.houses`, `public.campers`, `public.admins`)

---

## Table: `public.messages`

Broadcasts are stored as **one row** with `house_id = NULL` (rather than 8 copies), so editing or soft-deleting a broadcast updates every house atomically. Application deletes set `deleted_at`; the application service role has no DELETE or TRUNCATE privilege. A database owner can still perform deliberate maintenance. These grants do not prevent a privileged migration or future grant from changing access.

| Column                 | Type          | Nullable | Default             | Constraints / FK                                                            | Read / Write Rules                                                                                                                 |
| ---------------------- | ------------- | -------- | ------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `id`                   | `uuid`        | No       | `gen_random_uuid()` | Primary key                                                                 | Read: campers (own house + broadcasts, non-deleted), admins (all). Write: DB-generated on insert; immutable (enforced by API).     |
| `house_id`             | `uuid`        | Yes      | `NULL`              | FK → `public.houses(id)` `ON DELETE RESTRICT`                               | Read: campers (own house or `NULL`), admins (all). Write: camper insert = own house from session; admin = house or `NULL`.         |
| `kind`                 | `text`        | No       | —                   | `CHECK (kind IN ('message', 'announcement'))`                               | Read: campers & admins. Write: camper = `'message'` only; admin = `'announcement'` only; immutable after insert (enforced by API). |
| `author_camper_id`     | `uuid`        | Yes      | `NULL`              | FK → `public.campers(id)` `ON DELETE RESTRICT`                              | Read: API maps to approved public fields (`displayName`, `avatarKey`). Write: set from session for camper messages only.           |
| `author_admin_id`      | `uuid`        | Yes      | `NULL`              | FK → `public.admins(id)` `ON DELETE RESTRICT`                               | Read: campers see fixed admin label (D1); admins see author identity. Write: set from session for admin announcements.             |
| `content`              | `text`        | No       | —                   | `CHECK (btrim(content, E' \t\n\r') <> '' AND char_length(content) <= 2000)` | Read: campers (non-deleted), admins (all). Write: camper (own message within edit window), admin (any message).                    |
| `created_at`           | `timestamptz` | No       | `now()`             | —                                                                           | Read: campers & admins. Write: DB-generated on insert; immutable (enforced by API).                                                |
| `edited_at`            | `timestamptz` | Yes      | `NULL`              | —                                                                           | Read: campers & admins (shows "edited" indicator). Write: server sets on content edit only (not on soft delete).                   |
| `deleted_at`           | `timestamptz` | Yes      | `NULL`              | —                                                                           | Read: hidden from campers (filtered out); visible to admins. Write: camper (own within window) or admin (any).                     |
| `deleted_by_camper_id` | `uuid`        | Yes      | `NULL`              | FK → `public.campers(id)` `ON DELETE RESTRICT`                              | Read: admins only (audit/moderation). Write: server sets to `session.camperId` when a camper soft-deletes their own message.       |
| `deleted_by_admin_id`  | `uuid`        | Yes      | `NULL`              | FK → `public.admins(id)` `ON DELETE RESTRICT`                               | Read: admins only (audit/moderation). Write: server sets to `session.adminId` when an admin soft-deletes a message.                |

> **Admin offboarding note:** Because `admins.auth_user_id` uses `ON DELETE CASCADE` while `messages.author_admin_id` and `messages.deleted_by_admin_id` use `ON DELETE RESTRICT`, deleting a Supabase Auth user for an admin who has posted or moderated messages will fail with an FK violation. To offboard an admin, ban the account in Supabase Auth rather than deleting the Auth user unless their announcements and moderation references are reassigned first. Also revoke the Admin's application sessions; banning Auth alone does not invalidate the separate opaque-cookie sessions.

---

## Check Constraints

1. **`chk_messages_single_author`**: `num_nonnulls(author_camper_id, author_admin_id) = 1`
   - Rejects rows with both authors set or neither author set.
2. **`chk_messages_kind_and_author`**:
   ```sql
   (kind = 'message' AND author_camper_id IS NOT NULL
       AND ((decoration IS NULL AND house_id IS NOT NULL)
            OR (decoration IS NOT NULL AND house_id IS NULL)))
   OR (kind = 'announcement' AND author_admin_id IS NOT NULL AND decoration IS NULL)
   ```
   - Legacy Camper messages belong to a house and have no decoration. Camper posts on the [shared Christmas tree](#shared-christmas-tree-entries) have a decoration and a null house.
   - Admin announcements have no decoration. To select camp-wide broadcasts, filter by both `kind = 'announcement'` and `house_id IS NULL`.
3. **`chk_messages_deleted_by_single`**: `num_nonnulls(deleted_by_camper_id, deleted_by_admin_id) <= 1`
   - Ensures at most one soft-delete actor (camper or admin) is recorded.
4. **`chk_messages_deleted_by_requires_deleted_at`**: `(deleted_by_camper_id IS NULL AND deleted_by_admin_id IS NULL) OR deleted_at IS NOT NULL`
   - Prevents setting a soft-delete actor on an active (non-deleted) message.
5. **Inline `content` check**: `btrim(content, E' \t\n\r') <> '' AND char_length(content) <= 2000`
   - Rejects empty/ASCII-whitespace-only bodies and caps storage size at 2,000 PostgreSQL characters at the DB layer. This is a defensive storage ceiling, not an approved UI/API limit. IT-134 currently recommends 500 characters and has no recorded confirmation; BE-02 must confirm D4 and enforce its product limit in shared rules. Keeping a higher storage ceiling allows the API to impose a stricter limit. Route-level validation in `IT-03-BE-02` should also reject Unicode-only blank strings (e.g. NBSP `U+00A0`, zero-width space `U+200B`, ideographic space `U+3000`).

---

## Indexes & `EXPLAIN` Verification

| Index                               | Definition                                                                               | Purpose                                                    |
| ----------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `idx_messages_house_created_at`     | `(house_id, created_at DESC, id DESC) WHERE deleted_at IS NULL AND house_id IS NOT NULL` | Main house feed read path + keyset cursor pagination       |
| `idx_messages_broadcast_created_at` | `(created_at DESC, id DESC) WHERE deleted_at IS NULL AND house_id IS NULL`               | Camp-wide broadcast feed read path + cursor pagination     |
| `idx_messages_author_camper_id`     | `(author_camper_id, created_at DESC) WHERE author_camper_id IS NOT NULL`                 | Per-camper rate limiting (`BE-02`) and Wrap stats (`[04]`) |
| `idx_messages_author_admin_id`      | `(author_admin_id) WHERE author_admin_id IS NOT NULL`                                    | Supporting FK index for `admins` lookups and delete checks |
| `idx_messages_deleted_by_camper_id` | `(deleted_by_camper_id) WHERE deleted_by_camper_id IS NOT NULL`                          | Supporting FK index for camper soft-delete references      |
| `idx_messages_deleted_by_admin_id`  | `(deleted_by_admin_id) WHERE deleted_by_admin_id IS NOT NULL`                            | Supporting FK index for admin soft-delete references       |

> **Cursor pagination note for `IT-03-BE-02`:** Both feed indexes order by `(created_at DESC, id DESC)`. Use `ORDER BY created_at DESC, id DESC` with the row comparison cursor `(created_at, id) < ($cursorTs, $cursorId)` on direct SQL / RPC paths so Postgres can use clean index bounds without an extra sort.

### `EXPLAIN (ANALYZE, BUFFERS)` — "My House + Broadcasts, Newest First"

The SQL examples include the current announcement filter so shared-tree posts do not appear as legacy broadcasts. The output below is from the legacy-only baseline.

Verified on PostgreSQL 17 (`ghcr.io/supabase/postgres:17.12.0.006`) with 10,000 house messages across 8 houses (10% soft-deleted) and 100 broadcasts after `ANALYZE public.messages;`:

#### 1. `OR` Query (compatible with PostgREST `.or()`)

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, house_id, kind, content, created_at
FROM public.messages
WHERE deleted_at IS NULL
  AND (house_id = '00000000-0000-4000-8000-000000000001' OR (house_id IS NULL AND kind = 'announcement'))
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

```text
Limit  (cost=268.19..268.24 rows=20 width=61) (actual time=0.514..0.517 rows=20 loops=1)
  Buffers: shared hit=162
  ->  Sort  (cost=268.19..271.20 rows=1205 width=61) (actual time=0.513..0.514 rows=20 loops=1)
        Sort Key: created_at DESC, id DESC
        Sort Method: top-N heapsort  Memory: 27kB
        Buffers: shared hit=162
        ->  Bitmap Heap Scan on messages  (cost=73.92..236.12 rows=1205 width=61) (actual time=0.076..0.349 rows=1100 loops=1)
              Recheck Cond: (((house_id = '00000000-0000-4000-8000-000000000001'::uuid) AND (deleted_at IS NULL)) OR ((deleted_at IS NULL) AND (house_id IS NULL)))
              Heap Blocks: exact=147
              Buffers: shared hit=162
              ->  BitmapOr  (cost=73.92..73.92 rows=1216 width=0) (actual time=0.045..0.045 rows=0 loops=1)
                    Buffers: shared hit=15
                    ->  Bitmap Index Scan on idx_messages_house_created_at  (cost=0.00..64.73 rows=1126 width=0) (actual time=0.041..0.042 rows=1002 loops=1)
                          Index Cond: (house_id = '00000000-0000-4000-8000-000000000001'::uuid)
                          Buffers: shared hit=14
                    ->  Bitmap Index Scan on idx_messages_broadcast_created_at  (cost=0.00..8.59 rows=90 width=0) (actual time=0.003..0.003 rows=101 loops=1)
                          Buffers: shared hit=1
Planning Time: 0.259 ms
Execution Time: 0.543 ms
```

#### 2. `UNION ALL` Query (Zero-Sort `Merge Append` via RPC / Direct SQL)

```sql
EXPLAIN (ANALYZE, BUFFERS)
(
  SELECT id, house_id, kind, content, created_at
  FROM public.messages
  WHERE deleted_at IS NULL AND house_id = '00000000-0000-4000-8000-000000000001'
  ORDER BY created_at DESC, id DESC
  LIMIT 20
)
UNION ALL
(
  SELECT id, house_id, kind, content, created_at
  FROM public.messages
  WHERE deleted_at IS NULL AND house_id IS NULL AND kind = 'announcement'
  ORDER BY created_at DESC, id DESC
  LIMIT 20
)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

```text
Limit  (cost=0.44..22.68 rows=20 width=61) (actual time=0.011..0.020 rows=20 loops=1)
  Buffers: shared hit=9
  ->  Merge Append  (cost=0.44..44.91 rows=40 width=61) (actual time=0.011..0.018 rows=20 loops=1)
        Sort Key: messages.created_at DESC, messages.id DESC
        Buffers: shared hit=9
        ->  Limit  (cost=0.29..11.98 rows=20 width=61) (actual time=0.007..0.012 rows=16 loops=1)
              Buffers: shared hit=5
              ->  Index Scan using idx_messages_house_created_at on messages  (cost=0.29..658.98 rows=1126 width=61) (actual time=0.007..0.011 rows=16 loops=1)
                    Index Cond: (house_id = '00000000-0000-4000-8000-000000000001'::uuid)
                    Buffers: shared hit=5
        ->  Limit  (cost=0.14..32.52 rows=20 width=61) (actual time=0.003..0.005 rows=5 loops=1)
              Buffers: shared hit=4
              ->  Index Scan using idx_messages_broadcast_created_at on messages messages_1  (cost=0.14..145.84 rows=90 width=61) (actual time=0.003..0.004 rows=5 loops=1)
                    Buffers: shared hit=4
Planning Time: 0.132 ms
Execution Time: 0.034 ms
```

---

## Reproducible local verification

With Docker Desktop and the local Supabase database running, execute from the repository root:

```powershell
./scripts/test-messages-db.ps1
```

The runner creates two uniquely named temporary databases in the local container, applies the actual migration files, and drops only those databases in its finally block. It does not reset or migrate the app's main database.

- **Fresh:** apply every migration without seed.sql, then run the pgTAP suite.
- **Upgrade:** apply the PR #3 schema, insert an existing broadcast, apply the follow-up migration, and assert that the broadcast survives unchanged. Keep that unrelated row present during the pgTAP suite and benchmark, then verify it is still unchanged afterwards.
- Both paths run `supabase/benchmarks/messages-explain.sql`, which creates 10,000 house messages and 100 broadcasts, uses normal planner settings, prints both EXPLAIN plans, and rolls back its fixtures.
- Tests use real PostgreSQL and actual database roles. The isolated databases provide a minimal `auth.users(id, email)` FK fixture rather than bootstrapping the entire Supabase Auth service. This verifies schema/migration behavior, not Auth or HTTP integration.
- The pgTAP suite asserts soft-delete persistence, content boundaries (including Thai text), RLS enabled, all client table privileges denied, actual role access failures, service-role inserts/soft-deletes, and DELETE/TRUNCATE rejection.

Observed on 13 December 2026: **33/33 assertions passed in each database**, the existing broadcast survived the upgrade, and test messages rolled back. The UNION ALL plan used Merge Append with both feed indexes. The OR plan chose BitmapOr using the house FK index and broadcast index; planner choice can differ with data and statistics. The earlier plans above are retained as the PR #3 baseline, not represented as results of the new run.

The additional `idx_messages_house_id` indexes all non-null house references, including soft-deleted rows, so house FK checks are not limited to active-feed rows.

## Security & Access Model

- Row-Level Security (RLS) is enabled with no policies, and `REVOKE ALL ON public.messages FROM anon, authenticated` removes direct client Data API grants.
- Explicit grants allow `service_role` SELECT, INSERT and UPDATE; DELETE and TRUNCATE are revoked. Ownership and edit-window restrictions are not enforced by these grants.
- Because camper auth (`IT-01-BE-02`) uses an opaque `lg_passport_session` cookie with service-role DB access rather than a Supabase JWT, `public.messages` is service-role only by default. Server route handlers (`requireCamper` / `requireAdmin`) enforce per-house and role authorization; whether any additional DB-level policies are needed remains tracked in `IT-03-BE-04` (`IT-139`).

---

## Testing

`supabase/tests/messages.test.sql` contains 33 pgTAP assertions and creates its own house, Camper and Admin fixtures inside a rolled-back transaction. Run it with `pnpm supabase test db supabase/tests/messages.test.sql` on a migrated local stack, or use the isolated runner above without modifying the app database. The INSERT/UPDATE shape tests execute as database owner unless a SET ROLE block says otherwise; they do not establish per-Camper authorization.

---

## Out of Scope

- Access-control verification / RLS follow-up → `IT-03-BE-04` (`IT-139`)
- Camper and Admin message API routes → `IT-03-BE-02` (`IT-137`), `IT-03-BE-03` (`IT-138`)
- Camper profile or house detail columns → `[02]` (`IT-02-BE-01`)

## BE-01 review verification (13 December 2026)

An independent code review found that the original soft-delete assertions counted the entire table. They now select only their own fixture IDs. The upgrade runner retains an existing broadcast throughout the tests and verifies that only test rows roll back; it also checks the actual passing assertion count against the TAP plan. No schema blocker was identified in that review.

Follow-up review confirmed that the isolation finding is resolved with no remaining blocker identified. Validation after the fix: fresh and upgrade pgTAP suites each passed 33 assertions, including pre-existing data preservation and both feed-index plans. The branch's 22 Node regression tests, production build, typecheck, full format check and diff check passed; lint had zero errors and four existing local-tool warnings. This BE-01 branch is based on PR #3/main and does not include the still-separate #5/#7 session/Admin stack.

## Shared Christmas Tree entries

Migration `20261213090100_messages_christmas_tree.sql` extends the existing table for the camp-wide tree defined in PR #23. Existing house messages and Admin announcements retain their original fields and behavior. Future tree queries should select only rows with a decoration, then filter by the current Thai date and `deleted_at IS NULL`.

| Column         | Type | Nullable | Purpose                                                                                                            |
| -------------- | ---- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `decoration`   | text | Yes      | One of sock, candy, letter, bell, snowman or cookie for tree entries. Null on existing messages and announcements. |
| `display_name` | text | Yes      | Required display label for tree entries. The API exposes it as name. It does not determine ownership.              |
| `tree_day`     | date | Yes      | Generated from created_at in Asia/Bangkok for tree entries. Null on other rows.                                    |

Tree entries have a Camper author and a null house ID. The database rejects padded or empty labels and bodies and uses the same UTF-16 length units as JavaScript, with limits of 10 and 120 after trimming. A partial unique index enforces one tree entry per Camper and Thai calendar day, including hidden entries, so concurrent inserts cannot both succeed. The active tree-date index supports the future feed. The API will set the author and posting timestamp using trusted server context and map a duplicate daily post to 429.

The local database runner retains the 33 schema checks and existing feed benchmark, adds 21 tree assertions per scenario, and checks that two concurrent service-role submissions for the same Camper and Thai day persist exactly one row after the runner observes the second insert waiting on the first transaction. The upgrade fixture verifies both a legacy Camper house message and an Admin broadcast survive. Sampling up to 12 items, setting isOwn and applying the HTTP error contract belong to IT-137.

If Admin moderation later hides a Camper's own entry, agree in IT-137/138 how FE learns that the daily allowance was consumed. PR #23 currently derives that state from a visible isOwn entry. The feed should never include hidden content merely to communicate posting eligibility.
