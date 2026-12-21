# Waste Sorting API (IT-200)

For FE-03 (IT-198), FE-04 (IT-199), and server consumers of saved scores. The start and result endpoints use the server timer. Verifying reported scores against gameplay is follow-up work.

## Play limit

Each Camper can start up to three attempts per Asia/Bangkok calendar day. Each attempt is one 30-second play. The quota resets at midnight, and an attempt uses a slot on the day it starts. A round that spans midnight can still be resumed without using a slot from the new day.

For example, a round starts at 23:59:45 on December 22 and ends at 00:00:15 on December 23, Bangkok time. It uses a December 22 play. Its score counts for December 23 in the daily-best view because the server deadline falls on that day. If the Camper starts and completes three more rounds on December 23, up to four results can be considered for that date. The view still exposes a single best score for that Camper and date. A late result submission keeps the date of the server deadline.

## Endpoints

Call these endpoints from the Passport app with the Camper session cookie. POST requests must be same-origin and use JSON. The server derives the Camper ID from the session. For local integration, apply the Waste Sorting migrations and sign in with a local Camper account.

### Read today's quota

`GET /api/games/waste-sorting/attempts` returns `{ "attemptsUsed": 0, "remainingAttempts": 3, "closed": false }` for a Camper with no attempts today. Use `remainingAttempts` for the Start and Replay labels. `closed` becomes `true` once Day 3 ends (the Asia/Bangkok date reaches `gear_config.camp_start_date` + 3); then disable Start and Replay and show that the game is closed. A Start after that returns `409 WASTE_SORTING_CLOSED`. The request can be repeated after a result submission, page reload, or `ATTEMPT_LIMIT_REACHED`.

### Start an attempt

`POST /api/games/waste-sorting/attempts` takes JSON in the form `{ "startRequestId": "<uuid>" }` with a client-generated UUID, reused if the start request is retried. At the start of gameplay, the server atomically reserves one of the Camper's three attempts for today and returns `attemptId`, `attemptNumber` (1–3 for an attempt started today, or `null` for an earlier day), `remainingAttempts` (today's quota), `startedAt`, `endsAt` (30 seconds after `startedAt`), and `remainingMs`. Repeating the same start request returns the original attempt ID and time window. When resuming or retrying an older attempt, the API returns `attemptNumber: null` and keeps today's remaining attempts. The FE can still resume that attempt using its ID and timer. Use `remainingMs` to start a monotonic countdown (for example, use `performance.now()` to measure time elapsed since receiving the response). The server recalculates it on each response, including resumes. An expired attempt returns `0`. A retry after that time does not restart the clock. Starting a fourth attempt on the same day after the third has ended returns `409` with code `ATTEMPT_LIMIT_REACHED`.

An attempt counts when the server starts it. An interrupted attempt still counts toward the limit. Disable Start while a request is pending and reuse its request ID on retry. A different request ID during an active attempt returns the same attempt ID and deadline without consuming another slot, including when the third attempt is active. That request ID remains linked to the same attempt after it ends. Use a fresh request ID when the user explicitly starts a new play. The start response restores the server timer and attempt identity. Gameplay state and the displayed score are managed by FE. To reconnect after a dropped response or reload, retry the original `startRequestId`. Calling Start with a fresh key after expiry consumes another slot. Use GET to check today's quota before starting.

Successful Start response (`200`):

```json
{
  "attemptId": "0fa7d608-cf97-49a8-9037-168b884695a8",
  "attemptNumber": 1,
  "remainingAttempts": 2,
  "startedAt": "2026-12-15T05:00:00.000Z",
  "endsAt": "2026-12-15T05:00:30.000Z",
  "remainingMs": 29990
}
```

For Start, an invalid UUID returns `400 VALIDATION_ERROR`. Session and origin errors use the shared auth contract. If the user has spent all three attempts and there is no active attempt to resume, a fresh Start returns `409 ATTEMPT_LIMIT_REACHED`.

**FE flow:** generate and retain a start request UUID when the Camper starts play, use `remainingMs` to drive the timer, then submit that attempt's final score. Preserve the same result payload on network errors. FE also keeps it on the device until the server saves or refuses it, and sends it again when the page is next opened. A fresh play gets a new start request UUID.

### Submit an attempt result

`POST /api/games/waste-sorting/results` saves one score per attempt. FE-04 calls it when gameplay completes at the end of the server's 30-second window. Keep the score visible and retain the same request body if submission needs to be retried.

Request (JSON):

```json
{
  "attemptId": "0fa7d608-cf97-49a8-9037-168b884695a8",
  "finalScore": 150
}
```

`attemptId` comes from Start. `finalScore` is the score displayed by FE for that play and must be a multiple of 50 from 0 through 5,000, inclusive, for a new result. Each round lasts 30 seconds and a correct sort earns 100 points. The current rules cap the raw score at 5,000 per round. Identical retries of previously saved results still return the original score. The running score never goes below zero: a penalty at zero keeps it at zero, so a miss followed by a correct sort scores 100 (confirmed in IT-198). A final score of zero is valid. BE checks attempt ownership, the server deadline and the score format. The stored total is currently client-reported. Verifying it against gameplay remains follow-up work.

Success and an identical retry both return `200` with the saved result:

```json
{
  "resultId": "0216a723-6052-40ba-b0bd-672d0857892c",
  "attemptId": "0fa7d608-cf97-49a8-9037-168b884695a8",
  "finalScore": 150,
  "submittedAt": "2026-12-15T05:00:30.000Z"
}
```

| HTTP    | Error code            | FE behavior                                                                                                                           |
| ------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 400     | `VALIDATION_ERROR`    | Check the attempt ID and the 0–5,000 range for new results and 50-point increments.                                                   |
| 401/403 | Shared auth errors    | Check the Camper session and same-origin request.                                                                                     |
| 404     | `ATTEMPT_NOT_FOUND`   | The attempt is missing or belongs to another Camper.                                                                                  |
| 409     | `ATTEMPT_IN_PROGRESS` | Refresh the timer by retrying Start with the original request ID, then retry the same result payload when `remainingMs` reaches zero. |
| 409     | `RESULT_CONFLICT`     | A different score is already saved. Stop retrying this payload. The error does not include the saved score.                           |
| 500     | `INTERNAL_ERROR`      | Preserve the displayed score and retry the same request.                                                                              |

The first accepted submission wins, including simultaneous submissions from different tabs. Submitting or retrying a result does not use another play. Late submissions are currently accepted for owned attempts after their gameplay window has ended.

## Proposed score evidence for FE-03 and FE-04

This is a follow-up payload proposal. FE can send the request above today. Before turning on verified scoring, agree on the server-issued item schedule per attempt, the shared item and bin identifiers, the score for a correct or incorrect sort, how missed items count, and when play is considered complete. Persist or reconstruct gameplay progress separately if FE needs to resume across tabs.

```json
{
  "attemptId": "0fa7d608-cf97-49a8-9037-168b884695a8",
  "finalScore": 150,
  "sorts": [
    { "spawnId": "item-01", "bin": "recycle", "elapsedMs": 4250 },
    { "spawnId": "item-02", "bin": "organic", "elapsedMs": 8100 }
  ]
}
```

`spawnId` identifies one occurrence in the attempt's server-known schedule, even if two items have the same artwork. `bin` is the selected bin (proposed IDs: `general`, `recycle`, `organic`). `elapsedMs` is relative to the attempt start. BE would check that every occurrence belongs to this attempt, appears at most once, and was sorted within its allowed window. It would derive missed items from the schedule and recalculate the score using the agreed rules. Client timestamps and totals alone do not prove gameplay.

## Storage and daily scores

Postgres links each saved result to its attempt and stores the score and the server submission time. The attempt identifies the authenticated Camper. Clients use the app endpoints. Direct access to the results and attempt tables stays restricted.

`public.waste_sorting_daily_best` is a server-only view for consumers such as Wrap (IT-149). It returns one row per Camper and completion date with `house_id` (current house assignment), `camper_id`, `completed_on` (an Asia/Bangkok calendar date), and `best_score` (the highest raw score that day). A round's completion date comes from its server deadline, `started_at + 30 seconds`, so submitting the score after midnight preserves the original completion date.

Wrap selects a house and its camp date range, then sums `best_score` across the matching rows. Campers without a completed round contribute zero through the absence of a row. Keep individual rows on the server and expose the house total to Wrap viewers.

The data source was verified with Supabase local fixtures. IT-149 still needs to connect it to snapshot generation and verify the published score slide.

## Gear conversion (IT-204)

[PR #57](https://github.com/itlarngear-chula/larngear26-passport/pull/57) reads saved Waste Sorting results on recalculation. Only completion dates December 22–24, 2026 (Asia/Bangkok) qualify. It uses the best score per Camper on each of those days, treats members who did not play as zero, and caps each score's contribution at 2,000 for Gear conversion before applying the 35,000 daily house cap and rounding to the nearest 100. A raw score of 5,000 is stored in full and contributes the same Gear as 2,000. Raw scores outside the Gear award dates remain available to Wrap.

The result submission commits independently of Gear. The Gear job posts only the difference per house, source, and day, so retries preserve the same house total when the inputs do not change.
