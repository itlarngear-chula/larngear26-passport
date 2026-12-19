# Wordle API Contract (`[12]`)

- Schema: [`docs/db/wordle.md`](../db/wordle.md) (`IT-12-BE-01`)
- Server code: `src/lib/wordle/*`, `src/app/api/wordle/*`
- FE types: `src/types/wordle.ts` (`IT-12-FE-01`). Server wire types in `src/lib/wordle/types.ts` mirror them field for field.

## Camper Endpoints (`IT-12-BE-02`)

### Rules that apply to every endpoint

- Every endpoint needs an active Camper session (`lg_passport_session` cookie). The camper and their house come from the session, never from the request.
- `POST` endpoints also need a same-origin request (`Origin` / `Sec-Fetch-Site`), the same as other camper mutations.
- Every response is `Cache-Control: no-store`.
- **No response contains an answer the camper has not solved.** Feedback is computed on the server from the camper's own guess; the answer field is never sent. A camper sees the letters of a word only through their own correct guess.
- Opening and closing are checked against the **server clock** only. Clients should use `serverNow` from `GET /api/wordle/status` for countdowns, not the device clock.
- A daily word is **locked** before `opens_at` (18:00 Asia/Bangkok), **open** from `opens_at` until `closes_at` (default 23:59 Asia/Bangkok the same camp day), and **closed** from `closes_at` onward. `closes_at` is exclusive: a submission at exactly `closes_at` (23:59:00) is rejected.
- Wordle runs on **camp Days 1-3** (22-24 December 2026). There is no Day 4 word: `day` is `1`-`3`, and a Day 4 row left in the database is ignored.
- The bonus word closes with Day 3 (`closes_at` 24 December 23:59 Asia/Bangkok). **From Day 3 23:59 onward every answer and bonus submission returns `CLOSED`**, whatever else is true for that camper (locked bonus, no house, wrong length).
- Answers are normalized before they are checked: letters are uppercased and whitespace is removed, so `"itim skibidi"` becomes `ITIMSKIBIDI`. Any other character (digits, punctuation, non-ASCII letters) is a `VALIDATION_ERROR`.
- Timestamps are ISO-8601 UTC strings.

### Error body

Every non-2xx response has this shape. `details` and `retryAfter` are included only when they apply.

```json
{
  "error": {
    "code": "INVALID_LENGTH",
    "details": { "expectedLength": "10", "receivedLength": "8" }
  }
}
```

### Error codes

| Code                | HTTP | When                                                                           | `details` / extra                                     |
| ------------------- | ---- | ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `NOT_OPEN_YET`      | 409  | Submitted before the word's `opens_at`                                         | `opensAt`                                             |
| `ALREADY_ANSWERED`  | 409  | The camper has already submitted this day's answer (also under concurrency)    |                                                       |
| `CLOSED`            | 409  | Submitted at or after the word's `closes_at`                                   | `closedAt`                                            |
| `BONUS_LOCKED`      | 403  | Bonus guess before the Day 3 word was answered correctly                       |                                                       |
| `RATE_LIMITED`      | 429  | A bonus guess within 5 seconds of the previous one                             | `Retry-After` header and `error.retryAfter` (seconds) |
| `INVALID_LENGTH`    | 400  | The normalized letter count does not match the word's pattern                  | `expectedLength`, `receivedLength`                    |
| `VALIDATION_ERROR`  | 400  | Body is not a JSON object, wrong field types, `day` outside 1-3, non-letters   | field name -> message                                 |
| `NOT_FOUND`         | 404  | No word is configured for that day (or no bonus word)                          |                                                       |
| `FORBIDDEN`         | 403  | Not a Camper session, cross-origin `POST`, or the camper has no house assigned |                                                       |
| `UNAUTHORIZED`      | 401  | No session                                                                     |                                                       |
| `SESSION_EXPIRED`   | 401  | Session expired                                                                |                                                       |
| `PAYLOAD_TOO_LARGE` | 413  | Body over 1 KiB                                                                |                                                       |
| `INTERNAL_ERROR`    | 500  | Unexpected server or database error                                            |                                                       |

When more than one applies, a submission is checked in this order: session and origin -> body -> word exists -> `NOT_OPEN_YET` / `CLOSED` -> house -> (bonus: `BONUS_LOCKED`) -> letters and `INVALID_LENGTH` -> (bonus: rate limit) -> store. The time window comes first, so a submission after `closes_at` is always `CLOSED`, even when the bonus is locked or the length is wrong.

---

### `GET /api/wordle/status`

The camper's view of Days 1-3 and the bonus.

**Day `state`**

| State      | Meaning                                                      | `hint` | `submission` |
| ---------- | ------------------------------------------------------------ | ------ | ------------ |
| `locked`   | Before `opensAt`                                             | `null` | `null`       |
| `open`     | Between `opensAt` and `closesAt`, not answered               | set    | `null`       |
| `answered` | The camper has submitted (stays `answered` after `closesAt`) | set    | set          |
| `closed`   | `closesAt` has passed and the camper never answered          | set    | `null`       |

`hint` is `null` when no hint is set, even when the day is open.

**Bonus `state`**

| State      | Meaning                              | `hint` | `guesses`                      |
| ---------- | ------------------------------------ | ------ | ------------------------------ |
| `locked`   | Day 3 not yet answered correctly     | `null` | `[]`                           |
| `unlocked` | Day 3 correct, bonus not yet solved  | set    | the camper's own, oldest first |
| `solved`   | The camper has a correct bonus guess | set    | the camper's own, oldest first |

Other fields:

- `pattern`: word lengths in order; `[4, 7]` means two words, 11 tiles in total. Shown for every day, including locked ones.
- `totalLength`: sum of `pattern`.
- `currentDay`: the day whose window contains `serverNow`, or `null` between windows.
- `awardsGear`: `true` on Days 1 and 2, `false` on Day 3. The bonus awards no Gear. Gear itself is handled by `IT-12-BE-04`.

**Response `200 OK`** (Day 3 evening, Days 1 and 3 answered, bonus unlocked)

```json
{
  "serverNow": "2026-12-24T13:10:00.000Z",
  "currentDay": 3,
  "days": [
    {
      "day": 1,
      "state": "answered",
      "pattern": [9],
      "totalLength": 9,
      "hint": "Day 1 hint",
      "opensAt": "2026-12-22T11:00:00.000Z",
      "closesAt": "2026-12-22T16:59:00.000Z",
      "awardsGear": true,
      "submission": {
        "guess": "ADMISSIOX",
        "feedback": [
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "absent"
        ],
        "isCorrect": false,
        "submittedAt": "2026-12-22T11:42:10.000Z"
      }
    },
    {
      "day": 2,
      "state": "closed",
      "pattern": [8],
      "totalLength": 8,
      "hint": null,
      "opensAt": "2026-12-23T11:00:00.000Z",
      "closesAt": "2026-12-23T16:59:00.000Z",
      "awardsGear": true,
      "submission": null
    },
    {
      "day": 3,
      "state": "answered",
      "pattern": [7],
      "totalLength": 7,
      "hint": "Day 3 hint",
      "opensAt": "2026-12-24T11:00:00.000Z",
      "closesAt": "2026-12-24T16:59:00.000Z",
      "awardsGear": false,
      "submission": {
        "guess": "NIAOKAI",
        "feedback": [
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct"
        ],
        "isCorrect": true,
        "submittedAt": "2026-12-24T12:01:00.000Z"
      }
    }
  ],
  "bonus": {
    "state": "unlocked",
    "pattern": [4, 7],
    "totalLength": 11,
    "hint": "Bonus hint",
    "guesses": [
      {
        "guess": "ITIMSKIBIDX",
        "feedback": [
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "absent"
        ],
        "isCorrect": false,
        "submittedAt": "2026-12-24T12:05:00.000Z"
      }
    ],
    "solvedAt": null
  }
}
```

Before the first day opens, every day is `locked` with `hint: null` and `submission: null`, `currentDay` is `null`, and `bonus` is `{ "state": "locked", "hint": null, "guesses": [], "solvedAt": null, ... }`.

---

### `POST /api/wordle/answer`

Submits the camper's **one** answer for a day. The guess is checked and stored on the server and cannot be changed. The `(camper_id, word_id)` unique key in the database decides the winner, so concurrent requests store exactly one answer and the rest get `ALREADY_ANSWERED`.

**Request** (`Content-Type: application/json`, max 1 KiB)

```json
{ "day": 3, "answer": "niaokai" }
```

| Field    | Type    | Rules                                                                                                       |
| -------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| `day`    | integer | `1`-`3`                                                                                                     |
| `answer` | string  | Letters and spaces only, max 128 characters; after normalization its length must equal the sum of `pattern` |

**Response `201 Created`**

```json
{
  "day": 3,
  "guess": "NIAOKAI",
  "feedback": [
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct"
  ],
  "isCorrect": true,
  "submittedAt": "2026-12-24T12:01:00.000Z",
  "bonusUnlocked": true
}
```

`feedback` has one entry per letter of `guess` (spaces removed):

- `correct`: right letter in the right place
- `present`: the letter is in the answer at another position. Repeated letters are only marked `present` as many times as they still appear unmatched in the answer.
- `absent`: not in the answer, or every copy is already accounted for

`bonusUnlocked` is `true` once the camper's Day 3 answer is correct.

**Errors:** `VALIDATION_ERROR`, `INVALID_LENGTH`, `NOT_OPEN_YET`, `CLOSED`, `ALREADY_ANSWERED`, `NOT_FOUND`, `FORBIDDEN`, plus the shared session errors.

```json
{ "error": { "code": "ALREADY_ANSWERED" } }
```

```json
{
  "error": {
    "code": "CLOSED",
    "details": { "closedAt": "2026-12-22T16:59:00.000Z" }
  }
}
```

```json
{
  "error": {
    "code": "NOT_OPEN_YET",
    "details": { "opensAt": "2026-12-23T11:00:00.000Z" }
  }
}
```

---

### `POST /api/wordle/bonus`

Submits a bonus guess. Unlocked by a correct Day 3 answer; open until the bonus word's `closes_at` (Day 3 23:59 Asia/Bangkok). Until then guesses are unlimited but rate limited to **1 every 5 seconds per camper**. Only a guess that passes every other check counts toward the limit, so a guess with the wrong length does not make the camper wait. Every accepted guess is stored. The first correct guess records the solve; later correct guesses are stored but do not add a second solve.

**Request** (`Content-Type: application/json`, max 1 KiB)

```json
{ "guess": "itim skibidi" }
```

**Response `201 Created`**

```json
{
  "guess": "ITIMSKIBIDI",
  "feedback": [
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct"
  ],
  "isCorrect": true,
  "solved": true,
  "submittedAt": "2026-12-24T12:06:00.000Z"
}
```

`solved` is `true` if this guess or any earlier one was correct.

**Errors:** `BONUS_LOCKED`, `RATE_LIMITED`, `VALIDATION_ERROR`, `INVALID_LENGTH`, `NOT_OPEN_YET`, `CLOSED` (the bonus word's own `opens_at` / `closes_at`, which ends with Day 3), `NOT_FOUND`, `FORBIDDEN`, plus the shared session errors.

```json
{ "error": { "code": "BONUS_LOCKED" } }
```

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 4
Cache-Control: no-store

{ "error": { "code": "RATE_LIMITED", "retryAfter": 4 } }
```
