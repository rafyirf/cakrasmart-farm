# Project rules

## Source and workflow
Read docs/PRD.md and domain specs before edits; if requirements conflict, stop and document the decision. Follow docs/DEVELOPMENT_ROADMAP.md. Start with migration/RLS review and tests. Use typed code, small modules and stable migrations; do not rewrite applied migrations. Report changed files, tests run, failures and unresolved assumptions after each milestone.

## Stack
Vue 3, TypeScript, Vite, Pinia, Vue Router, Tailwind/shadcn-vue, Lucide, ECharts; Supabase PostgreSQL/Auth/RLS/Realtime/Edge Functions, Vercel. Firmware Arduino ESP32. Verify dependency versions and current docs during implementation.

## Non-negotiable
- Every tenant-scoped query and relationship must enforce farm_id server-side. No client-only auth or role enforcement.
- No service_role key, Wi-Fi password or device token in repo/client/logs. Never turn RLS off to fix an error.
- Operator no financial cost access; return sanitized payloads; implement explicit auth for RPC/Edge Functions.
- Posted operations immutable. Corrections are reversal plus replacement with audit. No direct client writes to ledger, balances, snapshots or telemetry.
- Event + movement + journal in one DB transaction with deterministic locks, idempotency, balance constraints and rollback. Decimal/numeric ledger; never revalue historical cost using current master price.
- Simulated telemetry clearly labelled; no fake data in production. Reject invalid hardware readings separately from water-quality status. Never auto-dose or automate high-voltage equipment in MVP.
- User decisions on calibration, permissions, cost policy and closing are required before deployment.
- UI minimalist professional, no gradient, filler badges, glow or decorative copy; charts and actual vs projected clear.
- No scope creep or production deployment without owner approval. Do not claim tests passed unless executed.
