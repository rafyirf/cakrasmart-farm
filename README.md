# Cakra Smart Farm Development Kit

**Version 1.0 | based on PRD 2.0 | 25 Desember 2026**

Starter kit untuk development di Antigravity IDE. Bukan aplikasi production yang sudah dibangun. Isi: PRD asli, implementasi teknis, SQL foundation + RLS + reference posting pakan, contracts, domain formulas yang dapat diuji, demo seed, checklist, dan prompt mulai.

## Mulai
1. Extract ZIP ke folder project baru; buka folder di Antigravity.
2. Baca AGENTS.md, docs/PRD.md, docs/TECHNICAL_DESIGN.md, docs/DATABASE_SCHEMA.md dan docs/BUSINESS_LOGIC.md.
3. Buat Git repository. Copy .env.example ke environment lokal yang diabaikan git, isi hanya credential sendiri.
4. Siapkan Supabase project **development/staging**, jalankan migrations berurutan setelah review. Jangan jalankan seed demo di production. SQL draft belum dieksekusi terhadap PostgreSQL di lingkungan pembuatan kit.
5. Jalankan unit tests referensi dengan `node --test tests/domain.test.mjs`; opsional: install tests/requirements.txt dan jalankan python tests/validate_contracts.py untuk validasi JSON dan static checks, lalu jalankan SQL tests di database disposable setelah migrations dan seed.
6. Prompt pertama terdapat di START_HERE.md. Implementasi per fase, bukan seluruh aplikasi sekaligus.

## Apa yang sudah diberikan
- Dokumen dan schema baseline multi-tenant, 3 migration SQL (56 tables, RLS, posting reference).
- Satu RPC transaksi pakan yang bersifat atomic dan idempotent, sebagai pola untuk RPC lain. CRUD dan posting lifecycle lengkap **belum** diimplementasikan.
- Formula JS reference dengan tests. Angka finansial produksi tetap PostgreSQL numeric; jangan menjadikan perhitungan JS float sebagai ledger.
- JSON Schema telemetry + OpenAPI contract, contoh payload, dan spesifikasi firmware. Belum ada sketch siap flash karena model analog, pin actual, supply, dan kalibrasi belum diketahui.
- Seed demo master dan sample stock/account fixture; tidak ada kredensial atau akun user.

## Keputusan dan batasan
- PRD jadi source of truth; dokumen implementasi memperjelas hal yang ambigu. Master item satu tabel dengan kind, WIP costing, MWA, double-entry.
- RLS deny-by-default; operator hanya diberi akses baca non-keuangan. Mutasi financial/operasional harus melalui RPC/Edge Function terotorisasi. RPC untuk event selain feeding merupakan backlog.
- Skema memisahkan production_closed dan financial_final melalui status snapshot, vendor invoice/payment, dan locking periode; enforce seluruh lifecycle sebelum production.
- Tidak ada akses ke Supabase live, perangkat, atau repository user. Uji DB, firmware, electrical, dan UAT adalah release gate.

Lihat tests/validation-report.txt untuk hasil 8 unit tests dan static validation. OpenAPI memiliki 30 path; HTTP adapter belum dibangun. SQL integration test harus dijalankan pada disposable Supabase dengan user test.
