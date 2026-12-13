# LG Wrap API

## Camper

Draft contract for IT-150. Slide fields are provisional pending IT-145.

### GET /api/wrap/me

Requires a camper session. Resolve the camper's current house from the
authenticated identity on the server. The endpoint accepts no house ID.
Only the published snapshot for that house is eligible for the response.

For an authenticated camper, return the first matching state below. Each
state returns HTTP 200 so the frontend can render it directly.

| Condition | status | isOpen | snapshot |
| --- | --- | --- | --- |
| Wrap is disabled or its scheduled opening time is in the future | `WRAP_NOT_OPEN` | false | null |
| Wrap is open and the camper has no assigned house | `NO_HOUSE_ASSIGNED` | true | null |
| Wrap is open but the camper's house has no published snapshot | `NO_PUBLISHED_SNAPSHOT` | true | null |
| The camper's house has a published snapshot and Wrap is open | `AVAILABLE` | true | Published snapshot |

`isOpen` describes the global opening gate. Once enabled, Wrap opens
immediately if no opening time is configured, or at the scheduled UTC instant.
A camper can view content when `status` is `AVAILABLE`.

```json
{ "isOpen": false, "status": "WRAP_NOT_OPEN", "snapshot": null }
```

```json
{ "isOpen": true, "status": "NO_HOUSE_ASSIGNED", "snapshot": null }
```

```json
{ "isOpen": true, "status": "NO_PUBLISHED_SNAPSHOT", "snapshot": null }
```

The available response includes mock examples for all six proposed slide types.
See [the schema draft](../db/wrap.md#slide-payload) for proposed fields and data sources.

```json
{
  "isOpen": true,
  "status": "AVAILABLE",
  "snapshot": {
    "version": 1,
    "publishedAt": "2026-12-21T09:00:00Z",
    "slides": [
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
  }
}
```

Use the [shared error format](auth.md#shared-errors) for session and server
errors. Return 401 for a missing or expired session, 403 for a non-camper
session, and 500 for an unexpected server failure.

### Caching

Return `Cache-Control: private, no-store` because `/me` depends on the session.
Check the session, current house membership, and opening gate on each request.
Cache only published snapshot data server-side by house ID. Invalidate that
house's entry after publish or archive, with a short TTL as a fallback. Agree
on the TTL and concurrent load target before implementation.
