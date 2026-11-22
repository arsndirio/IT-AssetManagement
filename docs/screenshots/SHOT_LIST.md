# Shot List — Dokumentasi UI IT Asset Management System

Daftar target tangkapan layar UI untuk dokumentasi maupun catatan rilis. Seluruh rute di bawah ini telah diverifikasi berjalan normal terhadap dataset demo pada viewport desktop `1440x900`; karena keterbatasan tulis ke path host pada tool screenshot otomatis, berkas PNG tidak dibuat secara sintetis dan dapat diambil secara manual mengikuti panduan ini.

## Persiapan Pengambilan Gambar

1. Jalankan PostgreSQL lokal dan isi database demo lokal (pastikan bukan environment produksi):
   ```bash
   pnpm --filter api db:deploy
   pnpm --filter api db:seed:demo:force
   ```
2. Jalankan frontend & backend (`pnpm dev`).
3. Atur jendela browser pada resolusi **`1440x900`** dengan tema light default dan tanpa DevTools panel terbuka.

---

## Daftar Screenshot Target

| No | Nama File | Route URL | Role Login | Kondisi Data & Elemen yang Ditampilkan |
|---|---|---|---|---|
| 1 | `01-login.png` | `/login` | *(belum login)* | Halaman login bersih (split branding panel + form Email/Password) tanpa banner error. |
| 2 | `02-dashboard.png` | `/dashboard` | `ADMIN` (`admin@company.com`) | 4 kartu KPI terisi (`Total Aset: 32`, `Tersedia: 9`, `Sedang Dipakai: 11`, `Maintenance: 4`), Donut chart 6 status, Bar chart per kategori, panel Aktivitas Terbaru, dan widget Garansi Segera Habis. |
| 3 | `03-assets.png` | `/assets` | `ADMIN` | Tabel inventaris terkelompok dengan filter pencarian/status/garansi, StatusBadge 6 warna, dan menu aksi baris. |
| 4 | `04-asset-detail-qr.png` | `/assets/[id]` *(pilih e.g. `AST-2026-010`)* | `ADMIN` | Card detail hero aset, tombol `Download QR PNG` & `Cetak Label`, gambar QR PNG terender jelas, spesifikasi teknis, dan tab riwayat. |
| 5 | `05-warranty.png` | `/warranty` | `ADMIN` | Halaman monitoring garansi menampilkan 4 tab status (`Expiring Soon`, `Expired`, `Active`, `No Warranty`) lengkap dengan hitungan hari tersisa dan tombol `Export Status Ini`. |
| 6 | `06-reports.png` | `/reports` | `ADMIN` | Form filter 6 parameter laporan, pemilih format `CSV` / `XLSX` / `PDF`, pratinjau cakupan 14 kolom, dan tombol Export. |
| 7 | `07-audit-logs.png` | `/audit-logs` | `ADMIN` | Tabel read-only audit log sistem dengan badge aksi (`LOGIN`, `ASSIGN`, `TRANSFER`, `EXPORT_REPORT`, dll.), filter aktor/resource/tanggal, dan tombol `Diff`. |
| 8 | `08-employee-portal.png` | `/employee-portal/my-assets` | `EMPLOYEE` (`karyawan@company.com`) | Tampilan portal karyawan yang menampilkan kartu aset yang sedang ditugaskan (`AST-2026-010` & `AST-2026-011`) beserta tombol `Lapor Kerusakan`. |
