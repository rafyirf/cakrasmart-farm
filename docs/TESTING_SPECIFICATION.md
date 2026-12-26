# Testing specification
Run tests/domain.test.mjs via Node; inspect tests/validation-report.txt. SQL tests supplied as integration fixture; require actual PostgreSQL/Supabase and are NOT executed at kit creation. API contract schema validation does not prove runtime endpoint exists.

- Unit: PRD AC-03,10,11,13,20,23, boundary denominator zero, invalid/negative qty, weighted FCR, partial harvest, MWA final residual.
- Integration: owner/operator JWT claims + other tenant; tables grants, hidden cost, no direct ledger writes; duplicate feeding, different payload same key, insufficient stock rollback, closed period, reverse/close lifecycle; ensure farm FK violations reject.
- Concurrency: two simultaneous feeding requests each 200kg against 285kg; only one succeeds. Test retry, crash rollback, same idempotency key concurrency.
- Device: valid, -127, null pH/TDS, wrong sensor map, old batch, unsynced clock, CRC/saturation, disconnect 90s, alert cooldown; simulation isolated from production.
- UI E2E: onboarding farm/member; cycle tebar -> feeding -> sample -> transfer -> mortality -> harvest -> sale -> payment -> closing, owner/operator screen scope and keyboard/mobile.
- Reconcile: journals equal debit/credit; qty movement totals versus inventory; WIP/finished/COGS conservation; population event totals; P&L vs cash distinct; no orphan documents. Complete PRD AC-01–30 checklist with evidence.
- Security: no secrets in repo, revoke/grants tests, malicious cross-tenant UUID, RLS read/write tests; file policy; device auth/rate limit.
- Release: staging backup restore drill, 24–72h hardware soak, UAT documented. Any failed gate blocks production.
