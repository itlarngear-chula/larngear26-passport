# PR #4 review resolution

- Rebased onto main `1e28ba5`, including Next 16.5.1. Preserved frontend `errors.ts` and mock env configuration; server uses `ApiErrorCode`, `CamperUser` and `SessionResponse` from the shared contract.
- Camper limits: 30/IP prefix/15 minutes, 5/(LG ID + prefix)/15 minutes, 20/LG ID/24 hours with a warning on daily rejection. IPv4-mapped IPv6 shares the IPv4 bucket; IPv6 uses /64. Daily account lockout remains a documented tradeoff; birth dates are still weak credentials.
- Added bounded cleanup in the limiter RPC, including the UPDATE privilege needed by row locking. Expired sessions are retained seven days for the session-expiry cookie grace period in #5.
- Added a separate credential CSV importer using the same date parser, all-row validation before one atomic upsert, dry-run, duplicate/unknown-ID rejection and local-only synthetic credentials.
- Added dependency-free Node 24 regression tests for dates, normalization, import, body size, error parity, rate-limit calls and session token hashing. SQL regression tests verify reset, daily windows, cleanup, grace retention and anonymous RPC denial on real local PostgreSQL.
- Renamed indexes in a follow-up migration to match the identity schema. The original migration is retained for databases that have already applied it.
- Updated contract/deployment docs; fixed Supabase config formatting. `.gitattributes` enforces LF across Windows and CI. Prettier excludes generated local modernization tooling.

Validation: 19 Node tests, typecheck, lint (zero errors; existing local-tool warnings), full format check, diff check and clean-cache production build pass. Migrations and SQL assertions pass in isolated database `codex_review_auth_20261212` on local Supabase PostgreSQL; this does not change the hosted database.

The dependent PRs #5 and #7 must be restacked before pushing. No PR is merged as part of this update.
