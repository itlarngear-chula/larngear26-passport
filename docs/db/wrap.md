# LG Wrap schema

The migration runs after the house details migration. Snapshots reference
`public.houses.id` and the publishing actor references `public.admins.id`.

| Table            | Columns                                                                                                                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wrap_snapshots` | `id` (UUID), `house_id` (house UUID), `version` (positive integer), `status` (draft, published, or archived), `slides` (ordered JSONB array), `generated_at`, `published_at`, `published_by` (admin UUID), `updated_at` |
| `wrap_settings`  | `id` (singleton key, always 1), `is_open` (defaults to false), `opens_at` (optional timestamp)                                                                                                                          |

PostgreSQL enforces unique versions per house and at most one published snapshot
per house. Archive the current snapshot and publish its replacement in the same
transaction. The migration initializes the settings row with Wrap closed.

## Slide payload

PostgreSQL checks that `slides` is a JSON array. IT-149 owns field-level
validation during snapshot generation. The development seed uses the seven
slide types from [the frontend contract](../../src/types/wrap.ts).

| Type             | Sample fields in addition to `id` and `type`     |
| ---------------- | ------------------------------------------------ |
| `cover`          | `title`                                          |
| `camp_intro`     | `days`, `houseName`                              |
| `badges`         | `count`                                          |
| `game_score`     | `points`                                         |
| `house_messages` | `count`                                          |
| `staff_letter`   | `text`, `signoff`                                |
| `closing`        | Optional copy supplied by the viewer or snapshot |

`game_score.points` holds the house's combined game score. IT-149 owns the
calculation from game results. For statistics, `null` hides the slide and
`0` displays zero. Check the data source when an expected value is missing
before publishing. Admin overrides belong to the draft snapshot.

## Development seed

After applying the migrations and `supabase/seed.sql` locally, run
`psql "$LOCAL_WRAP_DB_URL" -v ON_ERROR_STOP=1 -f scripts/seed-wrap.sql`.
It inserts a version-1 draft with seven sample slides for each of the eight
seeded houses and preserves any existing snapshot with the same house and
version. The sample statistics and letters are for development.

## Draft generation

IT-149 reads results without changing the source tables. Waste Sorting totals
sum each Camper's best submitted score for their current house. The shared
Christmas tree groups non-deleted decoration posts by the author's current
house. A house with no visible posts has a count of zero.

Badge totals use `badge_house_totals.unique_scans` from IT-220. Each Camper–booth
scan counts once for the house recorded at the time of the award. Houses with
no scans receive zero. A missing view or house row produces `null`; other read
errors stop generation before replacing drafts.

Until the Wordle source is connected, the combined game score stays `null`.
The four-day intro and Staff letter use placeholder copy.

Generating a new draft archives earlier drafts for the same house, assigns
the next version, and leaves published snapshots available. Generating
drafts for multiple houses writes them in one transaction.
