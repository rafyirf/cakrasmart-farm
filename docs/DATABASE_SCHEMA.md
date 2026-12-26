# Database implementation notes
The three migrations define the 56-table baseline, RLS and reference feed posting. SQL is a starter implementation, not fully verified production migration. Review against the actual Supabase/PostgreSQL environment; current package did not have a database daemon. PRD §8 is authoritative for complete requirements. Run SQL integration tests before deploying. No app-ready auth provisioning, master write endpoints, telemetry ingestion or remaining lifecycle RPCs are included.

## ERD (Mermaid)
```mermaid
erDiagram
  FARMS ||--o{ FARM_MEMBERS : contains
  FARMS ||--o{ PONDS : contains
  FARMS ||--o{ CULTIVATION_CYCLES : contains
  CULTIVATION_CYCLES ||--o{ CYCLE_PONDS : uses
  PONDS ||--o{ CYCLE_PONDS : hosts
  CYCLE_PONDS ||--o{ FISH_EVENTS : records
  CYCLE_PONDS ||--o{ FISH_SAMPLING : samples
  CYCLE_PONDS ||--o{ FEEDING_LOGS : consumes
  MASTER_ITEMS ||--o{ INVENTORY_BALANCES : stores
  MASTER_ITEMS ||--o{ INVENTORY_MOVEMENTS : moves
  INVENTORY_LOCATIONS ||--o{ INVENTORY_BALANCES : locates
  FEEDING_LOGS }o--|| JOURNAL_ENTRIES : posts
  JOURNAL_ENTRIES ||--o{ JOURNAL_LINES : balances
  CHART_OF_ACCOUNTS ||--o{ JOURNAL_LINES : categorizes
  CYCLE_PONDS ||--o{ HARVEST_LOGS : produces
  HARVEST_LOGS ||--o{ HARVEST_LOTS : yields
  HARVEST_LOTS ||--o{ SALES_ITEMS : sells
  SALES_ORDERS ||--o{ SALES_ITEMS : includes
  CULTIVATION_CYCLES ||--o{ CYCLE_BUDGETS : budgets
  CULTIVATION_CYCLES ||--o{ CYCLE_FINANCIAL_SNAPSHOTS : reports
  DEVICES ||--o{ SENSORS : owns
  SENSORS ||--o{ SENSOR_ASSIGNMENTS : maps
  PONDS ||--o{ SENSOR_ASSIGNMENTS : measures
  PONDS ||--o{ SENSOR_READINGS : history
  PONDS ||--o| POND_LATEST : latest
```

## Constraints and access
Every tenant table has UUID PK and unique farm_id/id, tenant-composite FKs; farm membership role owner/operator. Exclusion rules for overlapping periods, cohorts and sensor assignments. RLS enabled immediately, default no direct authenticated mutation. Operators can read only safe tables; costs, journals, asset values and inventory valuations owner only; devices token hash is never granted to clients. list_feed_catalog sanitized RPC. Owner master write and membership bootstrap require controlled server functions (not implemented).
Posting feed reference accepts positive paid-cost movement, uses SKU base kg, active cycle and open timezone-local period, prohibits backdated movements relative to existing item/location. Atomic stock/movement/WIP journal, idempotency lock, audit. Same key retry returns IDs and duplicate marker; quantity remaining only first successful call (refresh current inventory via authorized query). Zero-cost or backdated issue returns explicit error until approved nonfinancial/re-cost policy implemented. Posted journal headers and lines immutable; reversal must be a new posted entry referencing old. Derive reversed display from reversal linkage; don't edit original status. Movement and feed reversal implementation backlog.

## Additional invariants to implement/test
- Posting lifecycle and source validation for every event except reference feeding. No negative population through atomic source locks; no invoice overpayment, harvest lot oversell, pool sum mismatch, WIP residual, late cost misallocation or depreciation beyond cap.
- Contextual joins requiring correct cycle/scope in budget, event assignment, times, etc. Composite FK guarantees same farm but not all business relationships. Use authorized RPC and tests; enforce on database where appropriate.
- Add safe owner master CRUD, profile onboarding, device provisioning via server; never grant broad insert/update. Define updated_at and audit triggers for mutable records when implementing edits.
- RLS tests with actual roles, storage object policies, Realtime publication on sanitized pond_latest. No telemetry ingestion directly to tables. Safe operator movement/status view must omit financial values.
- Review indexes after EXPLAIN, migration rollback and query tests. Set account categories and closing policy with owner.
