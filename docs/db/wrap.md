# LG Wrap schema

Migration `20261218161000_wrap.sql` runs after the migrations already on
`main`. Apply it before the Admin Wrap mutation, aggregation, and RLS
migrations that use these tables. Snapshots reference `public.houses.id` and
the publishing actor references `public.admins.id`.

| Table            | Columns                                                                                                                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wrap_snapshots` | `id` (UUID), `house_id` (house UUID), `version` (positive integer), `status` (draft, published, or archived), `slides` (ordered JSONB array), `generated_at`, `published_at`, `published_by` (admin UUID), `updated_at` |
| `wrap_settings`  | `id` (singleton key, always 1), `is_open` (defaults to false), `opens_at` (optional timestamp)                                                                                                                          |

PostgreSQL enforces unique versions per house and at most one published snapshot
per house. Archive the current snapshot and publish its replacement in the same
transaction. The migration initializes the settings row with Wrap closed.

## Personal Wrap

Migration `20261220100000_wrap_personal.sql` makes every Wrap personal. Each
row of `wrap_snapshots` now also has a `camper_id`. Versions are still
numbered per house: generating a house creates one new draft version with a
row for every active camper, and publishing or unpublishing acts on that whole
version. Each camper can have at most one published snapshot. The migration
deletes existing snapshots, because house-level rows have no camper.

Only the database functions below change Wrap versions. They run as
`service_role` only.

| Function                                      | Purpose                                                                    |
| --------------------------------------------- | -------------------------------------------------------------------------- |
| `create_wrap_drafts(house, rows)`             | Archives the house's drafts and inserts a new version, one row per camper. |
| `update_wrap_drafts(house, version, rows)`    | Saves an admin's house-wide edit to every draft of the version.            |
| `publish_wrap_version(house, version, admin)` | Archives the current publication and publishes the draft version.          |
| `unpublish_wrap_version(house, version)`      | Returns the published version to draft.                                    |
| `wrap_house_facts()`                          | Mini-game points, gear acquired, badge scans and letters per house.        |
| `wrap_house_camper_booths(house)`             | Active campers of a house and the booths each has scanned.                 |

Generation reads data the app already records:

| Slide            | Source                                                                         |
| ---------------- | ------------------------------------------------------------------------------ |
| `badges`         | All badge scans of the house (`badge_scans`)                                   |
| `passport`       | The camper's own scans against the active booths (`badge_booths_public`)       |
| `game_score`     | Sum of the house's `gear_transactions` from Wordle and waste sorting           |
| `leaderboard`    | Gear acquired by every house: all `gear_transactions` except manual deductions |
| `house_messages` | Christmas-tree letters of the house (`messages`, kind `message`, not deleted)  |
| `memories`       | `wrap_house_content.photos` (up to six captions with an optional image)        |
| `staff_letter`   | `wrap_house_content.letter_text` and `letter_signoff`                          |

`wrap_house_content` has one row per house and is filled with SQL; there is no
admin screen for it. A house without a row gets a default letter and no
memory photos. Until the admin page can set them, the memories slide shows
empty photo frames and the staff letter slide shows a video placeholder
(`videoUrl` on the slide).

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
    "text": "ขอบคุณน้อง ๆ ที่มาสร้างความทรงจำด้วยกัน",
    "signoff": "จากพี่ ๆ บ้านบาซิล"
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
It fills `wrap_house_content` with a sample staff letter for each house and keeps existing rows. Create the camper drafts
afterwards with the admin "Generate" action.

## Access policy tests

Passport API routes authorize Camper and Admin sessions. Camper reads return
the camper's own published Wrap when it is open. The database blocks direct
access by Supabase client roles.

After applying the migrations locally, run
`psql "$LOCAL_WRAP_DB_URL" -v ON_ERROR_STOP=1 -f tests/rls/wrap.sql`.
The tests check client access denials, server grants, and any installed Wrap
functions. The test transaction rolls back.
