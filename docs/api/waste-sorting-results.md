# Waste Sorting API (IT-200)

For FE-03 (IT-198) and FE-04 (IT-199). Start and result submission are implemented locally. Server-verified scoring and Gear conversion are follow-up work.

## Play limit

Each Camper can start up to three attempts. Each attempt is one 30-second play and produces its own result. This supersedes the three-rounds-per-game interpretation in the earlier draft. The current draft applies the three-attempt limit for the full event.

## Endpoints

Call both endpoints from the Passport app using same-origin POST requests with JSON and the Camper app session cookie. The server derives the Camper ID from the session. For local integration, apply both Waste Sorting migrations and sign in with a real local Camper session; browser-only mock auth cannot call these endpoints.

### Start an attempt

`POST /api/games/waste-sorting/attempts` takes JSON in the form `{ "startRequestId": "<uuid>" }` with a client-generated UUID, reused if the start request is retried. At the start of gameplay, the server atomically reserves one of the Camper's three attempts and returns `attemptId`, `attemptNumber` (1–3), `remainingAttempts`, `startedAt`, `endsAt` (30 seconds after `startedAt`), and `remainingMs`. Repeating the same start request returns the original attempt ID and time window with the current number of remaining attempts. Use `remainingMs` to start a monotonic countdown (for example, use `performance.now()` to measure time elapsed since receiving the response). The server recalculates it on each response, including resumes. An expired attempt returns `0`. A retry after that time does not restart the clock. Starting a fourth attempt after the third has ended returns `409` with code `ATTEMPT_LIMIT_REACHED`.

An attempt counts when the server starts it. An interrupted attempt still counts toward the limit. Disable Start while a request is pending and reuse its request ID on retry. A different request ID during an active attempt returns the same attempt ID and deadline without consuming another slot, including when the third attempt is active. That request ID remains linked to the same attempt after it ends. Use a fresh request ID when the user explicitly starts a new play. The start response restores the server timer and attempt identity. Gameplay state and the displayed score are managed by FE. To reconnect after a dropped response or reload, retry the original `startRequestId`. Calling Start with a fresh key after expiry consumes another slot. The Start endpoint does not serve as a read-only status check.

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

**FE flow:** generate and retain a start request UUID when the Camper starts play, use `remainingMs` to drive the timer, then submit that attempt's final score. Preserve the same result payload on network errors. A fresh play gets a new start request UUID.

### Submit an attempt result

`POST /api/games/waste-sorting/results` saves one score per attempt. FE-04 calls it when gameplay completes at the end of the server's 30-second window. Keep the score visible and retain the same request body if submission needs to be retried.

Request (JSON):

```json
{
  "attemptId": "0fa7d608-cf97-49a8-9037-168b884695a8",
  "finalScore": 120
}
```

`attemptId` comes from Start. `finalScore` is the score displayed by FE for that play and must be a whole number from 0 through 30,000, inclusive. Proposed FE scoring behavior: apply penalties to the running raw score, which may go below zero. At the end, display and submit `Math.max(0, rawScore)`. A final score of zero is valid. Treat 30,000 as a provisional limit while scoring rules are finalized. An above-limit score is a validation error. BE checks attempt ownership, the server deadline and the score format. The stored total is currently client-reported and has not been verified against gameplay. It is ineligible for Gear under this API.

Success and an identical retry both return `200` with the saved result:

```json
{
  "resultId": "0216a723-6052-40ba-b0bd-672d0857892c",
  "attemptId": "0fa7d608-cf97-49a8-9037-168b884695a8",
  "finalScore": 120,
  "submittedAt": "2026-12-15T05:00:30.000Z"
}
```

| HTTP    | Error code            | FE behavior                                                                                                                           |
| ------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 400     | `VALIDATION_ERROR`    | Check the attempt ID and the 0–30,000 whole-number score range.                                                                       |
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
  "finalScore": 120,
  "sorts": [
    { "spawnId": "item-01", "bin": "recycle", "elapsedMs": 4250 },
    { "spawnId": "item-02", "bin": "organic", "elapsedMs": 8100 }
  ]
}
```

`spawnId` identifies one occurrence in the attempt's server-known schedule, even if two items have the same artwork. `bin` is the selected bin (proposed IDs: `general`, `recycle`, `organic`). `elapsedMs` is relative to the attempt start. BE would check that every occurrence belongs to this attempt, appears at most once, and was sorted within its allowed window. It would derive missed items from the schedule and recalculate the score using the agreed rules. Client timestamps and totals alone do not prove gameplay.

## Storage and Gear

Postgres links each result to its attempt and stores the score and server submission time. The attempt identifies the authenticated Camper. The app API uses a server-only RPC. Clients have no direct table or RPC access.

Every completed attempt should save a score. If the team enables Gear rewards, route only verified, eligible scores into the shared Gear protocol. Use the saved result ID as the operation identity so Gear retries do not grant a duplicate reward.
