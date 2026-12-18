# Mini-game Gear recalculation (IT-204)

The Admin dashboard can call `POST /api/admin/gear/recalculate` with its app session and same-origin headers. The route requires `gear.write` (Super Admin). It returns `{ changed, houses, sources: { wordle, wasteSorting } }`. A source flag indicates availability. The changed count is the number of ledger entries posted by the request.

A scheduler can call `POST /api/cron/gear` with `Authorization: Bearer <GEAR_CRON_SECRET>`. Configure the secret and deployment schedule separately. Stop scheduled recalculations after the final camp reconciliation. A later run uses the current active house roster, so membership changes can affect earlier days.

## Source handoffs

| Source                 | Input                                                                                                                                                                                                                                                                               | Gear keys                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Waste Sorting (IT-200) | The `public.waste_sorting_gear_stats` view reads saved results and takes the best score per camper and camp day. It uses the server deadline (`started_at + 30 seconds`) in Asia/Bangkok. The config starts the camp on 22 December 2026, so game Gear is earned on 22–23 December. | `waste_sorting / day-1`, `waste_sorting / day-2` |
| Wordle (IT-212)        | `public.wordle_gear_stats` exposes `house_id uuid`, `day integer`, and `correct_campers integer` per house and camp day. The day follows the word.                                                                                                                                  | `wordle_daily / day-1`, `wordle_daily / day-2`   |

The job skips a source while its view is absent. A delayed submission counts on the day the timer ended. Waste Sorting Gear uses results saved at or after the deadline and scores divisible by 50, consistent with the current scoring increments. Raw results remain stored. Server-side verification against the items spawned during a round remains part of IT-200. For an available source, an omitted house/day means zero results. The denominator includes every active member of the house. Raw game results remain available to their owners.

## Daily awards and reconciliation

- Waste Sorting awards up to 35,000 per day. Average each member's best score, capped at 2,000, over all house members, and scale by the daily cap.
- Wordle awards up to 10,000 per day, proportional to the fraction of house members who answered correctly.
- Days 1 and 2 can award Gear, with rounding to the nearest 100 and a combined house maximum of 90,000. The daily and camp caps in configuration may be lowered within these limits, and `gear_days` may enable either or both of these days. Badge and bonus Wordle records remain available for their original features.
- The job posts signed differences under the house account lock. Operation IDs include the house, source, day, target and ledger revision. If a house cannot cover a debit, the job returns `409 GEAR_RECALCULATION_BALANCE` and rolls back all changes for that house. Earlier houses may already have completed.
- Historical game credits with a retired source or key stay in the ledger. If a house has an outstanding retired credit, a new game credit returns `409 GEAR_LEGACY_CREDITS`. Confirm how to reconcile that house before its first run under the new rules. An authorized correction can offset a retired award up to its outstanding amount. The migration preserves existing balances and entries.
