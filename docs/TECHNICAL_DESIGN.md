# Technical Design — V1.0
## Architecture
Vue PWA -> Supabase Auth + REST read queries (RLS) / Edge Functions -> PostgreSQL RPC business transactions. ESP32 -> HTTPS device-auth Edge Function -> validated ingestion RPC -> latest/history/alerts -> Supabase Realtime or polling fallback. Private Storage for attachments; use path scoped by farm and object policy verified before enabling.
Separation: UI feature modules, typed API client, pure domain previews, server RPC authoritative calculations. Finance dashboard from posted ledger; inventory from immutable movements and reconciled balance cache; population from signed fish_events; no mutable aggregate used as source of truth.

## State flow
Read query with farm context and as-of date, route guard for UX, RLS independently enforced. Mutation: draft -> validate -> authorize -> idempotency -> lock rows -> write source and ledger -> commit -> refresh. Repeated identical request returns prior result. Conflicting payload same key -> conflict. Reversal is separate negative/opposite event, never editing posted data. Use transactions for multi-table mutations. No approval automation for closed periods.

## Folder layout
apps/web/src/{features,components,layouts,views,services,stores,types,router,composables}; packages/domain for shared contracts/formulas; supabase/migrations, functions, tests; firmware/esp32. PRD and decisions in docs. Start Vue scaffold after approval; kit intentionally not an existing runnable frontend.

## API boundaries
- JWT human endpoints check membership and role; device credential separate. Supabase Edge Functions use service role only on backend with explicit auth. Never accept farm_id or cycle assignment solely from request.
- RLS owner can read tenant-wide; operator reads sanitized safe tables only. Finance cost columns must not appear in operator responses or Realtime publication.
- Atomic RPCs: post_stocking, post_receipt, post_feeding (reference supplied), post_treatment, post_transfer, post_mortality, post_harvest, post_sale, post_payment, post_expense, post_allocation, post_depreciation, reverse_event, close_cycle; implement others per spec.
- Period checks at mutation time with row locks. Store occurred_at UTC and local operating dates. Report as-of cutoff and quality (actual/estimate). Pagination/time-range bounds for telemetry.

## Deployment and observability
Separate dev/staging/prod. Version migrations, generated DB types, secret config via platform, TLS verification, error IDs. Review logs redaction, backup and restore. Latest target 10 s push, history 5 min, server measured/received distinction. Device online derived from heartbeat; stale derived from latest age, not a static boolean. Read-only fallback when offline. Load gate for 4 and later 8 ponds. RPO/RTO to confirm based on plan.
