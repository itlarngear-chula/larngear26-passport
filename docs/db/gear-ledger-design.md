# House Gear ledger

[IT-202](https://linear.app/it-lg26/issue/IT-202) stores Gear directly on each house account. The migration initializes existing houses at zero and creates a zero balance when a new house is inserted. Amounts are whole Gear units, and balances have a minimum of zero.

- `gear_accounts` stores the current balance keyed by `houses.id`.
- `gear_transactions` records signed changes, the resulting balance, source and source reference, operation UUID, Admin actor when applicable, reason and timestamp. History entries are append-only for the application. Admin references use `ON DELETE RESTRICT` to preserve attribution. Every source reference and every supplied reason must contain a non-whitespace character. Reasons are optional except for manual entries, which require both an Admin actor and a reason. Base activity entries require an Admin actor.
- `gear_config` stores the formula constants for IT-204. Defaults cover the Wordle daily and bonus caps, Waste Sorting and Badge caps, the 3,000 house cap, the 200 reference score, 18 booths and rounding to 10. Operators can update configuration through database administration.

## Posting a transaction

The trusted server calls `apply_gear_transaction` with a house ID, operation UUID, signed amount, source and source reference. It derives the Admin actor from the app session for manual or base activity changes. The database locks the house account, writes the ledger entry and updates the balance atomically.

Reusing a committed operation ID fails with `23505`, including an identical retry. The rejected request leaves both the balance and ledger unchanged. Unknown houses return `P0002`. An adjustment below zero fails with `23514`, while a debit down to exactly zero succeeds. The current balance reconciles to the sum of the ledger entries.

RLS and grants prevent browser roles from reading or writing Gear directly. The service role has read access and can execute the transaction function. Admin route authorization and controlled Camper visibility belong to the API layer. IT-203 also handles base activity corrections and target-based credits by computing and posting the difference. IT-204 owns formulas and source caps.

## Local verification

Run `supabase/tests/gear-ledger.sql` against a local database with the migrations applied. It covers account creation, amounts, permissions, retries, conflicts and rollback. For concurrency, use independent database connections to submit distinct operation IDs to one house, then repeat with a shared ID and competing debits. Check both the final balance and ledger count after the connections finish.

## Leaderboard view

`gear_leaderboard` ([IT-237](https://linear.app/it-lg26/issue/IT-237), the leaderboard read of IT-233) returns one row per house: `house_id`, `house_name`, `theme_key`, `gear` (the account balance) and `rank`. `rank()` orders by balance descending, so ties share a rank and the next rank is skipped. The view runs as the invoker. Only the service role can select from it, and `GET /api/leaderboard` reads it through that role. `supabase/tests/gear-leaderboard.sql` covers ranks, ties, columns, null theme keys, grants and a balance change.
