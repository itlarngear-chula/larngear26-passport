# LG Wrap schema draft

The migration uses the UUID keys in the identity migration. It sorts after
IT-123’s camper profile and house details migrations. The IT-123 migration in
PR #13 keeps `public.houses.id` as the house key, and its seed uses the same
eight IDs as the identity seed. The actor columns reference `public.admins.id`.

| Table | Columns |
| --- | --- |
| `wrap_snapshots` | `id` (UUID), `house_id` (house UUID), `version` (positive integer per house), `status` (draft, published, or archived), `slides` (ordered JSONB array), `generated_at`, `published_at`, `published_by` (admin UUID), `updated_at` |
| `wrap_manual_inputs` | `id` (UUID), `house_id` (house UUID), `key` (unique within a house), `value` (JSONB), `updated_by` (admin UUID), `updated_at` |
| `wrap_settings` | `id` (singleton key, always 1), `is_open` (defaults to false), `opens_at` (optional timestamp) |

PostgreSQL enforces a unique version per house and at most one published snapshot
per house. Replacing a published snapshot requires archiving the current one and
publishing the next one within the same transaction.

## Slide payload

PostgreSQL checks that `slides` is an array. The per-slide JSON fields and
validation rules depend on D1/D2 in IT-145. The development fixture uses an empty
array so the draft does not assume any slide types or contain camper data.

## Development seed

After applying the migrations and `supabase/seed.sql` locally, run
`psql "$LOCAL_WRAP_DB_URL" -v ON_ERROR_STOP=1 -f scripts/seed-wrap.sql`.
It inserts a version-1 draft for each of the eight seeded houses and preserves
any existing snapshot with the same house and version.
