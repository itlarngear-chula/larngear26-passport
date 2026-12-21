# LG Wrap schema

Migration `20261218161000_wrap.sql` runs after the migrations already on
`main`. Apply it before the Admin Wrap mutation, aggregation, and RLS
migrations that use these tables. Snapshots reference `public.houses.id` and
the publishing actor references `public.admins.id`.

| Table            | Columns                                                                                                                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wrap_snapshots` | `id` (UUID), `house_id` (house UUID), `version` (positive integer), `status` (draft, published, or archived), `slides` (ordered JSONB array), `generated_at`, `published_at`, `published_by` (admin UUID), `updated_at` |
| `wrap_settings`  | `id` (singleton key, always 1), `is_open` (defaults to false), `opens_at` (optional timestamp). Migration `20261221140000` sets them to open at 2026-12-24 23:59 Asia/Bangkok (IT-102) if Admin has not set them        |

PostgreSQL enforces unique versions per house and at most one published snapshot
per house. Archive the current snapshot and publish its replacement in the same
transaction. The migration initializes the settings row with Wrap closed.

## Slide payload

PostgreSQL checks that `slides` is a JSON array. IT-149 owns field-level
validation during snapshot generation. The payload follows the
[frontend contract](../../src/types/wrap.ts).

Every slide requires a string `id` and a `type` discriminator. All seven types
accept optional `hidden` (boolean, defaults to visible) and `overriddenFields`
(an array of field names manually overridden in the draft). The viewer skips
hidden slides. The example includes these optional fields on one slide.

| Type             | Required fields besides `id` and `type`                                                        | Optional strings               |
| ---------------- | ---------------------------------------------------------------------------------------------- | ------------------------------ |
| `cover`          | —                                                                                              | `title`, `swipeHint`           |
| `camp_intro`     | `days` (whole number, minimum 1), `houseName` (non-blank string)                               | `headline`, `subline`          |
| `badges`         | `count` (non-negative integer or `null`)                                                       | `headline`, `subline`          |
| `game_score`     | `points` (non-negative integer or `null`)                                                      | `headline`, `subline`          |
| `house_messages` | `count` (non-negative integer or `null`)                                                       | `label`, `unit`                |
| `staff_letter`   | `text` (non-blank string, max 200 characters), `signoff` (non-blank string, max 60 characters) | `teaser`, `tapHint`            |
| `closing`        | —                                                                                              | `title`, `subtitle`, `message` |

The Admin editor limits `days` to 30. The shared slide validator enforces
the Staff letter limits from IT-148 after trimming both fields.

For statistics, `null` hides the slide and `0` displays zero. Check the data
source when an expected value is missing before publishing. Optional string
fields can be omitted. `game_score.points` holds the house's combined game
score, calculated in IT-149.

```json
[
  {
    "id": "cover",
    "type": "cover",
    "title": "LARNGEAR 26 WRAP",
    "swipeHint": "ปัดขึ้นเพื่อเริ่มดู"
  },
  {
    "id": "camp-intro",
    "type": "camp_intro",
    "days": 4,
    "houseName": "บาซิล",
    "headline": "จากคนที่ไม่เคยรู้จักกัน",
    "subline": "สู่เรื่องราวที่เราสร้างด้วยกัน"
  },
  {
    "id": "badges",
    "type": "badges",
    "count": 0,
    "headline": "ไม่น่าเชื่อเลย",
    "subline": "พวกเราปลดล็อกไปถึง"
  },
  {
    "id": "game-score",
    "type": "game_score",
    "points": null,
    "headline": "ยามศึกเราร่วมรบ",
    "subline": "คะแนนรวมของบ้าน"
  },
  {
    "id": "house-messages",
    "type": "house_messages",
    "count": 128,
    "label": "จดหมายที่ฝากไว้",
    "unit": "ฉบับ",
    "hidden": true,
    "overriddenFields": ["count"]
  },
  {
    "id": "staff-letter",
    "type": "staff_letter",
    "teaser": "จดหมายจากพี่ ๆ",
    "tapHint": "แตะเพื่ออ่าน",
    "text": "“ขอบคุณน้อง ๆ ทุกคนที่ตั้งใจทำกิจกรรม …”",
    "signoff": "— จากพี่ ๆ บ้านบาซิล"
  },
  {
    "id": "closing",
    "type": "closing",
    "title": "จากดาวคนละดวง",
    "subtitle": "สู่กลุ่มดาวเดียวกัน",
    "message": "ขอบคุณที่มาเป็นส่วนหนึ่งของเรื่องราว"
  }
]
```

## Development seed

After applying the migrations and `supabase/seed.sql` locally, run
`psql "$LOCAL_WRAP_DB_URL" -v ON_ERROR_STOP=1 -f scripts/seed-wrap.sql`.
It inserts a version-1 draft with seven sample slides for each of the eight
seeded houses and preserves any existing snapshot with the same house and
version. The sample statistics and letters are for development.

## Access policy tests

Passport API routes authorize Camper and Admin sessions. Camper reads return
their own house's published Wrap when it is open. The database blocks direct
access by Supabase client roles.

After applying the migrations locally, run
`psql "$LOCAL_WRAP_DB_URL" -v ON_ERROR_STOP=1 -f tests/rls/wrap.sql`.
The tests check client access denials, server grants, and any installed Wrap
functions. The test transaction rolls back.

## Draft generation

The game score slide combines two house totals:

- Waste Sorting sums each Camper's highest raw score per Bangkok completion day
  during camp. Houses with no completed rounds get zero.
- Wordle uses the house counts from `admin_wordle_house_summary` (IT-211).
  Each eligible daily word and the bonus word score
  `10,000 × correct ÷ members` with the configured cap and rounding per word.
  A house with no active members gets zero for Wordle.

The migrations for the Waste Sorting daily-best view (IT-200) and Wordle
house-summary view (IT-211) run before Wrap aggregation. The game slide hides
when the total is unavailable and shows zero when both sources total zero.

The camp window runs from `gear_config.camp_start_date` through three days
after it, inclusive (22–25 December 2026, Bangkok time). The intro duration
comes from this window and defaults to four days if unavailable. The Staff
letter defaults come from `src/config/wrap-placeholders.ts`.

The shared Christmas tree groups non-deleted decoration posts by the
author's current house. A house with no visible posts has a count of zero.

Badge totals use `badge_house_totals.unique_scans` from IT-220. Each Camper–booth
scan counts once for the house recorded at the time of the award. Houses with
no scans receive zero. A missing view or house row produces `null`; other read
errors stop generation before replacing drafts.

Generating a new draft archives earlier drafts for the same house, assigns
the next version, and leaves published snapshots available. Generating
drafts for multiple houses writes them in one transaction.

After applying the migrations locally, run
`psql "$LOCAL_WRAP_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/wrap-aggregation.sql`
to test raw scores, visible posts, and draft versioning across two houses.

Local benchmark with eight seeded houses, the Wordle summary view from IT-211,
and empty fixture payloads took **2.74 ms** for the SQL statistics read and
draft write in one rolled-back run. This measures database work only.
