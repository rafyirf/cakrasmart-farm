---
title: "Cakra Smart Farm"
subtitle: "Product Requirements Document | V2.0"
author: "Cakra Tirta Abadi Farm"
date: "25 Desember 2026"
lang: id-ID
---

# 1. Ringkasan produk

**Positioning:** Integrated Aquaculture ERP & IoT Monitoring System.

Cakra Smart Farm merupakan platform operasional budidaya ikan lele yang menyatukan pemantauan kualitas air per kolam, pengelolaan siklus produksi, persediaan, pakan, pertumbuhan, panen, akuntansi, dan pengukuran profitabilitas. Sistem dibangun sebagai aplikasi web responsif dan PWA untuk penggunaan internal Cakra Tirta Abadi Farm, dengan fondasi multi-farm untuk ekspansi di masa depan.

| Dokumen | Keterangan |
|---|---|
| Versi | 2.0 — konsolidasi PRD |
| Pemilik produk | Cakra Tirta Abadi Farm |
| Status | Spesifikasi development; belum production-ready |
| Bahasa / zona waktu | Indonesia / Asia/Jakarta |
| Mata uang | IDR |
| Platform | Desktop web, mobile web, PWA |
| Stack baseline | Vue 3, TypeScript, Supabase, Vercel |
| Hardware baseline | ESP32, DS18B20, modul pH, modul TDS, ADS1115 untuk ekspansi |

## 1.1 Masalah yang diselesaikan

- Setiap kolam memiliki kualitas air berbeda, tetapi pemantauan manual tidak mampu memberikan histori berkelanjutan.
- Pakan, kematian, sortir, bobot, stok, dan panen belum terintegrasi; populasi dan biomassa sering hanya estimasi.
- Pembelian bahan dan pemakaian bahan perlu dibedakan agar biaya produksi tidak tercatat dua kali.
- Owner membutuhkan RAB, HPP, FCR, SR, laporan laba rugi, dan cash flow setiap siklus serta perbandingan antarperiode.
- Master data harus menjadi sumber rujukan konsisten untuk seluruh modul.

## 1.2 Tujuan dan indikator keberhasilan

| Sasaran | Target penerimaan awal |
|---|---|
| Monitoring | Tiap kolam memiliki data independen, timestamp dan status kualitas data |
| Data freshness | Target data terbaru <= 15 detik dalam jaringan normal |
| Operasional | Pakan, sampling, mortalitas, sortir, panen tercatat dan dapat ditelusuri |
| Persediaan | Transaksi stok konsisten, tanpa stok negatif atau biaya ganda |
| Keuangan | Jurnal seimbang; laporan siklus dapat direkonsiliasi dengan ledger |
| Keandalan | Error sensor, offline dan data basi tidak disamarkan sebagai normal |
| Usability | Operator dapat mencatat pakan dari ponsel tanpa input keuangan ulang |

Target tersebut adalah sasaran pengujian, bukan performa yang sudah dicapai.

## 1.3 Ruang lingkup dan prioritas

**P0 (MVP wajib):** autentikasi, master data, multi-kolam, siklus, validasi IoT, dashboard live, histori, pakan, stok dan moving weighted average, sampling, sortir, mortalitas, panen, penjualan, pembelian, jurnal double-entry otomatis, akun kas, pengeluaran, anggaran, alokasi biaya, laporan keuangan per siklus/kolam, penutupan siklus, audit dan ekspor CSV.

**P1 (setelah P0 stabil):** Telegram, PDF/XLSX laporan aplikasi, reminder, penyusutan terjadwal, perbandingan lanjut, import master data, PWA offline draft. Fondasi aset, penyusutan dan piutang/utang harus sudah ada pada skema P0; penyusutan dapat diposting manual sampai scheduler tersedia.

**Di luar MVP:** kontrol otomatis pompa/aerator, feeder otomatis, dosing bahan, sensor DO/amonia, prediksi AI, billing SaaS, marketplace, aplikasi native. Tidak ada otomatisasi koreksi kimia air berdasarkan TDS/pH.

## 1.4 Asumsi dan keputusan desain

- User telah merakit pembacaan satu set sensor suhu/pH/TDS; tipe modul analog, hasil kalibrasi, pin aktual dan akurasi belum diverifikasi.
- Empat kolam bulat adalah contoh deployment target, bukan jumlah aktual. Ekspansi 8 kolam per controller adalah target logis port, bukan jaminan jarak kabel, arus atau presisi.
- Setiap kolam memiliki probe permanen; satu controller bisa membaca banyak kolam secara berurutan dengan cepat. Tidak menggunakan sampling air bergantian.
- Charger USB 5 V merupakan sumber daya prototipe, tanpa modul AC terpisah. Kapasitas daya dan kondisi lingkungan wajib diuji sebelum ekspansi.
- Akuntansi manajemen memakai biaya historis, weighted average, dan jurnal berpasangan. Bukan klaim kepatuhan pelaporan fiskal atau standar akuntansi formal; kebijakan pengakuan harus disetujui owner.
- Semua threshold budidaya, data demo dan angka proyeksi bersifat konfigurasi awal, bukan pengukuran aktual maupun jaminan kesehatan ikan.

# 2. Pengguna, akses dan navigasi

| Role | Akses utama |
|---|---|
| Owner | Seluruh modul, keuangan, master data, konfigurasi IoT, penutupan siklus, audit |
| Operator | Monitoring, pakan, sampling, mortalitas, sortir, treatment, panen draft |
| Device | Hanya ingestion/heartbeat/config perangkat yang ditugaskan |

Operator tidak dapat membaca laporan margin, mengubah harga pokok, menyetujui jurnal, menghapus transaksi posted atau mengubah credential device. Owner dapat memberi hak tambahan melalui role membership; akses selalu dibatasi farm, bukan hanya pengaturan menu UI.

| Kelompok | Menu |
|---|---|
| Overview | Dashboard, Live Monitoring, Alerts |
| Farm management | Kolam, Siklus, Pakan, Sampling & Sortir, Mortalitas, Treatment, Kalkulator, Panen |
| Inventory | Stok, Pembelian, Mutasi, Stok Opname |
| Finance | Ringkasan, Pendapatan, Pengeluaran, Kas/Bank, Utang/Piutang, RAB, Keuangan Siklus, Aset, Jurnal, Laporan |
| Administration | Master Data, IoT Devices, Pengguna, Pengaturan, Audit |

# 3. Arsitektur sistem

## 3.1 Topologi

```text
Kolam 01: DS18B20 + pH + TDS ──┐
Kolam 02: DS18B20 + pH + TDS ──┤
Kolam 03: DS18B20 + pH + TDS ──┼── ADC / 1-Wire ── ESP32
Kolam 04: DS18B20 + pH + TDS ──┘                    │
                                                HTTPS / Wi-Fi
                                                     │
                                  Edge Functions (auth & ingestion)
                                                     │
                Supabase PostgreSQL ── latest / history / alerts
                          │                 │
                     RLS + RPC         Realtime subscription
                          └───────────── Vue 3 Web / PWA
                                              │
                                       Telegram (P1)
```

Satu ESP32 dapat berfungsi sebagai controller pusat dengan probe independen di masing-masing kolam. Apabila jarak kabel terlalu panjang atau interferensi tinggi, gunakan node lokal tambahan dan komunikasi digital RS485 atau Wi-Fi setelah uji lapangan. Data model tidak bergantung pada jumlah controller.

## 3.2 Teknologi

| Layer | Keputusan baseline |
|---|---|
| Firmware | Arduino C++, OneWire, DallasTemperature, driver ADS1115 |
| Perangkat | ESP32 DOIT DevKit V1, DS18B20, pH/TDS analog dengan interface board |
| UI | Vue 3, TypeScript, Vite, Vue Router, Pinia |
| UI toolkit | Tailwind CSS, komponen headless/shadcn-vue, Lucide |
| Grafik | ECharts, data agregasi server |
| Backend | Supabase Auth, PostgreSQL, RLS, RPC, Edge Functions, Realtime |
| Hosting | Vercel; environment dev/staging/prod terpisah |
| Files | Supabase Storage private untuk bukti transaksi dan dokumentasi |
| Testing | Vitest, Playwright, pengujian SQL/RLS dan firmware |

# 4. Functional requirements

Setiap requirement P0 harus memiliki test yang dapat diulang. Semua verifikasi angka dilakukan di backend; UI menampilkan preview, bukan sumber kebenaran.

## FR-01 — Dashboard

- Ringkasan kolam aktif, populasi estimasi, siklus aktif, stok pakan, pakan hari ini, FCR/SR per siklus, panen mendatang.
- Ringkasan kas, biaya produksi, pendapatan penjualan, laba terealisasi dan proyeksi yang dipisah.
- Alert terbaru, sumber data dan waktu pembaruan; filter farm, periode, kolam dan siklus.
- Agregat FCR dihitung dari total pembilang/penyebut yang kompatibel, bukan rata-rata sederhana rasio.
- Empty/loading/error state serta fallback ketika data belum tersedia.

## FR-02 — Master data

| Entitas | Atribut minimum |
|---|---|
| Farm & kolam | Kode, nama, lokasi, bentuk, diameter/panjang/lebar, kedalaman, kapasitas, status |
| Jenis ikan/bibit | Spesies, strain, ukuran, unit, berat awal referensi |
| Pakan | SKU, merek, tipe, protein %, ukuran pelet, berat kemasan, unit dasar, harga referensi |
| Treatment & bahan | SKU, kategori, unit, aturan penyimpanan |
| Supplier & pelanggan | Nama, kontak, alamat, status |
| Satuan | Kode, dimensi, faktor konversi ke unit dasar |
| Akun & kategori | Kode COA, jenis akun, kategori biaya/pendapatan, akun default |
| Pembayaran | Metode, akun kas/bank terkait |
| Standar produksi | Target FCR, SR, feeding rate per fase/ukuran, target umur/bobot |
| Kualitas air | Threshold per parameter, baseline TDS, durasi konfirmasi, versi |
| Aset | Kode, kategori, lokasi, harga, tanggal pakai, umur, nilai residu |
| Device & sensor | Kode, jenis, serial/alamat, pin/channel, pond, kalibrasi |
| Pengguna | Role, farm membership, status aktif |

**Rules:** pemilik dapat CRUD dan arsip; kode unik per farm; master yang telah direferensikan tidak boleh dihapus keras; hanya aktif dapat digunakan untuk transaksi baru. Harga referensi tidak mengganti harga aktual historis. Konversi unit lintas dimensi dilarang; sak-ke-kg spesifik SKU. Perubahan standar berlaku prospektif dengan versi dan effective date. Import P1 harus menyediakan dry-run, laporan baris gagal dan deduplikasi.

## FR-03 — Manajemen kolam dan siklus

Kolam memiliki status empty, active, maintenance, archived. Volume dihitung dari dimensi dan tinggi air aktual; kolam kotak maupun bulat didukung.

Siklus berstatus draft, active, harvesting, pending_close, closed, cancelled. Siklus dapat berisi beberapa kolam. MVP membatasi satu cohort aktif per kolam pada saat yang sama untuk menghindari pencampuran perhitungan; transfers tetap dapat memindahkan sebagian ikan ke kolam kosong atau kolam berisi cohort yang sama, dengan jejak asal.

Alur: rencana RAB dan target -> persiapan -> tebar -> feeding/sampling/treatment/sortir -> panen parsial/total -> rekonsiliasi -> close.

- Tanggal tebar, jenis ikan, jumlah, bobot awal, pemasok, harga dan target panen wajib.
- Peristiwa stok ikan bersifat ledger: stocking, mortality, transfer_in/out, harvest, count_adjustment; total estimasi dihitung dari event posted.
- Transfer antar kolam harus atomik; transfer eksternal antar siklus membutuhkan bobot dan nilai biaya bawaan, serta persetujuan owner. Tidak dianggap mortalitas atau penjualan.
- Panen parsial mengurangi populasi; tidak menutup siklus otomatis. Penjualan mengacu panen/lot yang tersedia, bukan otomatis pada saat mengangkat ikan.
- Koreksi populasi hasil hitung fisik wajib memiliki alasan, bukti dan persetujuan; jangan otomatis menyamakan selisih dengan kematian.

## FR-04 — IoT monitoring

- Monitoring per kolam: suhu °C, pH, TDS ppm, timestamp pengukuran, timestamp diterima, status masing-masing parameter, status device, status kalibrasi.
- Grafik per parameter (1 jam, 24 jam, 7 hari, 30 hari) dan perbandingan antar kolam; tampilkan gap/null dan label data basi, jangan interpolasi tanpa tanda.
- Satu kartu/grafik hanya mengambil sensor yang telah dimapping untuk pond ID tersebut. Mapping perubahan memiliki histori; data lama tidak dipindahkan.
- Status kualitas: NORMAL, WARNING, CRITICAL, UNKNOWN; status sensor: VALID, ERROR, UNCALIBRATED, STALE. Status air tidak sama dengan kesehatan ikan.
- Realtime subscription untuk pond_latest; polling fallback bila subscription terputus; indikator last updated visible.
- Kalibrasi: catat raw reading, larutan referensi, koefisien, tanggal, pelaksana, versi, status valid. Tampilkan raw ADC dan tegangan di halaman diagnostik.
- TDS dipakai untuk tren dengan baseline per kolam; tidak menggantikan uji DO, amonia, nitrit, atau pemeriksaan ikan.

## FR-05 — Pakan, sampling dan kalkulator produksi

- Jadwal feeding dan log aktual: cycle_pond, pakan, waktu, berat (kg), operator, respons makan, catatan. Post log mengurangi persediaan dan membebankan nilai historis ke produksi.
- Feeding rate konfigurabel menurut ukuran/fase, tidak memaksa pemberian pakan. Owner/operator menyetujui aktual berdasarkan respons makan dan kondisi air.
- Sampling: tanggal, jumlah sampel, total bobot (g), opsional panjang, metode dan catatan representativitas. Simpan estimasi bobot dan biomassa beserta usia data.
- Sortir: catat asal/tujuan, jumlah, estimasi bobot dan ukuran; pindahkan populasi dan biaya bawaan secara atomik.
- Mortalitas: jumlah, waktu, dugaan penyebab, foto opsional; tautkan pembacaan sensor terdekat dengan toleransi waktu. Jangan simpulkan sebab dari korelasi.
- Kalkulator: SR, ABW, biomassa, FCR, ADG, SGR, kebutuhan pakan, proyeksi panen, HPP dan profit. Rumus bagian 6.

## FR-06 — Inventory, pembelian dan treatment

- Daftar stok per lokasi, SKU, unit dasar, kuantitas tersedia, nilai stok, unit cost, minimum stok. Lot/expiry opsional untuk pelacakan fisik.
- Pembelian: supplier, item, jumlah, unit, diskon, biaya angkut yang dialokasikan, tanggal terima, invoice, metode, jatuh tempo, pembayaran.
- Penerimaan barang menambah stok; invoice membuat utang atau mengurangi kas jika lunas. Pembelian pakan belum menjadi biaya siklus.
- Pemakaian pakan/treatment mengeluarkan stok dan memindahkan biaya ke WIP (produksi dalam proses).
- Retur, waste, penyesuaian, transfer lokasi dan stok opname dilakukan lewat stock movements; owner menyetujui selisih. Tidak boleh stok negatif.
- Minimum stok dapat dikonfigurasi. Reorder reminder tidak membuat pembelian otomatis.

## FR-07 — Panen dan penjualan

- Panen: tanggal, kolam, siklus, jumlah ekor (aktual atau estimasi), berat kg, grade, destinasi, biaya terkait dan bukti. Pemindahan biomassa ke persediaan panen disertai alokasi nilai produksi.
- Penjualan: pelanggan, lot panen, berat, harga/kg, diskon, biaya, status lunas/sebagian/piutang. Penjualan tidak melebihi stok panen yang tersedia.
- Pisah pendapatan dari kas diterima. Pembayaran piutang tidak mencatat pendapatan kedua kali.
- Retur dan koreksi via reversal yang mempertimbangkan stok fisik, bukan edit destruktif.

## FR-08 — Keuangan, anggaran dan aset

Detail ledger dan business rules ada di bagian 7. Cakupan: akun kas/bank, transaksi kas, pendapatan, biaya, pembelian kredit, piutang/utang, anggaran per kategori/siklus/kolam, laporan budget vs actual, jurnal, penyusutan, alokasi biaya, proyeksi, laba rugi dan HPP aktual.
- Draft -> posted -> reversed; posting hanya melalui transaksi server atomik, referensi sumber unik.
- Owner dapat meninjau dan menyetujui jurnal manual, melihat drill-down dari laporan ke dokumen sumber, serta mengunci periode.
- Siklus aktif menampilkan biaya sampai tanggal laporan, HPP estimasi dan proyeksi; siklus ditutup menampilkan hasil final setelah rekonsiliasi.

## FR-09 — Alerts dan reminder

Alert in-app untuk threshold suhu/pH, deviasi TDS, sensor error, device offline, stok minimum, mortalitas meningkat, anggaran, sampling/pakan/panen. Telegram P1 dengan opt-in dan retry.

State: open -> acknowledged -> resolved. Dedup per farm/pond/parameter/rule; gunakan konfirmasi kondisi, hysteresis dan cooldown; alert kesalahan hardware terpisah dari abnormal air. Acknowledged tidak berarti kondisi resolved. Jangan mengirim alert kesehatan air saat data invalid.

## FR-10 — Pelaporan dan administrasi

Laporan: histori air, feeding, pertumbuhan, populasi, panen, stok, pembelian, sales, kas, aging piutang/utang, trial balance, laba rugi, biaya siklus/kolam, budget vs actual, HPP, perbandingan siklus. Filter rentang waktu/farm/siklus/kolam. Export CSV P0 (angka mentah, timezone jelas); PDF/XLSX P1. Audit: siapa, kapan, tindakan, target, perubahan, alasan; tidak menampilkan secret.

# 5. Firmware IoT dan data telemetry

## 5.1 Rancangan hardware

| Komponen | Prototipe | Target 4 kolam | Target 8 kolam |
|---|---:|---:|---:|
| ESP32 | 1 | 1 | 1 |
| DS18B20 | 1 | 4 | 8 |
| pH probe + interface | 1 | 4 | 8 |
| TDS probe + interface | 1 | 4 | 8 |
| ADS1115 | 1 opsional | 2 | 4 |
| Charger USB 5 V | 1 | 1* | 1* |
| Enclosure & distribusi | sesuai | sesuai | sesuai |

*Jumlah charger hanya asumsi desain; ukur peak current dan margin regulator, jangan menarik daya semua sensor dari 3V3 board tanpa pengujian. Pengkabelan bertegangan rendah; charger dan sambungan listrik harus berada di lokasi kering dan terlindung. Verifikasi probe untuk submersi jangka panjang dan proteksi kabel. Tidak ada relay/pompa otomatis dalam MVP.

| GPIO / jalur | Fungsi yang diusulkan |
|---|---|
| GPIO 4 | 1-Wire DS18B20 (alamat unik setiap probe) |
| GPIO 21 | SDA untuk ADC I2C |
| GPIO 22 | SCL untuk ADC I2C |
| 3V3 / GND | Supply sesuai spesifikasi dan ground yang sesuai |
| USB | Daya ESP32 dan distribusi USB terverifikasi |

| ADS1115 | ADDR | A0 | A1 | A2 | A3 |
|---|---|---|---|---|---|
| #1 | 0x48 (GND) | pH K1 | TDS K1 | pH K2 | TDS K2 |
| #2 | 0x49 (VDD) | pH K3 | TDS K3 | pH K4 | TDS K4 |
| #3 | 0x4A (SDA) | pH K5 | TDS K5 | pH K6 | TDS K6 |
| #4 | 0x4B (SCL) | pH K7 | TDS K7 | pH K8 | TDS K8 |

Mapping ini bukan wiring yang sudah diverifikasi. DS18B20 mode 3 kabel dengan pull-up 4,7 kΩ DATA ke 3,3 V untuk prototipe pendek; alamat sensor harus dipetakan ke kolam, bukan urutan index. Pastikan ADC input tidak melampaui tegangan supply/rating perangkat, meskipun memilih PGA range lebih besar. Modul pH/TDS masing-masing dapat membutuhkan tegangan berbeda; ukur output dan gunakan interface/pembagi/isolasi yang sesuai. Probe pH tidak langsung disambungkan ke ADC tanpa interface impedance tinggi. Hindari I2C/analog kabel panjang; gunakan star topology hanya setelah uji, periksa pull-up paralel, ground loop dan noise. pH/TDS dapat saling memengaruhi; uji isolasi galvanik atau metode pengaktifan bergantian sesuai spesifikasi, termasuk waktu settling. Jangan menyatakan satu ESP32 mampu 8 kolam sebelum power, jarak, dan keakuratan lulus.

## 5.2 Pipeline firmware

1. Boot -> load konfigurasi lokal, sensor map, calibration version, device credential.
2. Enumerasi sensor, inisialisasi ADC, validasi address unik; sensor hilang tidak menghentikan sensor lain.
3. Sambungkan Wi-Fi secara non-blocking; sinkronisasi UTC jika memungkinkan, simpan status time sync.
4. Jadwalkan konversi suhu, pembacaan analog dan settling sesuai modul. Baca beberapa sampel dan gunakan median/rolling filter yang tidak menyembunyikan outlier; log raw untuk diagnosis.
5. Konversi dengan calibration profile masing-masing sensor; TDS compensation memakai suhu valid kolam yang sama, bila didukung modul. Bila suhu hilang, beri flag, jangan mengklaim data kompensasi valid.
6. Validasi tiap parameter; simpan nilai null + reason untuk error; jangan mengirim -127 °C sebagai suhu air. 85 °C yang menetap setelah startup perlu diagnosis; jangan tolak suatu nilai hanya karena tidak lazim tanpa aturan validasi sensor.
7. Buat batch telemetry dan kirim HTTPS; retry exponential backoff dengan jitter, idempotency ID tetap; bounded FIFO buffer. Jika penuh, catat jumlah data terbuang dan prioritaskan pembacaan terbaru.
8. Heartbeat, config refresh, watchdog, pengukuran berikutnya tanpa loop blocking jaringan.

### Validasi dan kalibrasi

- DS18B20: validasi CRC/kehadiran perangkat, alamat, batas fisik sensor; -127 = gagal baca/disconnected pada library yang digunakan; pisahkan error dari threshold.
- pH: validasi ADC, voltage range menurut interface dan pH 0–14. Kalibrasi minimal dua titik menggunakan buffer yang mengapit rentang kerja; gunakan slope/intercept aktual (pH = a × voltage + b), simpan versi; tidak gunakan konstanta universal.
- TDS: gunakan persamaan konversi sensor/vendor dan standar larutan referensi; kompensasi suhu dan EC/TDS conversion factor berdasar spesifikasi dan kalibrasi. Nilai negatif/saturasi/out of spec invalid. ppm di dashboard hanya estimasi TDS sensor.
- Perawatan: inspeksi fouling, penempatan probe, pembersihan dan penyimpanan pH sesuai manual produsen. Modul murah mungkin tidak cocok untuk perendaman permanen.
- Sensor offset dan standar referensi tidak boleh diubah tanpa audit, tanggal, dan operator.

## 5.3 Jadwal dan threshold awal

| Aktivitas | Target default |
|---|---|
| Pembacaan tiap kolam | 5 detik (sesuaikan settling/kalibrasi) |
| Push latest batch | 10 detik |
| Histori | 5 menit per kolam; simpan sampel valid terakhir atau agregat berlabel |
| Heartbeat | 30 detik |
| Stale / offline | Stale 30 detik; offline setelah 90 detik tanpa heartbeat |
| Konfirmasi abnormal | 60 detik data valid berurutan |
| Cooldown reminder | 30 menit atau konfigurasi |
| Retensi raw history | 12 bulan target, perencanaan storage dan backup |

Contoh konfigurasi (batas operasional awal, **bukan standar universal atau diagnosis**):

| Parameter | Normal target | Warning | Critical |
|---|---|---|---|
| Suhu | 26–30 °C inklusif | 24–<26 atau >30–32 | <24 atau >32 |
| pH | 6,5–8 inklusif | 6–<6,5 atau >8–9 | <6 atau >9 |
| TDS | Baseline per kolam | Deviasi configurable | Deviasi tinggi configurable |

TDS tanpa baseline menghasilkan UNKNOWN; baseline harus berasal dari data valid yang disetujui owner, misalnya median periode stabil. Deviasi = abs(TDS terbaru − baseline) / baseline × 100%; hindari pembagian nol. Alert diberi hysteresis (mis. kembali normal setelah beberapa reading stabil), tidak melakukan dosing. Dengan 4 kolam, 5 menit × 288 record/kolam/hari menghasilkan 34.560 baris/30 hari (satu baris gabungan tiga parameter). Timestamp historis diambil dari pengukuran yang benar; backfill tidak boleh menimpa latest baru.

## 5.4 Payload dan respons

```json
{
  "batch_id": "cta-001:boot-42:120",
  "device_id": "CTA-IOT-001",
  "firmware_version": "1.0.0",
  "measured_at": "2026-12-25T09:00:00Z",
  "time_synced": true,
  "readings": [
    {
      "pond_id": "K-001",
      "temperature": {
        "value": 28.4, "status": "valid", "sensor_id": "T-001"
      },
      "ph": {
        "value": 7.2, "status": "valid", "sensor_id": "PH-001"
      },
      "tds": {
        "value": null, "status": "error", "sensor_id": "TDS-001",
        "reason": "adc_saturation"
      },
      "calibration_versions": {"ph": 2, "tds": 1}
    }
  ],
  "wifi_rssi": -55
}
```

Ingestion autentikasi token device di server; verifikasi sensor assignment, pond ID, format, batas dan timestamp. Server menetapkan received_at. Timestamp tidak tersinkron dicatat dengan quality flag dan tidak dianggap histori akurat. Batch ID unik per device; retry mengembalikan hasil yang sama tanpa duplikasi. Reject payload lintas farm; invalid parameter yang sah tetap diterima sebagai null/error. Respons 200/202 dengan batch_id dan jumlah accepted; 400 invalid schema, 401 invalid credential, 403 unauthorized mapping, 409 conflict payload, 429 rate limit dengan retry-after, 5xx retry. Batasi ukuran batch dan cardinality.

# 6. Business logic budidaya dan formula

Satuan internal: berat ikan/pakan kg (berat individu g), kuantitas ekor integer, air liter, biaya IDR. Gunakan numeric/decimal untuk berat dan uang, pembulatan di akhir, bukan float finansial. Simpan tanggal aktivitas dan UTC timestamps.

| Metrik | Rumus |
|---|---|
| Volume bulat (L) | pi × (diameter m / 2)^2 × tinggi air m × 1000 |
| Volume kotak (L) | panjang × lebar × tinggi air × 1000 |
| Kepadatan (ekor/m3) | populasi / (volume L / 1000) |
| ABW (g) | berat total sampel (g) / jumlah sampel |
| Estimasi populasi (N) | stok awal + masuk − keluar − mati − panen ± koreksi |
| Biomassa (kg) | N × ABW / 1000 |
| Size (ekor/kg) | 1000 / ABW g |
| SR cohort tertutup (%) | (ikan hidup + ikan dipanen hidup) / ikan tebar × 100 |
| ADG (g/hari) | (ABW akhir − ABW awal) / selisih hari |
| SGR (%/hari) | 100 × (ln ABW akhir − ln ABW awal) / selisih hari |
| Feeding rate (%) | 100 × pakan harian kg / biomassa kg |
| Rencana pakan harian | biomassa kg × feeding rate % / 100 |
| Estimasi hasil panen | estimasi populasi akhir × target ABW g / 1000 |

SR per cohort harus mempertahankan tracking transfer; transfer internal tidak mengurangi survival. Bila ada transfer eksternal dan jumlahnya diketahui: denominator = tebar + masuk eksternal; numerator = hidup + panen hidup + transfer keluar hidup. Label estimasi bila populasi hanya estimasi atau terdapat count adjustment; jangan clamp hasil >100%, tandai anomali dan rekonsiliasi.

**FCR (basis pertumbuhan bersih, economic/operational FCR):**

```text
net_gain_kg = B_end + B_harvest + B_transfer_out
              - B_start - B_transfer_in
FCR_net = total_feed_consumed_kg / net_gain_kg
```

Gunakan biomassa sesuai batas periode/kolam/siklus. Biomassa mortalitas tidak ditambahkan pada metode net ini (mortalitas menurunkan efisiensi). Bila owner ingin metrik biologis yang menambahkan biomassa mortalitas terukur, definisikan sebagai metrik berbeda, bukan dicampurkan dengan FCR_net. Untuk seluruh siklus, transfer internal saling meniadakan. Jika net_gain <= 0, FCR = null dengan reason; jika ABW atau bobot mutasi hilang, metrik estimated/unavailable. Jangan menghitung FCR gabungan dengan rata-rata rasio antar kolam.

## 6.1 Contoh perhitungan terpadu

Data simulasi: tebar 10.000 ekor @ 3 g, mortalitas 500, ABW hari 35 sebesar 80 g, pakan terpakai 850 kg, belum ada transfer/panen. Target ABW 125 g dan feeding rate ilustrasi 1,5%.

| Output | Hasil |
|---|---:|
| Populasi estimasi | 9.500 ekor |
| SR | 95% |
| Biomassa awal / sekarang | 30 kg / 760 kg |
| Pertambahan biomassa neto | 730 kg |
| FCR estimasi | 850/730 = 1,16 |
| ADG | 77/35 = 2,20 g/hari |
| SGR | 9,38%/hari |
| Pakan harian estimasi | 11,40 kg |
| Estimasi panen (tanpa kematian tambahan) | 1.187,50 kg |
| Sisa pakan estimasi @ FCR 1,2 | 513 kg |

Proyeksi kebutuhan pakan sebelum siklus: max(0, target biomassa panen − biomassa awal) × target FCR. Proyeksi sisa pakan saat aktif: max(0, target biomassa akhir + sisa target panen parsial − biomassa saat ini) × target marginal FCR; target akhir harus jelas apakah mencakup panen mendatang agar tidak dihitung dua kali.

## 6.2 Validasi produksi

- Jumlah ikan integer positif untuk event; tidak boleh melebihi estimasi populasi sumber tanpa koreksi disetujui. Nol kematian dapat menjadi catatan observasi tanpa event mutasi.
- ABW dan volume harus positif; missing input -> null dan reason. Sampling representatif tidak dijamin; simpan sample count/date.
- Pemakaian pakan/treatment positif dalam satuan dasar, item aktif dan stok cukup. Tidak boleh reference cycle yang closed.
- Transfer wajib beda kolam, waktu valid, sumber dan tujuan sesuai farm; batch atomic. Perubahan historis mengharuskan recalculation/reversal dan audit.
- Panen kg dan jumlah konsisten dengan hasil timbang; jika jumlah estimasi, set quality flag. Biarkan estimasi tidak pasti daripada mengarang nilai.

# 7. Financial engine dan costing

## 7.1 Prinsip dan struktur

Tiga level analitik: farm konsolidasi, siklus sebagai cost center, dan cycle_pond sebagai sub-cost center. Dimensi siklus/kolam tersedia di setiap baris jurnal yang relevan. Biaya bersama boleh belum teralokasi selama periode berjalan, tetapi harus diselesaikan sebelum closing. Owner melihat laporan melalui satu ledger; jangan membuat tabel ringkasan yang bisa diedit independen.

Gunakan accrual management accounting sederhana dengan work-in-process (WIP) untuk menahan biaya ikan hidup, finished goods untuk ikan yang telah dipanen tetapi belum dijual, dan COGS/HPP penjualan ketika produk dijual. Dashboard budidaya tetap dapat melihat biaya produksi yang telah dikeluarkan/terpakai meskipun belum menjadi expense P&L. Tidak menggunakan fair-value accounting aset biologis; ini keputusan untuk internal costing, bukan laporan standar eksternal.

| Kode COA awal | Akun |
|---|---|
| 1100–1199 | Kas, bank, piutang |
| 1200 | Persediaan pakan/bahan |
| 1300 | WIP ikan hidup |
| 1400 | Persediaan hasil panen |
| 1500 / 1590 | Aset tetap / akumulasi penyusutan |
| 2100 | Utang usaha |
| 3100 | Modal pemilik |
| 3200 | Prive |
| 4100 | Pendapatan penjualan ikan |
| 4200 | Pendapatan lain |
| 5100 | HPP ikan terjual |
| 5200 | Kerugian abnormal/waste |
| 6100 | Biaya operasional umum |
| 6200 | Biaya penyusutan nonproduksi |

## 7.2 Posting rules (debit / kredit)

| Event | Debit | Kredit |
|---|---|---|
| Tambahan modal | Kas/bank | Modal |
| Pembelian pakan tunai | Persediaan bahan | Kas |
| Pembelian pakan kredit | Persediaan bahan | Utang usaha |
| Bayar utang | Utang usaha | Kas |
| Tebar bibit dibeli langsung | WIP siklus | Kas/utang |
| Bibit dari stok | WIP siklus | Persediaan bibit |
| Pemakaian pakan/treatment | WIP siklus-kolam | Persediaan bahan |
| Gaji/listrik produksi | WIP teralokasi | Kas/utang |
| Overhead belum dialokasi | Akun clearing overhead | Kas/utang |
| Alokasi overhead | WIP siklus-kolam | Clearing overhead |
| Transfer ikan eksternal | WIP tujuan | WIP asal |
| Panen | Persediaan hasil panen | WIP siklus |
| Penjualan | Kas/piutang | Pendapatan |
| HPP penjualan | HPP | Persediaan hasil panen |
| Penerimaan piutang | Kas | Piutang |
| Pembelian aset | Aset tetap | Kas/utang |
| Penyusutan produksi | WIP siklus/clearing | Akumulasi penyusutan |
| Penyusutan nonproduksi | Beban penyusutan | Akumulasi penyusutan |
| Abnormal loss | Kerugian abnormal | WIP/persediaan |
| Prive | Prive | Kas |

Stock/event log, jurnal, saldo inventory dan dimensi cost center diposting dalam satu database transaction. Normal mortalitas tidak membuat biaya baru: biaya cohort tetap ditanggung hasil hidup. Kerugian abnormal dapat dipisah setelah approval owner, dengan nilai yang ditelusur. Satu transaksi sumber bisa menghasilkan beberapa baris jurnal; setiap event hanya diposting sekali.

## 7.3 Moving weighted average (MWA)

Pilih metode moving weighted average per SKU dan lokasi. Nilai unit cost tidak disimpan dari harga referensi master, melainkan dari actual receipts.

```text
new_qty = old_qty + receipt_qty
new_value = old_value + landed_receipt_cost
new_avg = new_value / new_qty
issue_cost = issue_qty × avg_before_issue
remaining_value = new_value - issue_cost
```

Landed cost = harga beli setelah diskon + biaya pembelian yang dapat dialokasikan; kebijakan pajak dan diskon disetujui owner. Simpan unit_cost historis, qty, nilai debit/credit dan sumber movement. Gunakan PostgreSQL numeric, round IDR pada baris jurnal; residual rupiah terakhir dibebankan saat stok habis dengan audit. Lock inventory row saat posting; zero qty -> zero nilai residual; receipt pertama menentukan average. Backdated receipt setelah issue dilarang di periode tertutup dan perlu controlled re-cost/reversal jika mengubah cost posted.

**Contoh:** pembelian 10 sak SNA-2 @ 30 kg × Rp420.500 = 300 kg / Rp4.205.000. Jika saldo sebelumnya nol, average Rp14.016,6667/kg. Feeding 15 kg menghasilkan biaya WIP Rp210.250, sisa 285 kg senilai Rp3.994.750. Cash keluar hanya saat membeli/membayar, bukan saat log feeding.

Jika penerimaan berikutnya 100 kg senilai Rp1.500.000, saldo 385 kg, nilai Rp5.494.750, unit cost baru sekitar Rp14.272,08/kg. Log feeding pertama tetap Rp210.250.

## 7.4 Cost allocation dan panen parsial

Direct cost langsung ke cycle_pond. Shared cost pool memiliki periode, sumber jurnal, basis, peserta dan snapshot weight. Metode: equal, population-days, biomass-days, volume-days, penggunaan aktual, manual. Untuk periode bulanan, basis berjangka (days) lebih representatif daripada snapshot tunggal.

```text
allocation_i = total_pool × eligible_weight_i / sum(weights)
```

Jika total weight = 0, jangan posting; minta metode lain. Jumlah alokasi final harus sama dengan pool; residual rounding assigned deterministik ke baris terbesar. Alokasi ulang wajib reversal, bukan menambah pool kedua. Contoh Rp1.000.000 dengan 3.000/2.500/2.000/1.500 ekor -> Rp333.333/Rp277.778/Rp222.222/Rp166.667.

MVP menggunakan **weighted biomass allocation** untuk memindahkan WIP saat panen parsial/transfer ke cohort lain. Pada waktu event, hitung WIP outstanding yang dapat dialokasi dan biomassa yang tersedia sebelum event (dari sampling terkini atau timbang):

```text
cost_out = WIP_before × min(1, biomass_out / biomass_before)
WIP_after = WIP_before − cost_out
```

Nilai ini estimasi bila biomass_before estimasi. Jika bobot belum tersedia, owner wajib mengisi estimate terdokumentasi atau menunda posting. Pada panen total, pindahkan seluruh WIP tersisa setelah biaya akhir. Cost transfer antarkolam/siklus tidak menciptakan expense atau revenue; alokasi sub-ledger berpindah. Grade berbeda dapat menggunakan allocation berdasarkan kg fisik pada MVP.

Saat jual, HPP memakai cost per kg lot yang dijual (MWA per lot/grade jika lot bercampur); jangan memakai proyeksi HPP. Biaya terlambat yang terkait panen harus disesuaikan ke WIP, persediaan panen dan/atau HPP terjual sesuai basis owner-approved; jangan membuang residual WIP saat closing.

## 7.5 Budget, forecasting dan KPI finansial

RAB per siklus: versi, target kuantitas/harga, kategori dan kolam opsional. Draft -> approved; revisi baru dengan histori, tidak menghapus baseline pertama. Anggaran biaya produksi dibandingkan dengan biaya produksi aktual yang telah dikonsumsi/dialokasikan (termasuk biaya yang sudah berpindah ke panen/HPP, tidak dihitung dua kali); budget pembelian kas merupakan dimensi terpisah. Alert 80/90/100% adjustable.

| Metrik | Definisi |
|---|---|
| Biaya produksi total | Biaya bibit + bahan terpakai + tenaga + utilitas + overhead produksi + penyusutan produksi (net reversals) |
| HPP produksi aktual/kg | biaya dialokasi ke hasil panen / kg dipanen pada scope yang sama |
| HPP jual/kg | COGS / kg terjual |
| Omzet | penjualan neto posted (bukan jumlah kas masuk) |
| Laba kotor | omzet − COGS |
| Laba bersih manajerial | laba kotor − beban nonproduksi/abnormal teralokasi + pendapatan lain terkait |
| Margin (%) | laba / omzet × 100 |
| ROI siklus (%) | laba siklus / biaya total siklus × 100 (definisi manajerial) |
| Budget variance | anggaran approved − aktual (positif = sisa) |
| Cash flow net | kas masuk − kas keluar |
| BEP harga estimasi | biaya total proyeksi / kg panen proyeksi |
| BEP volume estimasi | biaya total proyeksi / harga jual per kg (asumsi fixed total cost) |

BEP volume di atas bukan cost-volume-profit break-even formal jika biaya berubah seiring volume; beri label sederhana. Untuk denominator nol, return null; margin tidak tampil bila revenue nol. Laba aktif tidak dibandingkan langsung dengan laba final. HPP estimasi panen = total biaya projected / kg projected; actual dan projected terpisah.

Forecast siklus: target SR, target size ekor/kg, harga bibit, target FCR, harga pakan/kg, biaya lain, harga jual. Estimasi panen kg = tebar × SR/100 / target size. Total biaya = biaya bibit + estimasi pakan × harga + biaya lain. Estimasi omzet = hasil panen × harga jual. Estimasi profit = omzet − biaya. Owner dapat menyimpan skenario konservatif/base/optimistis tanpa mengubah transaksi actual.

## 7.6 Contoh closing report

Siklus simulasi selesai seluruh ikan terjual: 1.250 kg × Rp20.000 = Rp25.000.000; biaya pakan Rp12.500.000, bibit Rp3.000.000, tenaga Rp1.500.000, utilitas Rp750.000, treatment Rp500.000, penyusutan Rp250.000. Total Rp18.500.000, termasuk seluruh biaya ilustrasi (tidak ada biaya nonproduksi lain).

| Indikator | Nilai |
|---|---:|
| RAB | Rp20.000.000 |
| Realisasi | Rp18.500.000 |
| Sisa anggaran | Rp1.500.000 |
| HPP produksi dan jual | Rp14.800/kg |
| Laba | Rp6.500.000 |
| Margin | 26% |
| ROI | 35,14% |

Jika hanya 1.000 kg dijual dan cost rata-rata Rp14.800/kg, revenue Rp20 juta, COGS Rp14,8 juta, laba kotor Rp5,2 juta, stok panen 250 kg senilai Rp3,7 juta (asumsi seluruh output homogen). Kas dapat berbeda bila penjualan kredit.

## 7.7 Cash flow, piutang, utang dan aset

- Kas/bank ledger per akun, opening balance, transaksi masuk/keluar, running balance, rekonsiliasi dan transfer antar akun. Transfer internal bukan pendapatan/beban dan dieliminasi dari cash flow konsolidasi.
- Cashflow kategori operating/investing/financing: penjualan dan supplier di operating; belanja aset di investing; modal/prive di financing. Pembayaran utang usaha diklasifikasikan mengikuti sifat sumber.
- Invoice balance = nilai invoice − pembayaran valid − kredit/retur. Support sebagian, jatuh tempo, aging, overdue, dan settlement. Payment tidak boleh melebihi saldo kecuali fitur credit balance eksplisit disetujui.
- Aset: harga perolehan, nilai residu, tanggal mulai pakai, umur ekonomis bulan, lokasi/kolam, status aktif/disposed, metode garis lurus.
- Depresiasi bulanan = (harga perolehan − nilai residu) / umur ekonomis bulan; prorata jika mulai/berhenti pertengahan bulan sesuai kebijakan yang dipilih. Berhenti saat nilai buku mencapai nilai residu. Unique asset + period untuk mencegah posting ulang. Penyusutan produksi dialokasikan sesuai pemakaian/masa manfaat, bukan cash outflow.
- Owner dapat melampirkan bukti, meninjau draft, posting, reversal, close accounting period. Finance reports dari posted ledger only.

## 7.8 Closing siklus

Syarat: tidak ada populasi tersisa yang belum dicatat (atau transfer keluar terdokumentasi); seluruh pakan, panen, mortalitas, mutasi dan biaya telah direkonsiliasi; alokasi pool lengkap; WIP nol atau bernilai sah yang dijelaskan (untuk close final WIP harus nol); lot hasil panen telah direkonsiliasi dengan stok/penjualan; invoice/posting tidak menggantung tanpa status. Piutang dapat tetap outstanding; stok hasil panen dapat tetap ada dengan status produksi closed dan status finansial provisional. Laporan laba final hanya ketika hasil panen terjual atau disposisi final dan semua biaya diketahui. Snapshot dengan version, as_of, asumsi, metode costing, totals; pembayaran piutang setelah close tidak mengubah revenue siklus, tetapi update kas. Reopen/reversal hanya owner dengan alasan dan audit, lalu snapshot baru.

# 8. Database schema (PostgreSQL / Supabase)

Ini kontrak logical schema untuk migrations Antigravity, bukan SQL siap deploy. Semua tabel tenant-scoped memiliki farm_id UUID NOT NULL, id UUID PK (kecuali composite key yang ditentukan), created_at timestamptz, created_by bila human actor, updated_at untuk data mutable. Gunakan FK composite (farm_id, id) agar referensi lintas tenant tertolak. Semua money numeric(18,2), qty kg numeric(18,6), jumlah ikan bigint; status memakai enum/check. Timestamp UTC, tanggal operasional lokal dihitung dengan Asia/Jakarta.

## 8.1 Identity, master dan produksi

| Tabel | Kolom inti tambahan / constraint |
|---|---|
| farms | name, timezone, currency |
| profiles | user_id PK = auth.users.id, display_name |
| farm_members | user_id, role, active; unique(farm_id,user_id) |
| ponds | code, name, shape, diameter_m, length_m, width_m, water_depth_m, status; unique farm/code |
| master_fish_types | code, species, size_label, default_weight_g, active |
| master_units | code, dimension, base_factor, active |
| master_items | sku, kind(feed/seed/treatment/supply), name, base_unit_id, pack_factor, protein_pct, reference_price, active |
| master_suppliers / customers | code, name, contact, address, active |
| master_categories | code, kind, default_account_id, active |
| master_payment_methods | code, financial_account_id, active |
| master_cultivation_standards | version, fish_type_id, phase, size_min/max, feeding_rate, target_fcr, target_sr, effective_from |
| cultivation_cycles | code, fish_type_id, status, planned/actual dates, targets, standard_version |
| cycle_ponds | cycle_id, pond_id, start/end_at, status; no overlapping active cohort per pond |
| stocking_logs | cycle_pond_id, count, total_biomass_kg, supplier_id, cost, event_at, status |
| fish_events | cycle_pond_id, type, signed_count, biomass_kg, source_type/id, event_at, posted_at |
| fish_sampling | cycle_pond_id, sample_count, total_g, event_at, method, notes |
| fish_transfers | source/dest_cycle_pond_id, count, biomass_kg, cost, event_at, status |
| mortality_logs | cycle_pond_id, count, biomass_kg nullable, cause_note, media_path, event_at |
| feeding_schedules | cycle_pond_id, time_local, item_id, target_rate/qty, active |
| feeding_logs | cycle_pond_id, item_id, location_id, qty_kg, unit_cost, cost_total, response, event_at, status |
| treatment_logs | cycle_pond_id, item_id, location_id, qty, unit_cost, event_at |
| harvest_logs | cycle_pond_id, count, count_quality, net_kg, grade, event_at, status |
| harvest_lots | harvest_id, qty_initial_kg, qty_remaining_kg, cost_remaining, status |

Inventory item master adalah satu tabel dengan kind; tampilan Master Pakan, Bibit dan Treatment menggunakan filter atau view untuk menghindari duplikasi SKU.

## 8.2 IoT

| Tabel | Kolom inti tambahan / constraint |
|---|---|
| devices | code, firmware_version, token_hash, status, last_seen, config_version |
| sensors | device_id, type, hardware_address/channel, status, serial |
| sensor_assignments | sensor_id, pond_id, valid_from/to; no overlapping assignment sensor |
| sensor_calibrations | sensor_id, version, coefficients jsonb, references jsonb, calibrated_at, status |
| sensor_thresholds | pond_id, parameter, ranges jsonb, baseline, hysteresis, confirm_seconds, version, effective_from |
| telemetry_batches | device_id, batch_id, payload_hash, received_at; unique(device_id,batch_id) |
| sensor_readings | pond_id, device_id, bucket_at, measured_at, received_at, temperature/ph/tds nullable, per-status jsonb, sensor IDs, calibration versions, flags |
| pond_latest | pond_id PK scoped farm, measured_at, received_at, same values/status, device_id |
| alerts | pond_id/device_id nullable, parameter, rule_key, severity, status, first/last_at, acknowledgement, resolution |

Histori unique per (farm, pond, bucket_at) dan dimension sumber; satu canonical row per bucket. Jangan menimpa data lebih baru oleh retry lama. Index (farm_id, pond_id, measured_at DESC), (farm_id, status, last_at DESC), telemetry dedup. Agregasi harian/mingguan via view/materialized view bila diperlukan.

## 8.3 Inventory dan finance

| Tabel | Kolom inti tambahan / constraint |
|---|---|
| inventory_locations | code, name, active |
| inventory_balances | item_id, location_id, qty, value; unique farm/item/location, qty >= 0 |
| inventory_movements | item_id, location_id, qty_signed, unit_cost, value_signed, source_type/id, event_at, journal_id |
| purchase_orders | supplier_id, code, date, status, total, due_date |
| purchase_items | purchase_id, item_id, qty_base, unit_price, landed_cost |
| sales_orders | customer_id, code, date, status, total, due_date |
| sales_items | sale_id, harvest_lot_id, qty_kg, price_kg, discount, cogs |
| financial_accounts | name, account_id, type, opening reference |
| chart_of_accounts | code, name, type, parent_id, active |
| journal_entries | code, source_type/id, event_at, status, idempotency_key, reversed_from, posted_at |
| journal_lines | journal_id, account_id, debit, credit, cycle_id, cycle_pond_id, description |
| financial_transactions | source document, category_id, amount, status, attachment_path, journal_id |
| invoices | direction receivable/payable, source_id, party_id, amount, due_date, status |
| payments | invoice_id, account_id, amount, payment_date, journal_id |
| cycle_budgets | cycle_id, version, status, approved_at |
| cycle_budget_items | budget_id, category_id, cycle_pond_id nullable, planned_qty, planned_unit_cost, planned_total |
| cost_pools | source_journal_id, period, method, amount, status |
| cycle_cost_allocations | pool_id, cycle_id, cycle_pond_id, weight_snapshot, allocated_value, journal_id |
| fixed_assets | code, cost, residual, in_service_date, useful_months, location, status |
| asset_depreciations | asset_id, period, amount, journal_id; unique asset/period |
| cycle_financial_snapshots | cycle_id, version, as_of, status, metrics jsonb, approval |
| accounting_periods | start/end_date, status, closed_at/by |
| audit_logs | actor_type/id, entity_type/id, action, reason, before/after jsonb, occurred_at |

Piutang dan utang dapat berupa view invoices + payments; tidak menyimpan saldo editable secara manual. MWA tidak membutuhkan FIFO cost layers; ledger movement menyimpan snapshot historical costs. Journal lines debit/credit >=0, tepat satu sisi positif; constraint trigger/RPC memastikan sum(debit)=sum(credit) untuk seluruh journal posted. Unique source/idempotency scoped farm; reversal juga unique terhadap jurnal sumber. Jangan cascade delete posted events. Rounding residual dan source references harus dapat direkonsiliasi.

## 8.4 Relasi dan transaksi atomik

```text
farm 1─N ponds, devices, master_items, cycle, accounts
cycle 1─N cycle_ponds N─1 pond
cycle_pond 1─N fish_events / feeding / sampling / harvest
device 1─N sensors 1─N assignments N─1 pond
pond 1─1 latest; pond 1─N readings / alerts
master_item 1─N stock_movements N─1 inventory_location
harvest 1─N harvest_lots 1─N sales_items
journal_entry 1─N journal_lines N─1 chart_of_accounts
journal_line N─0..1 cycle / cycle_pond
cycle 1─N budget_versions / financial_snapshots
```

Posting RPC: validate permission/period/source + lock relevant rows in deterministic order -> check idempotency -> update event/stock -> compute cost -> insert journal -> enforce equality -> commit -> emit changes. Rollback semua bila gagal. Finance UI hanya membaca views/RPC; jangan izinkan client insert journal_lines langsung. Gunakan numeric sums dan snapshot; aggregate views hitung row scope yang benar.

# 9. Kontrak API dan integrasi

API version /v1; endpoint berikut merupakan kontrak logis, dapat dipetakan ke Supabase Edge Functions, RPC, atau PostgREST. Jangan menduplikasi logika posting antara endpoint. Human menggunakan JWT Supabase + RLS; device menggunakan token individual terbatas. Farm scope berasal dari membership/assignment server, bukan hanya field request. Response JSON dengan data, meta dan error code; tanggal ISO8601. Pagination cursor untuk histori/log.

| Method / endpoint | Kontrak utama |
|---|---|
| POST /v1/iot/telemetry | Payload bagian 5.4; device token, batch ID |
| POST /v1/iot/heartbeat | device_id, firmware, uptime, RSSI; update last_seen |
| GET /v1/iot/config | Device-specific sensor map, version, interval, calibration |
| GET /v1/ponds | Filter status, pagination |
| GET /v1/ponds/:id/latest | Per-parameter value/status, measured_at, stale |
| GET /v1/ponds/:id/history | from/to, parameter, resolution; paginated |
| GET/POST/PATCH /v1/master/:type | CRUD sesuai allowlist; archive instead delete |
| POST /v1/cycles | fish_type_id, code, dates, targets, pond IDs |
| POST /v1/cycles/:id/activate | Validate approved setup & pond availability |
| POST /v1/stocking | cycle_pond_id, count, weight, cost source |
| POST /v1/feeding | cycle_pond_id, item_id, qty, event_at, location |
| POST /v1/sampling | cycle_pond_id, count, total_g, event_at |
| POST /v1/mortality | cycle_pond_id, count, event_at, notes |
| POST /v1/transfers | source/destination, count, biomass, event_at |
| POST /v1/treatments | cycle_pond_id, item_id, qty, location |
| POST /v1/purchases | supplier, receipt details, payment terms |
| POST /v1/inventory/adjustments | item/location, delta, reason, approval |
| POST /v1/harvests | cycle_pond_id, net_kg, count, grade |
| POST /v1/sales | customer, lot quantities, price, terms |
| POST /v1/payments | invoice_id, amount, account, date |
| POST /v1/expenses | category, amount, cost center/pool, account |
| POST /v1/budgets | cycle_id, version items; approval separate |
| POST /v1/allocations | cost_pool_id, method, weights; preview then post |
| POST /v1/assets/depreciate | asset IDs, period; owner |
| POST /v1/journals/:id/reverse | Reason and idempotency key |
| GET /v1/reports/cycles/:id | as_of, actual/forecast, scope |
| GET /v1/reports/finance | cashflow, P&L, ledger, aging, budget |
| POST /v1/cycles/:id/close | validate, freeze production, snapshot |
| PATCH /v1/alerts/:id | acknowledge, resolve (authorized) |

Contoh event pakan (angka simulasi):

```json
{
  "cycle_pond_id": "uuid-cycle-pond",
  "item_id": "uuid-feed",
  "location_id": "uuid-warehouse",
  "qty_kg": 15,
  "event_at": "2026-12-25T06:30:00Z",
  "response": "normal",
  "note": "Pemberian pagi"
}
```

Header Idempotency-Key: unique client UUID. Server mengembalikan event_id, status, stock_movement_id, journal_id, qty_remaining, actual_cost (hanya role berhak melihat nilai biaya). Jika key sama dan payload sama, return existing; payload berbeda 409. Kurang stok/closed cycle/period locked -> 409 dengan code spesifik. Invalid input -> 422; permission -> 403; tidak ada -> 404 tanpa membocorkan tenant. Simpan draft offline (P1) dengan key; submit ulang saat online, jangan anggap posted sebelum acknowledgment.

# 10. Security, reliability dan non-functional requirements

- RLS deny-by-default untuk semua tabel bisnis, policy check membership farm_id dan role. Operator tidak boleh membaca kolom biaya melalui view/API yang tidak disanitasi; gunakan view/endpoint khusus dan permission database, bukan menyembunyikan UI saja.
- Device token random scoped, server menyimpan hash dan dapat rotate/revoke; tidak menyimpan service_role atau database password di ESP32/frontend. HTTPS dengan validasi sertifikat; credential provisioning tidak dicetak di serial log publik.
- Server-only service credential tersedia hanya pada environment backend yang diperlukan; Edge Functions memvalidasi JWT/device scope meskipun menggunakan privileged client.
- RPC security definer jika diperlukan harus explicit authorize, fixed search_path, execute grant minimal, audit. Semua file private; signed access scope farm. Rate limit ingestion, payload bounds, query time range.
- Backup, restore drill dan monitoring latency/error; dokumentasikan target RPO/RTO sesuai paket infrastruktur terpilih. Retensi histori 12 bulan adalah target kapasitas; buat agregasi untuk histori lama bila disetujui.
- Target UI LCP/initial page <=3 detik pada perangkat/jaringan pengujian memadai; grafik paginated/downsampled, lazy routes, aksesibilitas keyboard, label form dan contrast.
- Near-real-time <=15 detik dengan Wi-Fi/API normal; status stale/offline eksplisit. Uji load empat kolam dahulu, kemudian delapan dengan telemetry rate yang disepakati.
- PWA installable, cache app shell; jangan cache credential/data pribadi melampaui kebutuhan; tampilkan offline, tidak pernah menyebut data lama live. Offline posting bukan P0.
- Log operasi penting, correlation ID, tidak log raw secrets. UTC server; report menggunakan zona waktu farm. Pemisahan dev/staging/prod, migrations versioned, seed hanya demo non-produksi.

# 11. UI/UX design system

**Direction:** minimalis modern, tegas, profesional, anti-AI slop. Fokus data dan tugas operasional; bukan landing page marketing.

| Design token | Nilai awal |
|---|---|
| Primary | #142C3D navy |
| Accent | #2563EB blue |
| Background | #F8FAFC |
| Surface | #FFFFFF |
| Text | #0F172A |
| Muted text | #64748B |
| Border | #E2E8F0 |
| Normal / warning / critical | #16A34A / #D97706 / #DC2626 |
| Typography | Inter, tabular numerals untuk angka |
| Radius / spacing | 4–8 px; grid 4, 8, 12, 16, 24, 32 px |
| Icons | Lucide, outline satu tone |

Flat cards dengan thin border, gunakan warna status hanya jika bermakna. Hindari gradient, glassmorphism, glow, oversized heading, decorative badges, ilustrasi tidak relevan dan rounded cards berlebihan. Semua status ditunjukkan dengan teks/icon, bukan warna saja.

## 11.1 Layout halaman

| Halaman | Struktur prioritas |
|---|---|
| Dashboard | Header compact + filter; KPI strip; tabel kualitas air; tren produksi; alert & feed activity |
| Live monitoring | Grid/tabel per kolam dengan last update; selector metric dan grafik; offline/error label |
| Detail kolam | Identitas dan dimensi; sensor mapping; chart; cohort aktif; aktivitas |
| Detail siklus | Overview, IoT, Pakan, Produksi, Inventory, Keuangan, Laporan |
| Keuangan siklus | Actual vs forecast, biaya dan revenue, HPP, budget vs actual, ledger drill-down |
| Finance global | Saldo, cashflow, P&L, invoice aging; filter period/farm/cycle |
| Master data | Search, filter active, table, add/edit drawer, archive, export |
| Entry operator | Form mobile-first singkat, unit jelas, confirmation, posted receipt |
| IoT devices | Status, uptime/RSSI, channel map, raw/calibrated sensor, calibration log |

Desktop sidebar 232–256 px dan content responsive; tablet collapsed nav; mobile bottom nav untuk Overview, Monitoring, Operasional, Siklus dan Lainnya. Tabel panjang scroll horizontal atau card list responsif dengan kolom penting tetap terlihat. Modal konfirmasi untuk transaksi posted, archive dan closing. Tidak menggunakan sticky elements yang menutupi form. Empty state berisi tindakan relevan, misalnya Tambah kolam.

## 11.2 Wireframe tekstual

```text
CAKRA SMART FARM                 Farm ▼     Periode ▼  Profil
──────────────────────────────────────────────────────────────
Sidebar       Dashboard
              [Kolam] [Populasi] [Stok pakan] [Siklus aktif]
              Kualitas air terkini       [Filter kolam]
              Kolam    Suhu     pH     TDS     Status   Updated
              K-001    28.4     7.2    385     Normal   8s
              K-002    29.1     7.0    412     Normal   8s
              K-003    27.8     6.2    510     Warning  9s
              ───────────────────────────────────────────────
              Tren biomassa             Alert & aktivitas
              FCR/SR per cycle           Pakan hari ini
              ───────────────────────────────────────────────
              Biaya aktual | Proyeksi laba | Kas farm

Detail Siklus: CTA-001     Hari 35 / target 90      Aktif
[Overview] [IoT] [Pakan] [Produksi] [Keuangan] [Laporan]
[Biaya aktual] [Omzet aktual] [Proyeksi HPP] [Estimasi Laba]
Budget vs Actual        Komposisi biaya
Daftar transaksi        Drill-down jurnal / sumber
```

Data wireframe merupakan simulasi. “Normal” berarti parameter dalam target yang dikonfigurasi, bukan jaminan ikan sehat.

# 12. Development plan untuk Antigravity IDE

Repository disarankan monorepo. Pertahankan PRD ini sebagai source of truth yang versioned; perubahan formula dan aturan posting perlu migration/test.

```text
cakra-smart-farm/
  docs/PRD.md
  apps/web/src/
      routes/ components/ features/ stores/ lib/ types/
  supabase/
      migrations/ functions/ seed.sql/ tests/
  firmware/esp32/
      src/ config.example.h/ test/ README.md
  packages/domain/
      formulas/ validations/ contracts/
  tests/e2e/
  .env.example
  README.md
```

## 12.1 Milestones (estimasi 8 minggu, tergantung kapasitas tim)

| Minggu | Deliverable / gate |
|---|---|
| 1 | Validasi hardware 1 kolam, kalibrasi, scaffold project, auth, schema baseline |
| 2 | Master data, RLS, kolam/siklus, ingestion, mapping sensor, simulasi telemetry |
| 3 | Live dashboard, histori, alerts, ekspansi 2–4 kolam setelah bench test |
| 4 | Stocking, sampling, mortality, transfer, populasi dan formula tests |
| 5 | Inventory MWA, purchase, feeding, treatment, posting journal otomatis |
| 6 | Harvest, sales, HPP, cash/bank, invoices, alokasi cost dan assets |
| 7 | Budget, reports cycle/pond, closing, financial reconciliation, PWA |
| 8 | UAT, security/load test, hardware soak, release staging/prod |

P1 dapat ditunda setelah MVP; jadwal bukan komitmen. Backend dan schema fondasi finance dibangun sejak awal meski layar finance menyusul. Jangan lanjut ke hardware multipond sebelum akurasi sensor tunggal dan power budget lolos. Jangan lanjut closing sebelum ledger reconciliation lulus.

## 12.2 Brief eksekusi untuk coding agent

1. Baca seluruh PRD, buat implementasi berfase dan daftar open questions; jangan menambah fitur di luar scope tanpa persetujuan.
2. Mulai dari migrations, RLS, typed contracts, domain formulas dan seed demo dengan tag simulasi. Buat tests sebelum financial posting.
3. Implementasi UI sesuai design system; data demo hanya dev, production selalu baca DB. Gunakan form validation client **dan** server.
4. Implementasi posting lewat RPC atomic dan idempotency; hindari menyimpan aggregate editable. Uji rollback, concurrency, transfer, partial harvest, reversal.
5. Firmware pilih GPIO/config berdasarkan hasil bench, bukan hardcode asumsi hardware sebagai kebenaran. Buat simulator telemetry sehingga frontend dapat diuji sebelum hardware permanen.
6. Setiap fase wajib report perubahan file, migrations, test results, risiko dan technical debt; jangan simpan secret. Deploy production hanya setelah owner menyetujui UAT.

# 13. Acceptance criteria dan test matrix

| ID | Skenario | Expected result |
|---|---|---|
| AC-01 | Login owner/operator dan cross-farm access | Permission sesuai role; tenant lain 403/404; operator tidak melihat cost |
| AC-02 | Archive SKU yang punya movement | Histori tetap utuh; transaksi baru ditolak |
| AC-03 | Volume bulat diameter 3 m, tinggi 0,8 m | sekitar 5.654,87 L |
| AC-04 | Dua sensor suhu dengan address berbeda | Pembacaan tidak tertukar antar kolam |
| AC-05 | Suhu -127 dan TDS saturasi | Null/error; sensor alert; tidak dianggap abnormal air |
| AC-06 | Retry batch ID sama, lalu batch lama | Tidak duplikat; latest tidak mundur |
| AC-07 | Putus koneksi 90 detik | Device offline; data stale; reconnection/backfill aman |
| AC-08 | pH abnormal 60 s valid | Alert tunggal; cooldown/hysteresis bekerja |
| AC-09 | TDS tanpa baseline | Status unknown; tidak menyimpulkan air buruk |
| AC-10 | 10.000 tebar, 500 mati, ABW 80 g | 9.500, SR 95%, 760 kg; tidak ada populasi negatif |
| AC-11 | 850 kg feed, biomass gain 730 kg | FCR 1,16438; label estimated jika ABW sampling |
| AC-12 | Transfer 1.000 ikan | Asal turun, tujuan naik; farm total sama; biaya pindah |
| AC-13 | Receipt 300 kg Rp4.205.000; use 15 kg | 285 kg, WIP Rp210.250, stok Rp3.994.750 |
| AC-14 | Dua feeding bersamaan melebihi stok | Salah satu ditolak; ledger tidak negatif |
| AC-15 | Duplicate feeding request | Satu movement dan satu jurnal saja |
| AC-16 | Harga referensi pakan berubah | Jurnal dan cost lama tidak berubah |
| AC-17 | Pembelian kredit lalu bayar | Stok naik saat receipt; utang turun saat bayar; tidak double cost |
| AC-18 | Panen parsial 25% biomassa | WIP sesuai alokasi; lot muncul; siklus tetap aktif |
| AC-19 | Penjualan kredit, bayar sebagian | Revenue sekali; piutang turun; kas hanya pembayaran |
| AC-20 | Shared pool Rp1 juta dibagi | Total exact Rp1 juta sesudah rounding |
| AC-21 | Posting depreciation dua kali | Hanya satu posting asset/period |
| AC-22 | Jurnal tidak balance atau RPC gagal | Seluruh operasi di-rollback |
| AC-23 | Siklus 1.250 kg, biaya Rp18,5 jt, omzet Rp25 jt | HPP Rp14.800/kg, laba Rp6,5 jt; margin 26% |
| AC-24 | Tutup siklus masih ada WIP/populasi tak jelas | Close ditolak dengan daftar rekonsiliasi |
| AC-25 | Posting event ke closed period | Ditolak; koreksi via authorized reversal/reopen |
| AC-26 | Stok panen belum terjual saat produksi ditutup | Finance provisional; stok dan COGS tetap benar |
| AC-27 | Export dan report farm/cycle/pond | Total cocok posted ledger, filter benar, tidak leak tenant |
| AC-28 | Mobile 360px dan desktop, jaringan terputus | Form usable, tidak ada overflow utama, offline jelas |
| AC-29 | Realtime 4 kolam berkelanjutan | Target freshness dan history lulus soak test |
| AC-30 | RLS, secrets scan, backup restore | Tidak ada service_role di client; restore berhasil diuji |

## 13.1 Gate hardware

Bench satu kolam: periksa sensor reference/kalibrasi, stabilitas pembacaan, voltage ADC, arus USB peak saat Wi-Fi aktif, pH/TDS interference (terpisah vs bersamaan), dan disconnect test. Tentukan toleransi sesuai spesifikasi sensor dan kebutuhan farm sebelum uji. Multi-kolam: uji mapping address, noise/jarak kabel, power budget, ketahanan enclosure dan 24–72 jam soak monitoring, lalu bandingkan dengan alat referensi. Gagal gate berarti kembali ke desain node lokal/isolasi/regulator yang sesuai, bukan memaksa scale.

## 13.2 Definition of done

- Functional requirements P0 dan test matrix terkait lulus di staging dengan data demo.
- Owner/operator lulus UAT alur tebar -> pemberian pakan -> sampling -> sortir -> panen -> jual -> laporan siklus.
- Financial reconciliation: total debit = kredit, movement = saldo inventory, WIP + hasil panen + COGS reconciled, cash ledger cocok pembayaran, tidak double expense.
- Data error, stale, offline dan alert teruji; perangkat tidak dianggap berpindah kolam tanpa mapping.
- Dokumentasi setup, rollback migration, env.example, provisioning device, calibration SOP, backup restore, dan manual operator tersedia.
- Semua open questions yang memblokir release disepakati owner; tidak ada klaim tingkat akurasi/performa sebelum test aktual.

# 14. Open questions dan risiko

| Keputusan yang perlu diverifikasi | Dampak |
|---|---|
| Jumlah/diameter kolam aktual dan jarak terjauh | Topologi kabel, supply, kapasitas prototype |
| Model pH/TDS, probe continuous immersion, output voltage | Driver, batas ADC, isolasi, kalibrasi |
| GPIO / firmware saat ini, tipe ESP32 dan ADS1115 | Konfigurasi final tanpa mengubah wiring berhasil |
| USB charger, rating regulator, peak current | Power budget dan stabilitas |
| Baseline air tiap kolam, toleransi dan jadwal kalibrasi | Kualitas alert dan data |
| Praktik budidaya, target size, kematian, grading, panen parsial | Standard profiles dan FCR |
| Kebijakan biaya abnormal, alokasi overhead, pajak, penilaian panen | Costing dan laporan final |
| Lokasi stok dan format SKU/pack, akun opening balance | Master data dan migrasi |
| Jumlah operator dan approval workflow | RLS, role permissions |
| Paket Supabase/hosting, retensi, backup dan biaya | Target scale, RPO/RTO |

Risiko utama: drift sensor dan fouling, interferensi listrik, outage, single controller failure, populasi hanya estimasi, perubahan harga pakan, salah posting historical, biaya bersama tidak dialokasi, dan data lintas farm. Mitigasi: sampling referensi rutin, quality flags, local buffer, token scope, reconciliation, approval, immutable journals dan audit.

# 15. Future roadmap

- V2.1: analisis tren dan alert Telegram, optimasi laporan/export, otomasi penyusutan, forecasting lanjutan.
- V2.2: sensor DO dan amonia setelah evaluasi metode dan biaya.
- V3.0: kontrol pompa/aerator/feeder dengan fail-safe, interlock, manual override, pengujian kelistrikan; requirement baru terpisah.
- V4.0: multi-farm SaaS dengan onboarding, billing, device provisioning dan isolasi tenant yang sudah teruji.

---

**Catatan akhir:** PRD ini menggabungkan rancangan sebelumnya dan update Master Data/Finance ke satu dokumen. Angka, wireframe, mapping dan jadwal adalah desain/ilustrasi, bukan hasil pengujian. Implementasi, migrasi dan konfigurasi aktual belum dilakukan. Versi Markdown merupakan sumber utama development; PDF merupakan salinan untuk review.
