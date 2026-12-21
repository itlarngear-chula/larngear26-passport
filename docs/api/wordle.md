# Wordle API Contract (`[12]`)

- Schema: [`docs/db/wordle.md`](../db/wordle.md) (`IT-12-BE-01`)
- Server code: `src/lib/wordle/*`, `src/app/api/wordle/*`, `src/app/api/admin/wordle/*`
- FE types: `src/types/wordle.ts` (`IT-12-FE-01`). Server wire types in `src/lib/wordle/types.ts` mirror them field for field. Admin wire types (`AdminWordle*`) are in `src/lib/wordle/types.ts`.
- Sections: [Camper Endpoints](#camper-endpoints-it-12-be-02) · [Admin Endpoints](#admin-endpoints-it-12-be-03) · [Gear](#gear-it-12-be-04)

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
- `awardsGear`: `true` on Days 1, 2 and 3. The bonus awards no Gear. See [Gear](#gear-it-12-be-04).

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
      "awardsGear": true,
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

---

## Admin Endpoints (`IT-12-BE-03`)

Admins use these endpoints to manage the 3 daily words and the bonus word, and to see per-house results. The dashboard UI is `[07]`; FE integration is `IT-12-FE-05`.

### Rules that apply to every Admin endpoint

- Every endpoint needs an **Admin session** with the `wordle.manage` permission. Both Admin roles (`staff` and `super_admin`) have it (see [`docs/api/admin.md`](admin.md#permissions)). The route calls `requireAdminPermission`, which calls `requireAdmin()`. **A Camper session gets `403 FORBIDDEN`** on every route, and nothing is read or written.
- `PUT` also needs a same-origin request (`Origin` / `Sec-Fetch-Site`). A cross-origin `PUT` gets `403 FORBIDDEN` before the database is touched.
- Every response is `Cache-Control: no-store`.
- **These responses contain the answers.** Never cache them or show them to Campers.
- The acting Admin comes from the session, never from the request. Every change is recorded (see [Audit](#audit)).
- Timestamps in responses are ISO-8601 UTC strings. Errors use the [error body](#error-body) above.

### Admin error codes

The codes and shapes match the FE contract in `src/types/wordle.ts` and `src/lib/api/wordle.ts` (FE `#75`).

| Code                    | HTTP | When                                                                                                            | `details`                                            |
| ----------------------- | ---- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `VALIDATION_ERROR`      | 400  | Bad JSON or non-object body, unknown field, invalid `answer`, `hint`, times (or `closesAt` not after `opensAt`) | field name -> message                                |
| `WORD_ALREADY_ANSWERED` | 409  | The new answer changes the **letters** of a word campers have answered, and `confirmAnsweredEdit` is not `true` | `answeredCount`, `confirmAnsweredEdit` (explanation) |
| `NOT_FOUND`             | 404  | No Day 1-3 or bonus word has this `id` (a Day 4 row cannot be edited)                                           | `id`                                                 |
| `FORBIDDEN`             | 403  | Camper session, or cross-origin `PUT`                                                                           |                                                      |
| `UNAUTHORIZED`          | 401  | No session                                                                                                      |                                                      |
| `SESSION_EXPIRED`       | 401  | Session expired                                                                                                 |                                                      |
| `PAYLOAD_TOO_LARGE`     | 413  | `PUT` body over 4 KiB                                                                                           |                                                      |
| `INTERNAL_ERROR`        | 500  | Unexpected server or database error                                                                             |                                                      |

---

### `GET /api/admin/wordle/words`

Lists the Day 1, Day 2 and Day 3 words in that order, then the bonus word. A Day 4 row, if one is left in the database, is not listed. Each item is an `AdminWordleWordItem`.

**Response `200 OK`**

```json
{
  "words": [
    {
      "id": "6f9139f0-4dc5-448b-871c-a52414fda71f",
      "slot": "day1",
      "day": 1,
      "isBonus": false,
      "answer": "ADMISSION",
      "pattern": [9],
      "totalLength": 9,
      "hint": "A way in",
      "opensAt": "2026-12-22T11:00:00.000Z",
      "closesAt": "2026-12-22T16:59:00.000Z",
      "answeredCount": 42,
      "correctCount": 30,
      "updatedAt": "2026-12-20T03:15:00.000Z",
      "updatedBy": "34034794-e8dc-4a76-b406-d80b0260a86d"
    },
    {
      "id": "7acaa27f-89c4-4f45-812e-6ea03c6cf672",
      "slot": "bonus",
      "day": null,
      "isBonus": true,
      "answer": "ITIM SKIBIDI",
      "pattern": [4, 7],
      "totalLength": 11,
      "hint": "",
      "opensAt": "2026-12-22T11:00:00.000Z",
      "closesAt": "2026-12-24T16:59:00.000Z",
      "answeredCount": 0,
      "correctCount": 0,
      "updatedAt": "2026-12-19T00:00:00.000Z",
      "updatedBy": null
    }
  ]
}
```

| Field                | Meaning                                                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `slot`               | `"day1"`, `"day2"`, `"day3"` or `"bonus"`                                                                                                                   |
| `day`                | `1`-`3` for a daily word, `null` for the bonus word                                                                                                         |
| `answer`             | The answer with a space between words (from `pattern`), so it can be sent back unchanged in `PUT`                                                           |
| `hint`               | The hint, or `""` if the word has none                                                                                                                      |
| `opensAt`/`closesAt` | Always set (the bonus window runs from Day 1 to the end of Day 3). Typed `string \| null` in the FE                                                         |
| `answeredCount`      | Daily word: its submissions. Bonus word: campers with at least one guess. Above `0` means the [edit rule](#editing-a-word-that-already-has-answers) applies |
| `correctCount`       | Daily word: its correct submissions. Bonus word: campers who solved it                                                                                      |
| `updatedBy`          | Admin who last edited the word through this API, or `null`                                                                                                  |
| `isPublished`        | `false` for a draft. Campers see only published words, inside their opening and closing window                                                              |

These counts include every stored answer; the [summary](#get-apiadminwordlesummary) counts only active campers in a house.

---

### `PUT /api/admin/wordle/words/:id`

Edits the word's answer, hint and open/close times. **Every field is optional: one left out keeps its stored value**, and `opensAt` / `closesAt` may also be `null` with the same meaning (the Admin panel sends `null` for the bonus word, whose window it does not edit). `pattern` is never sent; it is **derived from the spaces in `answer`**.

**Request** (`Content-Type: application/json`, max 4 KiB)

```json
{
  "answer": "see you at cu",
  "hint": "What we say on the last day",
  "opensAt": "2026-12-22T18:00:00+07:00",
  "closesAt": "2026-12-22T23:59:00+07:00"
}
```

| Field                 | Type           | Rules                                                                                                                                                                                                                                                                                                          |
| --------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `answer`              | string         | **Only letters `A-Z` (any case) and the space character.** At most **128 characters** as sent, at most **32 letters** in total (spaces not counted), at most **11 letters per word** and at most **8 words**. Normalized: uppercased, leading/trailing spaces dropped, a run of spaces counts as one separator |
| `hint`                | string         | Trimmed; must not be blank; at most **300 characters**                                                                                                                                                                                                                                                         |
| `opensAt`             | string \| null | ISO-8601 **with a timezone** (`Z` or `+07:00`), e.g. `2026-12-22T18:00:00+07:00`. `null` keeps the stored time                                                                                                                                                                                                 |
| `closesAt`            | string \| null | Same format. The resulting window (sent or stored times) must have `closesAt` after `opensAt`. Exclusive: campers can answer until just before it                                                                                                                                                              |
| `confirmAnsweredEdit` | boolean        | Optional, default `false`. See [the edit rule](#editing-a-word-that-already-has-answers)                                                                                                                                                                                                                       |
| `isPublished`         | boolean        | Optional. `true` publishes the word to campers and `false` makes it a draft again. Applied after the other fields are saved; left out keeps the stored state                                                                                                                                                   |

The letter limits match the Admin panel (`wordle-admin-validation.ts`), so every saved word fits the mobile board; the 32-letter total is also a `wordle_words` CHECK. Any other field (including `pattern`, `slot`, `day` and `isBonus`) is a `VALIDATION_ERROR`. The word's slot (Day 1-3 or bonus) cannot be changed.

**Normalization examples**

| `answer` sent         | Stored `answer`                   | Derived `pattern` | Returned `answer` |
| --------------------- | --------------------------------- | ----------------- | ----------------- |
| `"niaokai"`           | `NIAOKAI`                         | `[7]`             | `NIAOKAI`         |
| `" itim  skibidi "`   | `ITIMSKIBIDI`                     | `[4, 7]`          | `ITIM SKIBIDI`    |
| `"See You At CU"`     | `SEEYOUATCU`                      | `[3, 3, 2, 2]`    | `SEE YOU AT CU`   |
| `"ADM1SSION"`         | rejected                          |                   |                   |
| `"ÉCOLE"`, `"สวัสดี"` | rejected                          |                   |                   |
| `"ABCDEFGHIJKL"`      | rejected (12 letters in one word) |                   |                   |

**Response `200 OK`**

```json
{
  "word": {
    "id": "6f9139f0-4dc5-448b-871c-a52414fda71f",
    "slot": "day1",
    "day": 1,
    "isBonus": false,
    "answer": "SEE YOU AT CU",
    "pattern": [3, 3, 2, 2],
    "totalLength": 10,
    "hint": "What we say on the last day",
    "opensAt": "2026-12-22T11:00:00.000Z",
    "closesAt": "2026-12-22T16:59:00.000Z",
    "answeredCount": 0,
    "correctCount": 0,
    "updatedAt": "2026-12-20T03:15:00.000Z",
    "updatedBy": "34034794-e8dc-4a76-b406-d80b0260a86d"
  },
  "changedFields": ["answer", "pattern", "hint"],
  "regradedCount": 0
}
```

- `word`: the word after the edit, in the same shape as the list.
- `changedFields`: which of `answer`, `pattern`, `hint`, `opensAt` and `closesAt` changed. `[]` means the request matched what was stored: nothing is written and nothing is audited.
- `regradedCount`: stored answers whose `isCorrect` changed because of this edit (only non-zero with `confirmAnsweredEdit`).

`changedFields` and `regradedCount` are extra to the FE's `AdminUpdateWordleWordResponse`, which reads only `word`.

**Validation error example** (`400`)

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "details": {
      "answer": "answer may contain only letters A-Z and spaces.",
      "closesAt": "closesAt must be after opensAt."
    }
  }
}
```

All invalid fields are reported together. Possible `answer` messages: must be a string; only letters A-Z and spaces; at least one letter; at most 128 characters including spaces; at most 8 words; at most 32 letters; at most 11 letters in each word. When only one of `opensAt` / `closesAt` is sent, the window is checked against the stored other time, and an invalid window returns the same `closesAt` message.

#### Editing a word that already has answers

**Decision: changing the answer's letters after campers have answered is rejected unless the request explicitly confirms it.**

| Change                                                                               | No answers yet | Has answers (`answeredCount > 0`)                                                                |
| ------------------------------------------------------------------------------------ | -------------- | ------------------------------------------------------------------------------------------------ |
| `hint`, `opensAt`, `closesAt`                                                        | Allowed        | Allowed                                                                                          |
| Spacing only, same letters (e.g. `ITIMSKIBIDI` -> `ITIM SKIBIDI`; changes `pattern`) | Allowed        | Allowed: no answer's correctness changes                                                         |
| Different letters                                                                    | Allowed        | `409 WORD_ALREADY_ANSWERED`, nothing changes. Resend with `"confirmAnsweredEdit": true` to apply |

With `"confirmAnsweredEdit": true`, in **one transaction**:

- **Daily word:** every submission for that word is regraded: `isCorrect` becomes `guess == new answer`. A guess whose length no longer matches is simply incorrect. Campers keep their one submission; they cannot answer again.
- **Bonus word:** every bonus guess is regraded, and the solves are rebuilt from each camper's first correct guess (so `solvedAt` becomes that guess's time).
- Gear (Days 1-3) follows: the next Gear run reads the regraded results and posts the difference (see [Gear](#gear-it-12-be-04)).
- Regrading **Day 3** changes who has the bonus unlocked. Bonus guesses and solves already stored are kept.
- Camper feedback is computed at read time, so `GET /api/wordle/status` shows feedback against the new answer straight away.

The edit locks the word row (and, for the bonus, blocks new bonus guesses) until it commits, so every answer already stored is counted and regraded. Known limit: the Camper endpoints grade a guess before storing it, so a guess graded in the few milliseconds before the edit commits, and stored just after it, keeps the grade from the old answer. Edit a word while it is open only when you must.

```json
{
  "error": {
    "code": "WORD_ALREADY_ANSWERED",
    "details": {
      "answeredCount": "42",
      "confirmAnsweredEdit": "Campers have already answered this word. Send confirmAnsweredEdit: true to change the answer and regrade their answers."
    }
  }
}
```

The Admin panel checks `answeredCount` from the list first and asks the Admin to confirm before it sends `"confirmAnsweredEdit": true`; the `409` covers answers that arrived after the list was loaded.

#### Audit

Every edit that changes something writes one `admin_audit_log` entry in the same transaction as the change, readable through `GET /api/admin/audit?action=wordle.words.update` (Super Admin):

```json
{
  "adminId": "34034794-e8dc-4a76-b406-d80b0260a86d",
  "action": "wordle.words.update",
  "entityType": "wordle_word",
  "entityId": "6f9139f0-4dc5-448b-871c-a52414fda71f",
  "meta": {
    "changedFields": ["answer", "pattern", "hint"],
    "before": { "answer": "ADMISSION", "pattern": [9] },
    "after": { "answer": "SEEYOUATCU", "pattern": [3, 3, 2, 2] },
    "answeredCount": 0,
    "regradedCount": 0
  }
}
```

`before` / `after` hold the changed `answer`, `pattern`, `opensAt` and `closesAt`. The hint is free text, so the log records only that it changed (in `changedFields`), not its content. The word itself also keeps `updatedBy` / `updatedAt`.

**Errors:** `VALIDATION_ERROR`, `WORD_ALREADY_ANSWERED`, `NOT_FOUND`, `FORBIDDEN`, `PAYLOAD_TOO_LARGE`, plus the shared session errors.

---

### `GET /api/admin/wordle/summary`

Totals and per-house results. **No camper names, IDs or guesses are included.**

**Response `200 OK`**

```json
{
  "totalCampersAnswered": 57,
  "totalBonusSolves": 1,
  "houses": [
    {
      "houseId": "11111111-1111-4111-8111-111111111209",
      "houseName": "Alpha",
      "color": "#3366ff",
      "memberCount": 30,
      "days": [
        { "day": 1, "answeredCount": 28, "correctCount": 21 },
        { "day": 2, "answeredCount": 25, "correctCount": 9 },
        { "day": 3, "answeredCount": 4, "correctCount": 2 }
      ],
      "bonusSolves": 1
    }
  ]
}
```

| Field                  | Meaning                                                                |
| ---------------------- | ---------------------------------------------------------------------- |
| `totalCampersAnswered` | Campers (counted once each) who have answered at least one of Days 1-3 |
| `totalBonusSolves`     | Sum of `bonusSolves` over every house                                  |
| `houses`               | Every house, sorted by `houseName`, including houses with no answers   |
| `memberCount`          | Active campers currently in the house                                  |
| `days`                 | Always Days 1, 2 and 3 in order, with zeros before a day has answers   |
| `days[].answeredCount` | Those members who have submitted that day's answer                     |
| `days[].correctCount`  | Those members whose answer is correct                                  |
| `bonusSolves`          | Those members who have solved the bonus                                |

Every count, the totals included, uses each camper's **current** house and only **active** (not deactivated) campers, the same roster the Gear recalculation uses (`wordle_gear_stats`). So `correctCount` never exceeds `memberCount`, and a reassigned camper's answers move with them.

**Errors:** `FORBIDDEN`, plus the shared session errors.

---

## Gear (`IT-12-BE-04`)

Wordle results are credited to house Gear automatically by the Gear recalculation from `IT-204` (scheduled `POST /api/cron/gear`, or the Super Admin recalculate action). Wordle has no endpoint of its own for this. It provides one database view, and the Gear job owns the formula, the schedule and the ledger. Contract on the Gear side: [`docs/api/gear-recalculation.md`](gear-recalculation.md).

| Source         | Gear key                               | Per house and day                               | Max                        |
| -------------- | -------------------------------------- | ----------------------------------------------- | -------------------------- |
| `wordle_daily` | `wordle_daily / day-1` through `day-3` | `10,000 × correct ÷ members`, nearest 100       | 10,000 a day, 30,000 total |
| Bonus word     | none                                   | No Gear. Solves are reported as statistics only | 0                          |

- **Input:** `public.wordle_gear_stats` (`house_id`, `day`, `correct_campers`, `bonus_solvers`). Every house has a row for each of Days 1-3; a house with no answers has `0`, not a missing row or an error. See [`docs/db/wordle.md`](../db/wordle.md#publicwordle_gear_stats).
- **Who counts:** active campers by their **current** house, the same roster as the Gear job's `members`, so `correct ≤ members`. A deactivated camper's answer stops counting.
- **The day** is the word's day (`wordle_words.day`), not the time of the submission.
- **Corrections:** the view reads the stored answers every time. After an Admin regrade (`confirmRegrade`, see above), the next Gear run posts only the difference. A re-run with no new answers posts nothing.
- **Independence:** the view is read-only and nothing triggers on the Wordle tables, so a Gear failure never affects storing answers.
- **Privacy:** counts only. No camper IDs, names or guesses. No client or API role can read the view; only the Gear job's `gear_game_inputs()` does.

**Worked example** (the fixture in `supabase/tests/wordle_gear_stats.test.sql`)

| House | Members | Day 1 correct → Gear | Day 2 correct → Gear | Day 3 correct → Gear | Total  |
| ----- | ------- | -------------------- | -------------------- | -------------------- | ------ |
| A     | 4       | 3 → 7,500            | 1 → 2,500            | 0 → 0                | 10,000 |
| B     | 3       | 1 → 3,300            | 2 → 6,700            | 3 → 10,000           | 20,000 |
