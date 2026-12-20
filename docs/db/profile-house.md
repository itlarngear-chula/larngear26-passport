# Camper Profile & House Details Schema (`[02]` IT-02-BE-01)

Extends `public.campers` and `public.houses` from `[01]` (`identity`) with profile, onboarding, and house detail columns using new migration files only (never modifying `[01]` migrations).

- **Migrations:**
  - `supabase/migrations/20261212174100_camper_profile.sql`
  - `supabase/migrations/20261212174200_house_details.sql`
- **Seed Data:** `data/houses-seed.json`
- **Seed Script:** `scripts/seed-houses.ts` (`pnpm seed:houses [--dry-run]`)
- **Tests:** `supabase/tests/profile_house.test.sql` (pgTAP), `tests/houses-seed.test.ts` (seed validator)
- **Depends on:** `[01]` (`public.campers`, `public.houses`)

---

## Columns on `public.campers`

### Pre-existing `[01]` Columns (Read / Write Rules)

| Column         | Type          | Nullable | Default             | Read / Write Rules                                                                                            |
| -------------- | ------------- | -------- | ------------------- | ------------------------------------------------------------------------------------------------------------- |
| `id`           | `uuid`        | No       | `gen_random_uuid()` | Read: own profile + approved housemate public view (D5) + admins. Write: DB-generated; immutable (API).       |
| `lg_id`        | `text`        | No       | —                   | Read: own profile + admins only (never exposed in housemate view). Write: seed/admin import only (read-only). |
| `first_name`   | `text`        | Yes      | `NULL`              | Read: own profile + admins only (never exposed in housemate view). Write: seed/admin import only (read-only). |
| `last_name`    | `text`        | Yes      | `NULL`              | Read: own profile + admins only (never exposed in housemate view). Write: seed/admin import only (read-only). |
| `nickname`     | `text`        | Yes      | `NULL`              | Read: own profile + fallback in housemate public view + admins. Write: seed/admin import only (read-only).    |
| `house_id`     | `uuid`        | Yes      | `NULL`              | Read: own session/profile + admins. Write: seed/admins only (campers cannot change their house).              |
| `auth_user_id` | `uuid`        | Yes      | `NULL`              | Read: server/admins only (never returned in camper APIs). Write: server/auth provisioning only.               |
| `created_at`   | `timestamptz` | No       | `now()`             | Read: admins only. Write: DB-generated; immutable.                                                            |
| `updated_at`   | `timestamptz` | No       | `now()`             | Read: admins only. Write: DB trigger (`set_updated_at`).                                                      |

### New `[02]` Columns on `public.campers`

| Column                    | Type          | Nullable | Default | Constraints                                                                    | Read / Write Rules                                                                                            |
| ------------------------- | ------------- | -------- | ------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `display_name`            | `text`        | Yes      | `NULL`  | `CHECK (display_name IS NULL OR (btrim(..., E' \t\n\r') <> '' AND len <= 50))` | Read: own profile + approved housemate public view (D5) + admins. Write: camper (own) + admins.               |
| `avatar_key`              | `text`        | Yes      | `NULL`  | `CHECK (avatar_key IS NULL OR (btrim(..., E' \t\n\r') <> '' AND len <= 128))`  | Read: own profile + approved housemate public view (D5) + admins. Write: camper (own) + admins.               |
| `department`              | `text`        | Yes      | `NULL`  | `CHECK (department IS NULL OR (btrim(..., E' \t\n\r') <> '' AND len <= 100))`  | Read: own profile + admins. Write: camper (own during onboarding/profile edit) + admins.                      |
| `bio`                     | `text`        | Yes      | `NULL`  | `CHECK (bio IS NULL OR (btrim(..., E' \t\n\r') <> '' AND len <= 150))`         | Read: own profile + admins. Write: camper (own profile edit) + admins.                                        |
| `onboarding_completed_at` | `timestamptz` | Yes      | `NULL`  | —                                                                              | Read: own profile (`onboardingCompleted` boolean in API) + admins. Write: server sets on onboarding complete. |

**New Index:**

- `idx_campers_unassigned_house` on `public.campers (id) WHERE house_id IS NULL` — supports flagging unassigned campers cleanly.

---

## Columns on `public.houses`

### Pre-existing `[01]` Columns (Read / Write Rules)

| Column       | Type          | Nullable | Default             | Read / Write Rules                                                   |
| ------------ | ------------- | -------- | ------------------- | -------------------------------------------------------------------- |
| `id`         | `uuid`        | No       | `gen_random_uuid()` | Read: campers (own house) + admins. Write: DB/seed; immutable (API). |
| `name`       | `text`        | No       | —                   | Read: campers + admins. Write: seed / admins only (`houses.write`).  |
| `color`      | `text`        | Yes      | `NULL`              | Read: campers + admins. Write: seed / admins only (`houses.write`).  |
| `created_at` | `timestamptz` | No       | `now()`             | Read: admins only. Write: DB-generated; immutable.                   |
| `updated_at` | `timestamptz` | No       | `now()`             | Read: admins only. Write: DB trigger (`set_updated_at`).             |

### New `[02]` Columns on `public.houses`

| Column            | Type   | Nullable | Default | Constraints                                                                           | Read / Write Rules                                                  |
| ----------------- | ------ | -------- | ------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `theme_key`       | `text` | Yes      | `NULL`  | `CHECK (theme_key IS NULL OR theme_key ~ '^[a-z0-9][a-z0-9-]{0,31}$')`, unique active | Read: campers (own house, or all if D6) + admins. Write: seed only. |
| `description`     | `text` | Yes      | `NULL`  | `CHECK (description IS NULL OR (btrim(..., E' \t\n\r') <> '' AND len <= 500))`        | Read: campers + admins. Write: admins only (`houses.write`).        |
| `motto`           | `text` | Yes      | `NULL`  | `CHECK (motto IS NULL OR (btrim(..., E' \t\n\r') <> '' AND len <= 160))`              | Read: campers + admins. Write: admins only (`houses.write`).        |
| `image_reference` | `text` | Yes      | `NULL`  | `CHECK (image_reference IS NULL OR (btrim(..., E' \t\n\r') <> '' AND len <= 256))`    | Read: campers + admins. Write: admins only (`houses.write`).        |

**New Index:**

- `uq_houses_theme_key` (`UNIQUE (theme_key) WHERE theme_key IS NOT NULL`) — guarantees each house maps to a distinct frontend theme token.

---

## Seeding the 8 Houses

`data/houses-seed.json` uses the same deterministic UUIDs as `supabase/seed.sql` (`00000000-0000-4000-8000-000000000001` through `00000000-0000-4000-8000-000000000008`). `scripts/seed-houses.ts` validates all 8 rows (rejecting unknown keys and wrong-typed `image_reference`), inserts any missing rows, and backfills only `NULL` metadata columns on rows pre-created by `supabase/seed.sql` so re-running never reverts admin edits. Pass `--refresh` to explicitly overwrite existing house metadata from the JSON file. Unknown CLI flags (such as a mistyped `--dryrun`) are rejected before any database call. After seeding, it reports exact insert/backfill/unchanged counts and flags any campers whose `house_id` is still `NULL`.

Requires Node `23.6+` (or Node `22.6+` with `--experimental-strip-types`) and `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`:

```bash
# Validate JSON only (no database writes)
pnpm seed:houses --dry-run

# Idempotent upsert of all 8 houses + unassigned camper check
pnpm seed:houses
```

---

## Column Exposure & RLS (`IT-02-BE-04`)

- **Migration:** `supabase/migrations/20261212174600_rls_profile_house.sql`
- **Tests:** `supabase/tests/rls_profile_house.test.sql` (10 pgTAP assertions)
- Both `public.campers` and `public.houses` keep RLS enabled and have `anon` / `authenticated` Data API grants revoked (service-role only, matching the `lg_passport_session` cookie auth model).
- **`public.house_members_public`** (`WITH (security_invoker = true)`, `SELECT` granted to `service_role` only) exposes strictly the approved D5 housemate columns: `id`, `house_id`, `display_name` (`COALESCE(display_name, nickname)`), and `avatar_key`, excluding unassigned campers (`house_id IS NULL`), `lg_id`, legal names, `department`, and `auth_user_id`.

---

## Testing & Out of Scope

- **DB constraints:** `supabase/tests/profile_house.test.sql` (11 pgTAP assertions, run via `pnpm supabase test db`).
- **RLS & exposure:** `supabase/tests/rls_profile_house.test.sql` (10 pgTAP assertions).
- **Seed validation:** `tests/houses-seed.test.ts` (run via `pnpm test`).
- **Out of scope:** Camper/house API routes (`IT-02-BE-02`, `IT-02-BE-03`).
