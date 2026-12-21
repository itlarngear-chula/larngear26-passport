# House Gear API (IT-203)

The server checks the app session and requires a same-origin signal for writes. It gets the Admin ID from the session. Responses use `Cache-Control: no-store`.

| Role          | Access in Admin Gear                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `staff`       | `gear.read` for house balances, history, game summary, and base totals.                                                             |
| `super_admin` | `gear.read`, `gear.write`, and `gear.recalculate`. Can import, edit base totals, adjust house balances, and run game recalculation. |

| Method and path                                 | Input                                                                                  | Success                                                                                                                                                            |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET /api/admin/gear/houses                      | —                                                                                      | {items: [{houseId, houseName, balance, updatedAt}]}                                                                                                                |
| GET /api/admin/gear/transactions                | Optional houseId, source, scope, limit (1–100, default 25), cursor                     | {items, nextCursor}. Keep filters fixed when paging. Newest first by createdAt and id.                                                                             |
| POST /api/admin/gear/adjustments                | JSON {houseId, operationId, amount, reason}; signed nonzero amount and nonblank reason | 201 {transaction}                                                                                                                                                  |
| GET /api/admin/gear/houses/:houseId/bases/:base | Valid house ID and base key                                                            | {targetGear}                                                                                                                                                       |
| PUT /api/admin/gear/houses/:houseId/bases/:base | JSON {targetGear, operationId, previousTarget?}                                        | {previousTarget, targetGear, delta, balance, transactionId}                                                                                                        |
| POST /api/admin/gear/import/preview             | multipart field file containing a UTF-8 CSV, or text/csv; maximum request size 512 KiB | {batchId, rows, pending, errors}. Each row includes its CSV row, resolved houseId, base, previousTarget, targetGear, delta and row operationId. No Gear is posted. |
| POST /api/admin/gear/import/:batchId/commit     | JSON {operationId}; use the session that owns the batch                                | {batchId, changed, unchanged}. Errors block commit; pending items keep their existing targets.                                                                     |

Transactions expose id, houseId, operationId, amount, balanceAfter, source, sourceRef, adminId, reason and createdAt. IDs are UUIDs. Base keys contain lowercase letters, digits, underscores or hyphens (1–80 characters, first character alphanumeric). Amounts are safe integers; house balances and targets are nonnegative.

## Acty workflow by day

Acty records base results in the shared Google Sheet. IT handles uploads and Gear adjustments using its existing Super Admin account. Download **Sheet1 as CSV**, open **Admin Gear → นำเข้า CSV**, review the house/base changes and confirm.

| Camp day | What to do in Admin Gear                                                                                                                                                                                                                                                                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Day 1    | Upload Sheet1 as group scores come in. For each house and base, the importer adds A and B, treating one blank cell as zero. If both are blank, the item stays pending and its previous Gear stays in place. An explicit zero counts as a score. For a manual correction to a Day 1 base, use **กรอกคะแนนฐาน**. The 10,000 win and 7,500 loss presets can be edited before saving. |
| Day 2    | Wait for all 16 group scores and verify the ranking in Sheet1. Upload Sheet1 again and confirm the awards preview. The importer uses the exported house awards in column G for `day2-ranking`. A file with incomplete Day 2 scores can still update eligible Day 1 items.                                                                                                         |
| Day 3    | No new base-score CSV is scheduled in the current flow. Re-export and upload Sheet1 only if Acty is correcting Day 1 or Day 2. Game Gear comes from saved game results via IT-204. Waste Sorting reconciles after saving a result. Wordle needs the IT-212 data connection.                                                                                                       |
| Day 4    | Acty handles trading outside this app and tells IT the adjustment to record. The IT Super Admin selects the house, enters the signed change and a reason in **ปรับยอด Gear**, then confirms. Use the change in balance as the adjustment amount. The activity CSV imports base awards and does not set a house's remaining balance.                                               |

Game Gear counts Day 1–3 under IT-201 and IT-204. The Acty export can be limited to Day 1–2. IT uses the same manual adjustment form throughout the event. Include the context in the reason, such as a Day 4 purchase.

Sheet1 accepts exported whole-number amounts such as `"10,000"`, uses the activity columns described above, and leaves out the cumulative IT columns. It recognizes the supplied template's two house-name spelling variants. Unknown or ambiguous houses appear in errors. The normalized `base,house,gear` CSV supports up to 1,000 house/base targets. Use the full Sheet1 export for the camp's Day 2 awards so the importer can check that all 16 scores are present.

When a score is corrected in the Sheet, download it again and preview a new batch. The server compares each target to earlier base_activity ledger entries for that house and base. From zero, the first Acty fixture posts 40 changes totaling 1,185,000. The corrected fixture posts three changes (+2,500, −10,000 and +10,000); the resulting balance across houses is 1,187,500. A third import of the corrected fixture has 40 unchanged rows and creates no transactions. A change to any included target after preview requires a fresh preview. Confirmations are atomic. The changed count measures house/base targets. At extreme balances a credit may span two ledger entries when neither a full credit nor a full debit fits. Their signed sum equals the previewed change and both commit together.

## Admin Gear dashboard (IT-205)

The dashboard at `/admin/gear` shows house balances, transaction history and a separate game summary. Its transaction history requests `scope=admin` to show Acty and manual entries. The history API without this scope retains all ledger sources.

`GET /api/admin/gear/game-summary` requires `gear.read`. It shows raw best-score totals from Waste Sorting, daily correct-player counts from Wordle, the Gear calculated by each formula and the Gear already posted for Day 1–3. A missing source returns a null calculation. An available source with no results returns zero. The latest timestamp refers to the most recent eligible Gear transaction. The dashboard refreshes the summary and balances every five seconds while it is visible. The Wordle totals become available when IT-212 supplies `public.wordle_gear_stats`.

Waste Sorting returns the saved score before it reconciles the house's Gear through Next.js `after()`. The background update is best-effort. Replaying the saved result, the scheduled job, or Super Admin's recalculation action can catch up after a failure. Reconciliation writes only the difference.

A base correction can send the `previousTarget` returned by the base GET endpoint so stale edits are rejected.

## Acty CSV export

Download the report from the house balances card. It contains one row per house with net base activity Gear, Waste Sorting and Wordle Gear by day, manual adjustments and a total. All-day exports also show retired or uncategorized source totals so the total can be compared with the house balance.

`GET /api/admin/gear/export?period=day1-2` requires `gear.read`. Set `period=all` for the full ledger. The Day 1–2 filter looks at the activity day in the base and game references, so later corrections to those days are included. Manual adjustments use their posting date in Asia/Bangkok. The filtered total is the sum of included ledger entries. Undated base references appear only in the all-day export. The export includes posted Gear and uses UTF-8 with a BOM for Thai house names.

## Trusted game code

Call `setGearTarget({houseId, source, sourceRef, targetGear, operationId})` from server code with source wordle_daily or waste_sorting and sourceRef day-1, day-2 or day-3. Supply the full target and a new operationId per logical correction. Matching targets consume the operation ID and return a null transactionId. A replay returns 409 and cannot restore an old target. IT-204 owns the scoring formulas.

## Errors

The response is {error: {code, details?}}. Validation uses 400 VALIDATION_ERROR or INVALID_QUERY, oversized uploads use 413 PAYLOAD_TOO_LARGE. Session errors are 401 UNAUTHORIZED or SESSION_EXPIRED. Permissions and origin errors are 403 FORBIDDEN. A missing house or unavailable batch is 404 HOUSE_NOT_FOUND or BATCH_NOT_FOUND. Conflicts are 409 DUPLICATE_OPERATION, STALE_PREVIEW, BATCH_ALREADY_COMMITTED or INSUFFICIENT_GEAR. An unexpected failure returns 500 INTERNAL_ERROR.
