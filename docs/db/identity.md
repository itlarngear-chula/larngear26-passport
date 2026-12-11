# Identity Database Schema (`[01]` IT-01-BE-01)

Foundational tables that identify houses, campers, and admins in **Larngear 26 Passport**. All subsequent feature migrations (`[02]`–`[07]`) build on top of this schema without modifying the `[01]` migration file.

- **Migration:** `supabase/migrations/20261204090038_identity.sql`
- **House Seed:** `supabase/seed.sql`
- **Camper CSV Import:** `scripts/seed-campers.ts`

---

## Tables

### 1. `public.houses`

Minimal house registry. Full house details (`description`, `theme_key`, `image_reference`, `motto`, etc.) are added in `[02]` (`IT-02-BE-01`).

| Column       | Type          | Nullable | Default             | Constraints / Notes           |
| ------------ | ------------- | -------- | ------------------- | ----------------------------- |
| `id`         | `uuid`        | No       | `gen_random_uuid()` | Primary key                   |
| `name`       | `text`        | No       | —                   | `UNIQUE`                      |
| `color`      | `text`        | Yes      | `NULL`              | Hex color or token (optional) |
| `created_at` | `timestamptz` | No       | `now()`             | Auto-set on insert            |
| `updated_at` | `timestamptz` | No       | `now()`             | Auto-updated via trigger      |

### 2. `public.campers`

Core camper identity records imported before camp and linked to `auth.users` upon authentication. Extended profile fields (`display_name`, `avatar_key`, `onboarding_completed_at`, etc.) belong to `[02]`.

| Column         | Type          | Nullable | Default             | Constraints / Notes                                      |
| -------------- | ------------- | -------- | ------------------- | -------------------------------------------------------- |
| `id`           | `uuid`        | No       | `gen_random_uuid()` | Primary key                                              |
| `lg_id`        | `text`        | No       | —                   | `UNIQUE` (automatically backed by a unique B-tree index) |
| `first_name`   | `text`        | Yes      | `NULL`              | Basic display field from registration CSV                |
| `last_name`    | `text`        | Yes      | `NULL`              | Basic display field from registration CSV                |
| `nickname`     | `text`        | Yes      | `NULL`              | Basic display field from registration CSV                |
| `house_id`     | `uuid`        | Yes      | `NULL`              | FK → `public.houses(id)` `ON DELETE SET NULL`            |
| `auth_user_id` | `uuid`        | Yes      | `NULL`              | `UNIQUE`, FK → `auth.users(id)` `ON DELETE SET NULL`     |
| `created_at`   | `timestamptz` | No       | `now()`             | Auto-set on insert                                       |
| `updated_at`   | `timestamptz` | No       | `now()`             | Auto-updated via trigger                                 |

**Indexes:**

- `campers_lg_id_key` (unique index created automatically by the `UNIQUE` constraint on `lg_id`)
- `campers_auth_user_id_key` (unique index created automatically by the `UNIQUE` constraint on `auth_user_id`)
- `idx_campers_house_id` on `public.campers (house_id)`

### 3. `public.admins`

Admin and staff accounts linked to Supabase Auth.

| Column         | Type          | Nullable | Default             | Constraints / Notes                                                                                                                                                                    |
| -------------- | ------------- | -------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`           | `uuid`        | No       | `gen_random_uuid()` | Primary key                                                                                                                                                                            |
| `auth_user_id` | `uuid`        | No       | —                   | `UNIQUE`, FK → `auth.users(id)` `ON DELETE CASCADE`                                                                                                                                    |
| `student_id`   | `text`        | Yes      | `NULL`              | Unique; 1–32 digits when set (`admins_student_id_format`), preserving leading zeros. Added by `20261209090200_admin_student_id.sql`. Existing accounts need provisioning before login. |
| `role`         | `text`        | No       | `'staff'`           | `CHECK (role IN ('staff', 'super_admin'))`                                                                                                                                             |
| `created_at`   | `timestamptz` | No       | `now()`             | Auto-set on insert                                                                                                                                                                     |
| `updated_at`   | `timestamptz` | No       | `now()`             | Auto-updated via trigger                                                                                                                                                               |

---

## Shared Trigger Function

- `public.set_updated_at()` sets `NEW.updated_at = now()` before any `UPDATE`.
- Attached as `BEFORE UPDATE FOR EACH ROW` triggers on `public.houses` (`trg_houses_updated_at`), `public.campers` (`trg_campers_updated_at`), and `public.admins` (`trg_admins_updated_at`).

---

## Seeding & CSV Import

### Local Migrations + 8 Houses Seed

`supabase/seed.sql` inserts 8 placeholder house rows (`House 1` – `House 8`) with deterministic UUIDs using `ON CONFLICT DO NOTHING`, so it is safe to re-run.

```bash
pnpm supabase start
pnpm supabase db reset
```

### Importing Campers from CSV

Run `scripts/seed-campers.ts` (requires Node 23.6+, or Node 22.6+ with `--experimental-strip-types`, and `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` or environment variables):

```bash
# Validate only (no database writes)
pnpm seed:campers path/to/campers.csv --dry-run

# Import / upsert campers
pnpm seed:campers path/to/campers.csv
```

**Expected CSV columns:**

| Column       | Required | Notes                                              |
| ------------ | -------- | -------------------------------------------------- |
| `lg_id`      | Yes      | 2–32 chars (`A-Z`, `a-z`, `0-9`, `-`, `_`), unique |
| `first_name` | No       | Trimmed; blank becomes `NULL`                      |
| `last_name`  | No       | Trimmed; blank becomes `NULL`                      |
| `nickname`   | No       | Trimmed; blank becomes `NULL`                      |
| `house_name` | No       | Also accepts `house` or `house_id`; matched in DB  |

**Idempotency & Error Handling:**

- Valid rows are upserted with `onConflict: "lg_id"`, so re-running the script updates existing campers without creating duplicates.
- Rows with missing/malformed `lg_id`, duplicate `lg_id` within the CSV (case-insensitive), or unknown house references are **explicitly reported to stderr with row numbers** and cause the script to exit with code `1`.

---

## Security / RLS

- Row-Level Security (RLS) is **enabled (deny-by-default)** on `public.houses`, `public.campers`, and `public.admins` with no public policies yet, preventing `anon` / `authenticated` Data API access until feature-specific policies are added.
- `scripts/seed-campers.ts` uses `SUPABASE_SERVICE_ROLE_KEY`, which bypasses RLS as intended for offline admin seeding.

---

## Out of Scope (Handled in Later Tickets)

- Camper profile fields (`avatar_key`, `onboarding_completed_at`, etc.) and full house metadata → `[02]` (`IT-02-BE-01`)
- Feature-specific Row-Level Security (RLS) policies for camper and admin access → follow-up RLS tickets
