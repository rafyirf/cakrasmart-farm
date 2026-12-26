# Prompt untuk Antigravity

Act as senior full-stack, IoT and data engineer for Cakra Smart Farm. Read AGENTS.md and docs/PRD.md, then read every implementation spec and migration. Assess inconsistencies and report blockers; do not deploy production.

Phase 1: scaffold Vue 3 TypeScript app; verify the Supabase migrations and RLS in a disposable database. Run tests. Implement authentication, membership-aware routing, farm/pond/master data UI, and a clearly labelled telemetry simulator. Review the reference post_feeding RPC and prove atomicity, idempotency, cross-tenant denial and balance checks before extending it.

Use the actual hardware mappings only after confirmation. Follow design tokens, implement accessible responsive design, use real data from staging, and avoid placeholder features masquerading as implemented. Stop after phase 1, show migration diff and test evidence, and propose the next phase. Do not create secrets or commit .env.

## Prompt lanjutan per fase
- Phase 2: implement cycles, stocking, population ledger, sampling, transfers, mortality and tests. Confirm cohort overlap prevention.
- Phase 3: implement receipt/payment/feeding/treatment and inventory MWA. Verify no duplicate expenses and test concurrent stock usage.
- Phase 4: implement validated telemetry ingestion, device provisioning, latest/history, stale/alert logic, then test on a real single pond.
- Phase 5: implement harvest/sale/COGS, shared costs, budgets, cash flow, invoices, depreciation, cycle financial snapshots.
- Phase 6: UAT, financial reconciliation, security, PWA, performance, documentation and approved production deployment.
