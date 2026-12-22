# Gear Leaderboard API

## GET /api/leaderboard

Requires a Camper session. Returns every house with its current Gear balance
and rank, plus the Camper's own house ID so the page can highlight it.

- `gear` is the house's current balance in `gear_accounts`, after Admin
  purchase deductions. A deduction moves the house down at once.
- Houses are ordered by `rank`. Houses on the same Gear come in the order they
  reached it (the time their balance last changed), then by name. Ties share a
  rank and the next rank is skipped: two houses at 100 Gear and one at 50 rank
  1, 1, 3. The camper page numbers houses by this order.
- `themeKey` is the house theme key (`house-1` … `house-8`) or `null` when the
  house has none.
- `ownHouseId` comes from the session, never from the request. A Camper without
  a house gets `null` and still sees the ranking.
- The response holds house-level data only: no camper names or scores.

### Response `200 OK`

```json
{
  "houses": [
    {
      "rank": 1,
      "houseId": "10000000-0000-4000-8000-000000000001",
      "houseName": "บาซิล",
      "themeKey": "house-1",
      "gear": 12305
    },
    {
      "rank": 1,
      "houseId": "10000000-0000-4000-8000-000000000002",
      "houseName": "บาบูน",
      "themeKey": null,
      "gear": 12305
    },
    {
      "rank": 3,
      "houseId": "10000000-0000-4000-8000-000000000003",
      "houseName": "บาหมี่",
      "themeKey": "house-3",
      "gear": 0
    }
  ],
  "ownHouseId": "10000000-0000-4000-8000-000000000001"
}
```

The real response lists all 8 houses.

### Errors

Session and server failures use the [shared error format](auth.md#shared-errors).
A missing or expired session returns 401, an Admin session returns 403, and an
unexpected failure returns 500 `INTERNAL_ERROR`.

### Caching and refresh

Responses use `Cache-Control: no-store`. The ranking is the same for every
Camper, so each server process reuses one copy for up to 3 seconds and sends
concurrent misses to a single database read. `ownHouseId` is added per request,
outside that copy. The page polls instead of using Supabase Realtime: browser
roles cannot read Gear tables, and polling keeps reads behind the session
check. With polling every 5 seconds, a balance change appears within about
8 seconds.

Every request still validates the session, so session lookups, not the
leaderboard read, set the database load.
