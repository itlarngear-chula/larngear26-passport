# Gear ledger design draft

[IT-202](https://linear.app/it-lg26/issue/IT-202) provides the database foundation for Gear. The [Acty requirement](https://docs.google.com/document/d/1nGGA2hHrgvwFC7FOEUYRT2CcSOHsPZCPJ1oCel6B0-E/edit?tab=t.0#heading=h.u8lafvg8l2yd) asks for auditable balances, a shared update path and safe synchronization from games and activities. It leaves database and API design to the implementation team. [IT-201](https://linear.app/it-lg26/issue/IT-201) still lists account ownership and negative balances as open decisions.

## Proposed data model

| Entity            | Proposed fields and invariants                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Gear account      | ID, owner, current balance, timestamps. One account per eligible Camper or house. New accounts start at zero.                                                                                                      |
| Gear ledger entry | ID, account ID, operation ID, signed delta, operation kind, balance after, source reference, trusted actor reference, reason when applicable, and database timestamp. Entries are append-only for the application. |
| Source reference  | Stable activity/result ID or manual adjustment reference. Score conversion can record its applied rule version and resulting delta without rewriting the original score.                                           |

Use foreign keys to the existing Camper and house tables on main. If both owner types are approved, use two nullable foreign keys with an exactly-one check and a unique constraint per owner type. If only one is approved, use one required foreign key. Do not derive ownership from current house membership after posting. Keep history when a Camper changes house. Account transfers and a single event crediting both account types need explicit rules before adding a multi-account operation.

Start with integer amounts if Acty confirms whole Gear. Use a signed delta for credit, debit and manual adjustment. Correct mistakes by appending a compensating entry with its own operation ID and a link to the original. Index account history by account ID, timestamp and entry ID. Index operation ID uniquely. For review and reconciliation, the current balance must equal the sum of committed deltas from the zero starting balance.

## Proposed write path

1. The server authenticates and authorizes the actor. It determines the account and source from trusted context.
2. One database operation locks the target account row, checks for a previously committed operation ID and validates the requested delta and resulting balance.
3. Reserve the operation ID with a unique constraint and append the ledger row. Update the balance in the same transaction. If a concurrent request won that operation ID, read the committed result and compare its normalized business payload, or reject a mismatch. Compare account, operation kind, delta, source and actor where applicable.
4. An identical retry returns the original transaction and its recorded balance after, even if the current balance changed since. Reusing the ID for different input returns a conflict. Failures roll back both writes.

Game callers should use a stable operation ID across retries for the same reward. A caller-generated new ID on every retry cannot prevent duplicate rewards. Reward eligibility, source-event uniqueness rules, conversion and retry scheduling belong to IT-203/204 and the individual game integration. Use the database timestamp for audit, and avoid recording secrets or raw request bodies in metadata.

## Access model to verify

Propose RLS with no direct Gear writes for anonymous or authenticated client roles. Server access uses the existing app session and an authorized write path. Design table grants so the API writer cannot update balances or ledger rows outside the transaction function. If the chosen server role bypasses RLS, test database grants and server authorization separately. Decide read visibility and authorized Acty/Admin roles before opening any client read policy. Keep actor audit references valid when a staff account is deactivated or removed.

## Planned database tests

| Case                                | Expected result                                                                                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh install and upgrade           | Migrations apply on main and preserve existing Camper and house records.                                                                                                              |
| Account ownership                   | Reject duplicate owners, nonexistent owners and disallowed owner combinations.                                                                                                        |
| Credit, debit and manual adjustment | Correct balance and one entry per successful operation, with source, actor, reason and timestamp recorded as required.                                                                |
| Reconciliation                      | Balance equals the sum of ledger deltas. A correction creates a second entry and preserves the original.                                                                              |
| Retry and conflicting payload       | Same operation ID and payload returns the original result after intervening writes. Different account, amount or source with the same ID is rejected without changing either account. |
| Concurrent updates                  | Two separate connections using distinct IDs on the same account both apply. Verify the exact sum and both ledger rows.                                                                |
| Concurrent duplicate                | Two overlapping transactions with the same operation ID produce one entry and one balance change. Include competing requests targeting different accounts.                            |
| Validation and rollback             | Reject zero or out-of-range deltas and arithmetic overflow. Exercise the approved insufficient-balance rule and inject a failure between writes to verify neither change persists.    |
| Permissions                         | Anonymous, Camper and unauthorized staff cannot write directly or execute the write operation. Verify authorized operation access and ledger immutability with real database roles.   |
| History                             | Stable ordering and paging with equal timestamps. Verify account isolation and the approved read scope.                                                                               |

Run migration and assertion tests on isolated local PostgreSQL in Docker. Use two connections with a barrier or observed lock wait to prove concurrency. HTTP, game conversion and UI refresh tests belong to downstream issues.

## Decisions before migration

- Is Gear owned by Campers, houses, or both? If both, can one event reward both?
- Are Gear amounts whole units, and can a balance go below zero?
- Which Acty/Admin roles can adjust or read balances? Can Campers see their own balance?
- Which audit reason fields and retention rules apply to manual adjustments?

This draft defines IT-202 storage and verification. IT-203 owns the HTTP protocol, IT-204 owns conversion policy, IT-205 owns the Acty interface, and IT-206 tracks end-to-end QA.
