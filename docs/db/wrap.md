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

PostgreSQL checks that `slides` is an array. The proposed mock below follows
the story order in the design export. Each entry groups the data for a story
section. Sections with two screens can reuse the same entry for both screens.
Static copy, transitions, and navigation live in the viewer.

```json
[
  { "type": "intro", "houseName": "บ้านตัวอย่าง" },
  {
    "type": "houseMessages",
    "messageCount": 1670,
    "topContributorDisplayName": "สมาชิกตัวอย่าง"
  },
  { "type": "gameScore", "totalScore": 7890 },
  { "type": "christmasMessages", "messageCount": 128 },
  { "type": "houseLetter", "message": "ขอบคุณที่มาสร้างความทรงจำด้วยกัน" },
  { "type": "outro" }
]
```

| Type | Proposed fields | Source or decision needed |
| --- | --- | --- |
| `intro` | `houseName` (string) | `houses.name` |
| `houseMessages` | `messageCount` (non-negative integer), `topContributorDisplayName` (string or null) | Message Board (IT-136). Confirm the counting window, whether deleted messages count, tie handling, and permission to show a display name. |
| `gameScore` | `totalScore` (number or null) | Confirm the scoring system or file and whether admins will enter per-house totals in `wrap_manual_inputs`. |
| `christmasMessages` | `messageCount` (non-negative integer or null) | Confirm the source and whether the count covers the house or the whole camp. |
| `houseLetter` | `message` (string or null) | Confirm whether the copy is shared across houses or entered by admins per house. |
| `outro` | Type only | Closing copy and navigation are handled by the viewer. |

All sample names and values are for mock use. In this proposal, zero is a known
count or score and null means the value is unavailable. IT-145 still needs to
confirm how the viewer handles unavailable data. The development SQL seed
continues to use an empty array while the mock contract is under review.

## Development seed

After applying the migrations and `supabase/seed.sql` locally, run
`psql "$LOCAL_WRAP_DB_URL" -v ON_ERROR_STOP=1 -f scripts/seed-wrap.sql`.
It inserts a version-1 draft for each of the eight seeded houses and preserves
any existing snapshot with the same house and version.
