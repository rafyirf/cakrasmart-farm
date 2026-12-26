# Roadmap and release gates
| Phase | Deliverables | Gate |
|---|---|---|
| 1 Foundation | Vue scaffold, Auth, migrations, RLS, master data, device bench + simulator | tenant isolation, schema integration tests |
| 2 Production | pond, cycle, stocking, transfers, sampling, mortality | population reconciliation, formula tests |
| 3 Inventory | receipt, MWA, feeding, treatment, stock adjustment | concurrency and idempotency tests |
| 4 IoT | ingestion, latest/history, calibration, alerts | one pond then four, latency/soak |
| 5 Finance | journal, purchase/payment, harvest/sales, cost pool, assets, reports | balance and costing reconciliation |
| 6 Release | budget, closing, export/PWA, UAT, deployment | AC-01 through AC-30 in PRD checked |

Migrations supplied are a foundation, not a completed feature. Implement all remaining RPCs and invariants before phase acceptance. Do not deploy to production without user approval and validated backup/restore. Track status and evidence per PRD AC ID. Future P1/P2 not to block P0.
