# Wordle Database Schema (`[12]` `IT-12-BE-01`)

- Migration: `supabase/migrations/20261219100000_wordle.sql`
- Seed script: `scripts/seed-wordle.ts` (`pnpm seed:wordle`)
- Admin views and edit function: `supabase/migrations/20261219100200_wordle_admin.sql` (`IT-12-BE-03`; API in [`docs/api/wordle.md`](../api/wordle.md#admin-endpoints-it-12-be-03))
- Gear view: `supabase/migrations/20261219100250_wordle_gear_stats.sql` (`IT-12-BE-04`)
- Tests: `supabase/tests/wordle.test.sql`, `supabase/tests/wordle_gear_stats.test.sql` and `supabase/tests/wordle_admin.test.sql` (pgTAP, `pnpm supabase test db`), `tests/wordle-seed.test.ts`

Wordle has 3 daily words (camp Days 1-3) and one bonus word. The schema still accepts `day` 1-4, but the game uses Days 1-3 only and the API ignores any Day 4 row. A camper gets one submission per daily word. The bonus word allows unlimited guesses, and only the first correct one is recorded as a solve.

## Access

All four tables have RLS enabled, and `anon` and `authenticated` have no privileges, so the answers cannot be read through the Supabase Data API. Campers sign in with the `lg_passport_session` cookie, not a Supabase JWT, so `auth.uid()` is NULL on camper requests and the API routes read and write as `service_role`. The API reads and writes only the session camper's rows, returns a hint only once its word is open, and never returns an answer. Admin routes require `wordle.manage`.

`20261219100300_rls_wordle.sql` (IT-12-BE-05) adds a RESTRICTIVE `*_deny_clients` policy (`FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)`) to each table. A grant or a permissive policy added by mistake therefore still exposes no row and admits no write. The migration also restates the revokes on the Admin views, `wordle_gear_stats` and the Wordle functions. Admins get no direct access through their own JWT.

Policy tests: `tests/rls/wordle.test.sql` (158 pgTAP assertions, run with `pnpm supabase test db tests/rls/wordle.test.sql`). They cover every blocked read and write for anon, a camper, staff and super_admin, the second layer under an accidental grant, and what `service_role` can do.

---

## Tables

### `public.wordle_words`

The daily words and the bonus word.

| Column       | Type          | Constraints / Notes                                                                                            |
| ------------ | ------------- | -------------------------------------------------------------------------------------------------------------- |
| `id`         | `uuid`        | Primary key (`gen_random_uuid()`)                                                                              |
| `kind`       | `text`        | `NOT NULL`, `daily` or `bonus`                                                                                 |
| `day`        | `smallint`    | `1`-`4` when `kind = 'daily'`; `NULL` when `kind = 'bonus'`                                                    |
| `answer`     | `text`        | `NOT NULL`, uppercase `A-Z` only, no spaces, max 32 letters. "SEE YOU AT CU" is stored as `SEEYOUATCU`         |
| `pattern`    | `smallint[]`  | `NOT NULL`, word lengths in order, e.g. `{3,3,2,2}`. 1-8 positive values that add up to the length of `answer` |
| `hint`       | `text`        | Nullable; when set, non-blank and max 300 characters                                                           |
| `opens_at`   | `timestamptz` | `NOT NULL`, when campers can start answering                                                                   |
| `closes_at`  | `timestamptz` | `NOT NULL`, after `opens_at`; submissions are no longer accepted from this time                                |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()`, kept current by `trg_wordle_words_updated_at`                                        |
| `updated_by` | `uuid`        | Nullable, FK -> `public.admins(id) ON DELETE SET NULL`. Admin who last edited the word through the Admin API   |

**Constraints:**

- `uq_wordle_words_kind_day`: `UNIQUE NULLS NOT DISTINCT (kind, day)` allows one word per day and exactly one bonus word. The seed upserts on this key.
- `ck_wordle_words_kind_day`, `ck_wordle_words_pattern`, `ck_wordle_words_window`: the rules above. `pattern` is summed by the helper `public.wordle_pattern_total(smallint[])`.

### `public.wordle_submissions`

One answer per camper per daily word.

| Column         | Type          | Constraints / Notes                                                                             |
| -------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| `id`           | `uuid`        | Primary key (`gen_random_uuid()`)                                                               |
| `camper_id`    | `uuid`        | `NOT NULL`, FK -> `public.campers(id) ON DELETE CASCADE`                                        |
| `house_id`     | `uuid`        | `NOT NULL`, FK -> `public.houses(id) ON DELETE RESTRICT`. The camper's house at submission time |
| `word_id`      | `uuid`        | `NOT NULL`, FK -> `public.wordle_words(id) ON DELETE RESTRICT`. Must be a daily word            |
| `guess`        | `text`        | `NOT NULL`, uppercase `A-Z` only, max 32 letters                                                |
| `is_correct`   | `boolean`     | `NOT NULL`, set by the API when it checks the guess                                             |
| `submitted_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                                                        |

**Constraints & indexes:**

- `uq_wordle_submissions_camper_word`: `UNIQUE (camper_id, word_id)`. A second submission for the same word fails with `23505`, even under concurrent requests.
- `trg_wordle_submissions_require_daily`: rejects a `word_id` that is the bonus word (`23514`).
- `idx_wordle_submissions_house_word`: `(house_id, word_id)` for house totals per word.
- `idx_wordle_submissions_word`: `(word_id)` for per-word counts.

### `public.wordle_bonus_guesses`

Every bonus guess. There is no limit on attempts.

| Column       | Type          | Constraints / Notes                                      |
| ------------ | ------------- | -------------------------------------------------------- |
| `id`         | `uuid`        | Primary key (`gen_random_uuid()`)                        |
| `camper_id`  | `uuid`        | `NOT NULL`, FK -> `public.campers(id) ON DELETE CASCADE` |
| `house_id`   | `uuid`        | `NOT NULL`, FK -> `public.houses(id) ON DELETE RESTRICT` |
| `guess`      | `text`        | `NOT NULL`, uppercase `A-Z` only, max 32 letters         |
| `is_correct` | `boolean`     | `NOT NULL`                                               |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                 |

**Indexes:** `idx_wordle_bonus_guesses_camper_created` on `(camper_id, created_at)` for a camper's guess history.

### `public.wordle_bonus_solves`

A camper's first correct bonus guess.

| Column      | Type          | Constraints / Notes                                                                                                                                                |
| ----------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`        | `uuid`        | Primary key (`gen_random_uuid()`)                                                                                                                                  |
| `camper_id` | `uuid`        | `NOT NULL`, FK -> `public.campers(id) ON DELETE CASCADE`                                                                                                           |
| `house_id`  | `uuid`        | `NOT NULL`, FK -> `public.houses(id) ON DELETE RESTRICT`                                                                                                           |
| `guess_id`  | `uuid`        | `NOT NULL`. With `camper_id`, FK -> `public.wordle_bonus_guesses(id, camper_id) ON DELETE CASCADE`, so the guess must belong to the same camper. The correct guess |
| `solved_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                                                                                                                           |

**Constraints & indexes:**

- `uq_wordle_bonus_solves_camper`: `UNIQUE (camper_id)`. Only the first solve counts; a later correct guess cannot add a second row.
- `uq_wordle_bonus_solves_guess`: `UNIQUE (guess_id)`.
- `idx_wordle_bonus_solves_house`: `(house_id)` for house totals.

---

## Views

### `public.wordle_gear_stats`

Wordle's input to the mini-game Gear recalculation (`gear_game_inputs()`, IT-204). **Days 1, 2 and 3 all award Gear** (`wordle_daily / day-N`, 10,000 × correct ÷ members each, at most 30,000 per house). The bonus word awards no Gear; `bonus_solvers` is statistics only and the Gear job does not read it.

| Column            | Type      | Notes                                                                                                     |
| ----------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| `house_id`        | `uuid`    | Every house                                                                                               |
| `day`             | `integer` | `1`, `2` or `3`, from the word                                                                            |
| `correct_campers` | `integer` | Active campers (`deactivated_at IS NULL`) **currently** in the house whose answer for that day is correct |
| `bonus_solvers`   | `integer` | Active campers currently in the house who solved the bonus word (the same on each day's row)              |

Every house has exactly one row per day, with `0` when nobody answered, so a house with no submissions is a zero, never a missing row. A Day 4 word is ignored. Campers are counted by their current house and active status, the same roster recalculation uses for `members`, so `correct_campers` cannot exceed it. The view reads the stored answers directly, so a correction (e.g. an Admin regrade) shows up on the next Gear run, which posts only the difference. No client or API role can read the view, `service_role` included; only the `SECURITY DEFINER` recalculation function reads it. Nothing triggers on the Wordle tables, so a Gear failure cannot affect storing answers.

### Admin views and `admin_update_wordle_word`

Admin only (`IT-12-BE-03`). `service_role` can `SELECT` the views and `EXECUTE` the function; `anon` and `authenticated` have no access. The views contain the answers.

- **`admin_wordle_words`**: the Day 1-3 words and the bonus word (a Day 4 row is left out), with `answered_count` and `correct_count`. For a daily word, these are its submissions and its correct submissions; for the bonus word, the campers with at least one guess and the campers who solved it.
- **`admin_wordle_house_summary`**: one row per house with `members`, `campers_answered` (members who answered at least one of Days 1-3, each counted once), `days` (jsonb, Days 1-3: `answered`, `correct`) and `bonus_solves`. Counts use active campers by their current house, the same roster as `wordle_gear_stats`.
- **`admin_update_wordle_word(p_admin, p_word, p_answer, p_pattern, p_hint, p_opens_at, p_closes_at, p_confirm_regrade)`**: a `NULL` argument keeps the stored value (`p_answer` and `p_pattern` go together). In one transaction, it locks the word, checks the resulting window, applies the edit rule (new letters on a word with answers need `p_confirm_regrade`), updates the row and `updated_by`, regrades `wordle_submissions.is_correct` (daily) or `wordle_bonus_guesses.is_correct` plus rebuilt `wordle_bonus_solves` (bonus), and writes the `wordle.words.update` row in `admin_audit_log`. Returns `jsonb` with `status` set to `not_found`, `invalid_window`, `needs_confirmation`, `unchanged` or `updated`.

---

## Seed

`pnpm seed:wordle` upserts the 4 starting words on `(kind, day)` with `ignoreDuplicates`, so running it again adds nothing and keeps changes an Admin made. `--dry-run` prints the words without touching the database. It needs `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`) and `SUPABASE_SERVICE_ROLE_KEY`.

| Slot  | Answer        | Pattern     | Open (Bangkok time)               |
| ----- | ------------- | ----------- | --------------------------------- |
| Day 1 | `ADMISSION`   | `{9}`       | 22 Dec 2026 18:00 to 23:59        |
| Day 2 | `SIXSEVEN`    | `{8}`       | 23 Dec 2026 18:00 to 23:59        |
| Day 3 | `SEEYOUATCU`  | `{3,3,2,2}` | 24 Dec 2026 18:00 to 23:59        |
| Bonus | `ITIMSKIBIDI` | `{4,7}`     | 22 Dec 2026 18:00 to 24 Dec 23:59 |

Hints are empty for now. Edit `WORDLE_WORD_SEEDS` before the first seed, or update the rows afterwards; re-running the seed does not overwrite existing rows.
