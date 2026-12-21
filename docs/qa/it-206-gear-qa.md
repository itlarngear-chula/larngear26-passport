# IT-206 Gear integration QA

This local run used `main` at `76b3364` and the heads of PRs [#91](https://github.com/itlarngear-chula/larngear26-passport/pull/91), [#93](https://github.com/itlarngear-chula/larngear26-passport/pull/93), [#76](https://github.com/itlarngear-chula/larngear26-passport/pull/76), and [#103](https://github.com/itlarngear-chula/larngear26-passport/pull/103). The disposable worktree kept both additive Wordle permission and audit entries when combining #91 with main. The tests used disposable databases in Supabase local.

The integration script was rerun after rebasing #105 onto `main` at `18ff647`. It passed on a disposable Supabase local database using that revision's migrations. Waste Sorting and Wordle credited Gear only on Days 1–3, House B reached 135,000, repeated recalculations posted no additional Gear, and a manual 2,500-Gear deduction lowered House A's balance from 57,500 to 55,000 in both Admin Gear and the Camper Leaderboard after the cache expired. Staff writes were denied. The Gear ledger and Leaderboard SQL assertions passed, along with 19/19 Wordle and 18/18 Wordle-to-Gear SQL checks. All 514 Node tests passed.

## Acceptance checks

| Area                        | Result                                                                                                                                                                                                                                                                                                            |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Activity CSV and base edits | Passed. The real Acty export accepted partial Day 1 and held incomplete Day 2. Complete Day 2 was covered by fixtures. First import recorded 40 changes, a corrected upload recorded three differences, and a replay changed zero rows. Correcting an existing house/base updates its target.                     |
| Mini-game rules             | Passed. Only Day 1–3 credited Gear, with round-to-100 behavior and up to 35,000 Waste Sorting plus 10,000 Wordle Gear per house per day. Waste Sorting used the daily best and active members without a result counted as zero. Day 4, Wordle Bonus and Badge generated no Gear.                                  |
| House totals                | Passed. House A credited 31,200 from Waste Sorting and 20,000 from Wordle. House B reached the 135,000 camp limit. An empty house stayed at zero.                                                                                                                                                                 |
| Ledger and permissions      | Passed. Deducting 2,500 changed 51,200 to 48,700 in both API responses after the Leaderboard cache expired. A repeated operation left the ledger unchanged, simultaneous deductions with a combined amount above the balance allowed only one, and a failed CSV batch rolled back. Staff mutations were rejected. |
| Recalculation and failures  | Passed locally. Concurrent cron and Super Admin calls credited once. Changing the Wordle cap took effect on the next run through ledger differences, while previous entries stayed auditable. Results survived injected Gear failures for both games, and retries reconciled without double credit.               |
| Browser                     | Passed in Chromium with desktop Admin Gear and mobile Camper Leaderboard. The Super Admin confirmed a 700-Gear deduction in the real form, and both pages changed from 16,700 to 16,000 without manual refresh.                                                                                                   |
| Regression checks           | `pnpm test` passed 416/416 and `pnpm typecheck` passed on the combined checkout. Wordle SQL passed 19/19, Wordle–Gear SQL passed 18/18, and the ledger and Leaderboard SQL assertion scripts completed.                                                                                                           |

## Open items

- **Deployed Wordle Day 3 row.** The seed dry run on current `main` returned `SEEYOUATCU` with pattern `{3,3,2,2}`, matching [IT-208](https://linear.app/it-lg26/issue/IT-208/12-implement-wordle-mini-game). The local Gear test uses the same answer as a fixture. If Day 3 is already seeded in a target environment, verify the stored row because re-running the seed preserves existing rows.

- IT-206's description still has the old 3,000 cap, rounding to 10, and credits for Badge and Wordle Bonus. This run used the rules in [IT-201](https://linear.app/it-lg26/issue/IT-201/09-implement-camp-gear-currency-system) and [IT-204](https://linear.app/it-lg26/issue/IT-204/be-03-implement-mini-game-gear-formulas-and-automatic-crediting).
- The agreed manual deduction writes source `manual` with a reason. The parent issue separately mentions `purchase` source and CSV export. Those requirements need issue or implementation alignment if still in scope.

## Review and handoff

The local QA evidence is ready for review. The smoke test passed on merged `main` with the Wordle and Leaderboard routes available. Rerun the Admin Gear UI smoke test after #76 merges.

Deployment note for the team operating the live environment. After deploy, confirm that the Wordle migration and seed are applied, the Day 3 word matches [IT-208](https://linear.app/it-lg26/issue/IT-208/12-implement-wordle-mini-game), and the scheduled Gear job has a successful run with the resulting house balance visible in the Leaderboard.

## Re-run locally

Use a fresh, disposable Supabase local database. Run the smoke test on the latest `main` with the Wordle, Gear and Leaderboard API routes available. To reproduce the pre-merge run, combine the four PRs listed above in a temporary worktree. The API smoke test exercises the real migrations and endpoint handlers with two active campers in one house, one of whom deliberately does not play either game. A correct Day 3 Wordle answer contributes 5,000 Gear. The best Waste Sorting score is 2,500 on each of Days 1–3 and contributes 17,500 Gear per day for that house after the conversion caps the input at the 2,000 reference score. The last round on Day 3 completes on Day 4. Its raw score of 5,000 is retained in the daily-best view and earns zero Gear. A single-camper house hitting both caps earns 135,000. A manual 2,500 deduction must give the same balance in both API responses after the Leaderboard cache expires.

`tests/integration/it206-gear-qa.mjs` expects a disposable database with the selected revision's migrations applied, the house seed loaded, and zero campers or Gear transactions, the existing local test environment variables `GEAR_DISPOSABLE_DB=yes`, `GEAR_TEST_DATABASE` (a `codex_gear203_` database), `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Use the same PostgREST setup as the Gear integration tests. The harness expects the existing test admin IDs `20300000-0000-4000-8000-000000000001` (Super Admin) and `20300000-0000-4000-8000-000000000002` (Staff) with their corresponding Auth users in the disposable database.

```sh
node --import ./tests/register.mjs tests/integration/it206-gear-qa.mjs
```

For the CSV, concurrency and failure cases, also run `tests/integration/gear-import.mjs` and the Gear ledger and Wordle SQL suites. In the browser, start with real API mode, log in as Super Admin on `/admin/gear` and as a camper on `/leaderboard`. Confirm a debit through the three-step Admin form and check that both pages reach the new balance without a manual reload. Allow for the Leaderboard's 3-second server cache and 5-second polling interval.

## Non-blocking observation

The Waste Sorting start trigger allows a new round at Day 3 23:59:30 Bangkok time and rejects new starts from Day 4. Day 4 scores produced no Gear in the local fixture.
