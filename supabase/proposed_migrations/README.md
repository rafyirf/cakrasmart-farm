# Proposed Incremental Migrations (NOT APPLIED)

File di folder ini **belum** dieksekusi ke database Supabase live maupun lokal.
Sebelum memindahkan ke `supabase/migrations/` dan menerapkannya:

1. Inspeksi database live (`jgskbifxwsgofhemgrdw.supabase.co`) untuk memastikan tidak ada bentrokan nama fungsi, signature, atau kebijakan RLS.
2. Uji pada database PostgreSQL/Supabase **disposable** dengan akun `owner`, `operator`, dan `outsider`.
3. Setelah terverifikasi, pindahkan ke `supabase/migrations/` dengan timestamp baru dan dokumentasikan di laporan fase.

## Isi Draft Saat Ini
- `202612260001_phase1_rpcs_draft.sql`:
  - `list_devices_safe(p_farm)` — baca daftar perangkat untuk `owner` tanpa mengekspos `token_hash`.
  - `upsert_pond(...)` — tambah/ubah kolam untuk `owner` dengan `audit_logs` (`before_data`/`after_data`).
  - `list_item_catalog_safe(p_farm, p_kind)` — katalog item non-harga aman untuk `operator` dan `owner`.
- `202612260002_master_crud_rpcs.sql`:
  - 9 owner-only RPC (`upsert_master_fish_type`, `upsert_master_unit`, `upsert_inventory_location`, `upsert_master_item`, `upsert_master_supplier`, `upsert_master_customer`, `upsert_chart_of_account`, `upsert_master_category`, `upsert_master_cultivation_standard`) dengan `private.is_member(p_farm, true)`, `revoke/grant` minimal, dan `audit_logs`.
- `202612260003_inventory_rpcs.sql`:
  - `list_inventory_qty_safe(p_farm)` — saldo stok aman operator/owner (tanpa nilai biaya).
  - `bootstrap_accounting_defaults(p_farm, p_year)` — siapkan COA standar & periode akuntansi terbuka.
  - `post_opening_stock(...)` — posting stok awal atomik (`Debit 1200 / Kredit 3100`, MWA, idempoten).
  - `post_purchase_receipt(...)` — penerimaan pembelian atomik (`Debit 1200 / Kredit 1100 atau 2100`, MWA, idempoten, bukan beban siklus).
- `202612260004_cycles_rpcs.sql`:
  - `list_cycle_pond_metrics(p_farm)` — ringkasan populasi, ABW terbaru, dan pakan per kolam siklus (aman operator & owner).
  - `create_cycle_with_pond(...)` — buat siklus aktif + tautkan kolam (anti-overlap).
  - `post_stocking(...)` — tebar bibit atomik (`fish_events` + jurnal WIP opsional).
  - `post_sampling(...)` — catat sampling bobot (ABW).
  - `post_mortality(...)` — catat mortalitas (populasi tidak boleh negatif).
  - `post_fish_transfer(...)` — sortir/pindah antar kolam atomik tanpa duplikasi populasi.
