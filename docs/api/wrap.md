# LG Wrap API

## GET /api/wrap/me

Requires a Camper session. The server reads the Camper's current house when it
validates the session. Request parameters do not select a house.

The four application states return HTTP 200 and match the frontend's
`MyWrapResponse` type. The server returns the first matching condition.

| Condition                                             | `status`        | `isOpen` | `house`                   | `snapshot`         |
| ----------------------------------------------------- | --------------- | -------- | ------------------------- | ------------------ |
| Wrap is disabled or the opening time is in the future | `not_open`      | false    | House summary if assigned | null               |
| Wrap is open and the Camper has no house              | `no_house`      | true     | null                      | null               |
| The Camper's house has no published snapshot          | `not_published` | true     | House summary             | null               |
| The Camper's house has a published snapshot           | `ready`         | true     | House summary             | Published snapshot |

All states include `opensAt` (an ISO timestamp or null). When enabled without
a scheduled time, Wrap opens immediately. The house summary contains `id`,
`name`, `color` and `themeKey`. The published snapshot uses the
`WrapSnapshot` shape, with `publishedBy` set to null for Camper responses.
See [the schema](../db/wrap.md#slide-payload) for the slide types.

### Example responses

A scheduled Wrap includes the assigned house's theme while the snapshot is
still unavailable. A Camper without a house receives `house: null`.

```json
{
  "status": "not_open",
  "isOpen": false,
  "opensAt": "2026-12-21T09:00:00Z",
  "house": {
    "id": "00000000-0000-4000-8000-000000000008",
    "name": "บาบูน",
    "color": null,
    "themeKey": "baboon"
  },
  "snapshot": null
}
```

The published response below includes all seven slide types. The viewer skips
the score slide because its value is `null`, and skips the message slide
because it is explicitly hidden. The Badge slide still displays zero.

```json
{
  "status": "ready",
  "isOpen": true,
  "opensAt": "2026-12-21T09:00:00Z",
  "house": {
    "id": "00000000-0000-4000-8000-000000000008",
    "name": "บาบูน",
    "color": null,
    "themeKey": "baboon"
  },
  "snapshot": {
    "id": "10000000-0000-4000-8000-000000000001",
    "houseId": "00000000-0000-4000-8000-000000000008",
    "version": 1,
    "status": "published",
    "generatedAt": "2026-12-21T08:00:00Z",
    "updatedAt": "2026-12-21T09:00:00Z",
    "publishedAt": "2026-12-21T09:00:00Z",
    "publishedBy": null,
    "slides": [
      { "id": "cover", "type": "cover", "title": "LARNGEAR 26 WRAP" },
      {
        "id": "camp-intro",
        "type": "camp_intro",
        "days": 4,
        "houseName": "บาบูน"
      },
      { "id": "badges", "type": "badges", "count": 0 },
      { "id": "game-score", "type": "game_score", "points": null },
      {
        "id": "house-messages",
        "type": "house_messages",
        "count": 141,
        "hidden": true
      },
      {
        "id": "staff-letter",
        "type": "staff_letter",
        "text": "“ขอบคุณน้อง ๆ ทุกคนที่ตั้งใจทำกิจกรรม …”",
        "signoff": "— จากพี่ ๆ บ้านบาบูน"
      },
      { "id": "closing", "type": "closing", "title": "จากดาวคนละดวง" }
    ]
  }
}
```

Session and server failures use the [shared error format](auth.md#shared-errors).
A missing or expired session returns 401, an Admin session returns 403, and an
unexpected failure returns 500.

### Caching

Successful responses use `Cache-Control: private, no-store`. Every request
checks the session and opening gate. When Wrap is open and the Camper has a
house, the API also checks the current published snapshot metadata.
Each server process can reuse the published snapshot payload by house for up
to 30 seconds, provided its ID and update timestamp still match the current
publication. Archiving or replacing it takes effect on the next read.

The numbers on the `camp_intro`, `badges`, `game_score`, `leaderboard` and
`house_messages` slides are read from the database when the Wrap is opened and
replace the saved ones, so nobody has to publish again to update them. Each
server process reuses them for up to 30 seconds. `game_score` is the house's
total Gear on the leaderboard slide. `house_messages` counts the letters of the
whole camp. If the numbers cannot be read, the last good read is used, then the
saved numbers.

The load-test concurrency and latency targets are pending agreement.

## Admin Wrap

Staff and Super Admin sessions can read Wrap data and edit drafts. Publishing,
unpublishing, and changing opening settings require `wrap.publish` (Super
Admin). Mutations require a same-origin request. Responses use
`Cache-Control: no-store`.

| Endpoint                                       | Permission     | Success response                                                 |
| ---------------------------------------------- | -------------- | ---------------------------------------------------------------- |
| `GET /api/admin/wrap`                          | Admin session  | `{ settings, houses }` with latest draft and published summaries |
| `GET /api/admin/wrap/:houseId`                 | Admin session  | `{ house, draft, published, numbers }` (see below)               |
| `POST /api/admin/wrap/generate`                | `wrap.edit`    | `{ snapshots }` with the new drafts                              |
| `PATCH /api/admin/wrap/snapshots/:id`          | `wrap.edit`    | Updated draft snapshot                                           |
| `POST /api/admin/wrap/snapshots/:id/publish`   | `wrap.publish` | Published snapshot                                               |
| `POST /api/admin/wrap/snapshots/:id/unpublish` | `wrap.publish` | Archived snapshot                                                |
| `PATCH /api/admin/wrap/settings`               | `wrap.publish` | `{ isOpen, opensAt }`                                            |

`draft` and `published` are full snapshots as saved, or null. `numbers` holds
the latest numbers campers see, or null when they cannot be read. The Admin
page shows them locked.

Generate accepts `{ houseId: "<uuid>" }` for one house, or `{ houseId: "all" }`
(or an omitted house ID) for every house. An unknown house returns 404. The
operation archives earlier drafts and preserves published snapshots. Each new
draft gets a `wrap.generate` audit entry in the same transaction.

Draft edits accept `{ slides: [...] }` with the original slide count, order,
IDs, and types. The editable fields are `hidden`, the day count, badge and
message counts, game points, and Staff letter `text` and `signoff`. The server
still accepts saved numbers, but campers always see the latest ones. It
compares the values with the stored draft, keeps existing overrides, and adds
changed field names to `overriddenFields`. It ignores client-supplied override
metadata.

Settings accept `{ isOpen: boolean, opensAt: string | null }`. Provide an ISO
8601 timestamp with an explicit timezone, or null to clear the schedule.

A missing resource returns 404. Invalid input returns 400 with
`error.code: "VALIDATION_ERROR"` and `error.details`. Detail keys can be
`id`, `houseId`, `slides`, `settings`, or a slide field such as `badges.count` when the
slide ID is `badges`. An incompatible snapshot state returns 409
`CONFLICT`, for example when editing a published snapshot.
Each state-changing mutation records its actor, action, and entity in the
audit log in the same transaction. Letter text and other slide contents are
excluded from the audit entry.
