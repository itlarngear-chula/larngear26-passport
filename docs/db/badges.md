# Academic Badge Collection Database Schema (`[10]` `IT-10-BE-01`)

Migration: `supabase/migrations/20261218160000_badges.sql`
Seed script: `scripts/seed-badges.ts`
RLS & constraint test suite: `tests/rls/badges.sql`

---

## Tables

### `public.badge_booths`

Stores the 18 academic booths, their public display metadata, and their secret scan credentials (`qr_token` and `manual_code`).

| Column         | Type          | Constraints / Notes                                                                                                                                                    |
| -------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`           | `uuid`        | Primary key (`gen_random_uuid()`)                                                                                                                                      |
| `number`       | `integer`     | `NOT NULL UNIQUE`, `CHECK (number BETWEEN 1 AND 18)`                                                                                                                   |
| `name`         | `text`        | `NOT NULL`, non-blank, max 120 chars (badge title)                                                                                                                     |
| `abbreviation` | `text`        | `NOT NULL`, non-blank, max 32 chars (department code, e.g. `CP&CEDT`)                                                                                                  |
| `badge_image`  | `text`        | Nullable; when set, non-blank and max 500 chars                                                                                                                        |
| `qr_token`     | `text`        | `NOT NULL UNIQUE`, 16-128 chars; secret random token embedded in booth QR                                                                                              |
| `manual_code`  | `text`        | `NOT NULL UNIQUE`, `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$` (8 chars from A-Z and 2-9 excluding look-alikes `O`, `I`, `0`, `1`; regenerated together with `qr_token`) |
| `is_active`    | `boolean`     | `NOT NULL DEFAULT true`                                                                                                                                                |
| `updated_at`   | `timestamptz` | `NOT NULL DEFAULT now()`, auto-maintained by `trg_badge_booths_updated_at`                                                                                             |
| `updated_by`   | `uuid`        | Nullable FK -> `public.admins(id) ON DELETE RESTRICT`                                                                                                                  |

### `public.badge_scans`

Stores every successful badge collection event. Linked to `booth_id` (not `qr_token` or `manual_code`), so regenerating a booth's QR/manual code invalidates old codes immediately without affecting earlier scans.

| Column       | Type          | Constraints / Notes                                            |
| ------------ | ------------- | -------------------------------------------------------------- |
| `id`         | `uuid`        | Primary key (`gen_random_uuid()`)                              |
| `camper_id`  | `uuid`        | `NOT NULL`, FK -> `public.campers(id) ON DELETE CASCADE`       |
| `house_id`   | `uuid`        | `NOT NULL`, FK -> `public.houses(id) ON DELETE RESTRICT`       |
| `booth_id`   | `uuid`        | `NOT NULL`, FK -> `public.badge_booths(id) ON DELETE RESTRICT` |
| `scanned_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                       |

**Constraints & Indexes:**

- `uq_badge_scans_camper_booth`: `UNIQUE (camper_id, booth_id)` enforces that each camper earns each booth's badge at most once (regardless of QR vs manual method or concurrent requests).
- `idx_badge_scans_booth_id`: `(booth_id)` for per-booth scan counts.
- `idx_badge_scans_house_booth`: `(house_id, booth_id)` for per-house totals (via leftmost `house_id` prefix) and Admin per-house/per-booth summaries.

---

## Read-Only Views

### `public.badge_booths_public`

`WITH (security_invoker = true)` projection used for Camper badge listings (`GET /api/badges/me`).

- Exposes: `id`, `number`, `name`, `abbreviation`, `badge_image`, `is_active`, `updated_at`.
- Never exposes `qr_token`, `manual_code`, or `updated_by`.

### `public.badge_house_totals`

`WITH (security_invoker = true)` read-only aggregate view returning per-house unique camper-booth scan counts (counts only, no camper names or PII).

| Column         | Type      | Notes                                                                      |
| -------------- | --------- | -------------------------------------------------------------------------- |
| `house_id`     | `uuid`    | `public.houses.id`                                                         |
| `house_name`   | `text`    | `public.houses.name`                                                       |
| `unique_scans` | `integer` | Count of unique camper-booth scans for the house (`0` when no scans exist) |

Consumed by LG Wrap (`[04]` `IT-149`) for the house Badges slide and by Admin badge summaries (`IT-10-BE-03`). Badges do not award Gear.

**Immutable scan-time counting semantics:** `badge_scans` is an append-only event record capturing `house_id` at scan time. `badge_house_totals` intentionally counts all recorded scans without filtering `campers.deactivated_at`, so badges already earned by a camper for their house during camp are never retroactively subtracted if the camper is later deactivated or reassigned. This keeps Wrap totals, `badge_house_totals`, and Admin summary counts consistent.

---

## RLS & Security Model

Campers authenticate via the opaque `lg_passport_session` cookie rather than a Supabase Auth JWT (`auth.uid()` is `NULL` on camper requests):

- RLS is enabled (`ENABLE ROW LEVEL SECURITY`) with no permissive client policies (deny-by-default) on both `public.badge_booths` and `public.badge_scans`.
- Direct Data API privileges are revoked from `PUBLIC`, `anon`, and `authenticated` on `badge_booths`, `badge_scans`, `badge_booths_public`, and `badge_house_totals`; `service_role` is granted `SELECT` only on both views (after `REVOKE ALL`) to keep them strictly read-only.
- All application reads and writes execute through Next.js API routes as `service_role` after `requireAuth()` (camper) or `requireAdmin()` (admin). Campers can never read `qr_token`, `manual_code`, other campers' scans, or insert scans directly.

---

## Seeding Development Data

Run the idempotent seed script (inserts 18 sample booths with `ON CONFLICT (number) DO NOTHING`, so repeated runs never create duplicates or overwrite Admin edits/regenerated codes):

```bash
node scripts/seed-badges.ts
# or
pnpm seed:badges
```
