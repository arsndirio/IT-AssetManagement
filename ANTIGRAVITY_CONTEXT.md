# IT Asset Management System — Panduan Konteks Teknis

Dokumen ini adalah acuan hidup untuk arsitektur, aturan teknis yang mengikat, dan status pengembangan codebase.

---

## 1. Status Fase Saat Ini

- **Fase selesai:**
  - **Fase 0A**: Inisialisasi Git monorepo, penghentian kebocoran hash password, proteksi endpoint `GET` dengan satu guard `requireRole`, penghapusan UUID role hardcoded di frontend, dan generator password acak sekali tampil untuk karyawan baru.
  - **Fase 0B**: Sinkronisasi skema lewat migration korektif (`20261119040300_sync_schema_drift`), penyatuan singleton `PrismaClient`, konsistensi `seed.ts` (user `IT_STAFF` & record maintenance seed), dan penyatuan logika maintenance di `maintenance.service.ts`.
  - **Fase 0C**: Error handling terpusat (`AppError`, `asyncHandler`, global error handler di `app.ts`), alignment env/CORS/port (`3003`/`3000`), hygiene logging Winston, dan pembaruan dokumentasi.
- **Fase berikutnya:** **Fase 1 — Pengembangan & Penyempurnaan Fitur** (Audit Log, halaman `/reports` + export penuh/CSV, QR Code, mekanisme refresh token, workflow status `DAMAGED`/`LOST`/`RETIRED`, serta automated test suite).
- **Catatan:** `PROJECT_STATUS.md` di root adalah snapshot historis hasil audit read-only 2026-11-19 dan tidak diubah.

---

## 2. Keputusan Arsitektur yang Mengikat

1. **Invariant Kepemilikan Aset (`assets.assigned_to_id`)**:
   - `assignedToId != null` ⟺ `status = ASSIGNED` ⟺ tepat `1` baris `asset_assignments` aktif (`returnedDate = null`).
2. **Maintenance "Detach at Start" (`maintenance.service.ts`)**:
   - `maintenance.service.ts` adalah pemilik tunggal alur `startMaintenance` dan `completeMaintenance`.
   - Semua jalur masuk maintenance (`POST /api/assets/:id/maintenance/start` dan `POST /api/portal/report-issue`) otomatis menutup `asset_assignments` aktif (`[Auto-Return] Maintenance`), mengosongkan `assignedToId = null`, mengubah status aset menjadi `UNDER_MAINTENANCE`, membuat `MaintenanceRecord` berstatus `IN_PROGRESS`, dan mencatat `AssetHistory` (`MAINTENANCE_STARTED`).
   - Penyelesaian maintenance (`completeMaintenance`) memvalidasi `completionDate >= maintenanceDate`, mengubah aset `UNDER_MAINTENANCE` → `AVAILABLE` (`assignedToId = null`), dan mencatat `AssetHistory` (`MAINTENANCE_COMPLETED`). Karyawan harus di-assign ulang setelah perbaikan selesai.
   - `DELETE /api/maintenance/:id` ditolak `409 CONFLICT` bila record masih berstatus `IN_PROGRESS`.
3. **Aturan Perubahan Skema Database**:
   - **DILARANG keras menggunakan `prisma db push`.** Semua perubahan skema wajib melalui `prisma migrate dev` (development) dan `prisma migrate deploy` (staging/production).
4. **Singleton `PrismaClient`**:
   - Seluruh akses database di `apps/api/src` wajib mengimpor instance tunggal dari `apps/api/src/prisma/client.ts`. Dilarang membuat `new PrismaClient()` baru di service atau controller.
5. **Satu Middleware RBAC (`requireRole`)**:
   - Seluruh otorisasi role di backend menggunakan `authenticate` (`middlewares/auth.middleware.ts`) dan `requireRole` (`middlewares/role.guard.ts`).
6. **Error Handling Terpusat & Kontrak Envelope API**:
   - Service/controller melempar `AppError(statusCode, code, message, details?)` dan controller dibungkus `asyncHandler`.
   - Global error handler di `apps/api/src/app.ts` adalah satu-satunya pemilik format response error (`AppError`, `ZodError` → `400`, Prisma `P2002` → `409`, `P2025` → `404`, unknown error → log via Winston + HTTP `500` pesan generik tanpa stack/error mentah ke client).
   - Envelope tetap dipertahankan:
     - Sukses: `{ success: true, data, message?, pagination? }`
     - Error: `{ success: false, error: { code, message, details? } }`
7. **Port Kanonik & CORS**:
   - API: `3003` (`PORT` di `apps/api/.env`), Web: `3000`, `NEXT_PUBLIC_API_URL=http://localhost:3003/api`.
   - CORS di `apps/api/src/app.ts` membaca `env.FRONTEND_URL` (comma-separated, default `http://localhost:3000`) dengan `credentials: true`.

---

## 3. Cara Menjalankan & Memverifikasi

```bash
# 1. Setup & migrasi (dari root)
pnpm install
pnpm --filter api prisma:generate
pnpm --filter api db:deploy
pnpm --filter api prisma:seed

# 2. Jalankan dev server (API: 3003, Web: 3000)
pnpm dev

# 3. Build semua workspace
pnpm build

# 4. Jalankan skrip uji integrasi manual (saat API berjalan)
cd apps/api
API_BASE_URL=http://localhost:3003 npx ts-node tests/critical-asset-flow.test.ts
```

---

## 4. Ringkasan Status 12 Fitur Rencana

| No | Fitur | Kondisi Terkini |
|---|---|---|
| 1 | Authentication & RBAC | Login JWT access token + `requireRole` aktif; **belum ada** refresh token endpoint & evaluasi `Role.permissions`. |
| 2 | Dashboard Ringkasan | KPI, Recharts Pie/Bar, aktivitas terbaru, widget garansi 30 hari; catatan: chart dashboard masih memakai default pagination `useAssets()`. |
| 3 | Asset Management | CRUD, search, filter status/kategori, server pagination, upload foto, soft delete; **belum ada** sorting & preview foto. |
| 4 | Asset Assignment + Histori | Assign & Return atomik + tabel `asset_assignments` + UI riwayat modal. |
| 5 | Asset Transfer + Histori | Transfer antar karyawan atomik + `asset_transfers` + `asset_histories`; **belum ada** transfer lokasi/departemen & UI riwayat transfer. |
| 6 | Maintenance Records | Unified service `maintenance.service.ts`, portal report-issue, halaman `/maintenance` + statistik; belum ada form create/edit/detail manual di `/maintenance`. |
| 7 | Asset Lifecycle | Guard transaksi untuk `AVAILABLE` ↔ `ASSIGNED` ↔ `UNDER_MAINTENANCE`; belum ada workflow khusus `DAMAGED`, `LOST`, `RETIRED`. |
| 8 | Warranty Management | Input `warrantyExpiry` & widget 30 hari di dashboard; belum ada modul/filter garansi khusus. |
| 9 | Master Data & Employees | CRUD lengkap Departments, Locations, Categories, Brands, Vendors, Employees (password acak sekali tampil). |
| 10 | QR Code / Asset Tag | Hanya input string manual `assetTag`; QR generator/scanner belum dibuat. |
| 11 | Audit Log | Tabel `audit_logs` siap di skema, belum ada penulisan maupun UI log aktivitas. |
| 12 | Reporting + Export | Export Excel/PDF halaman aktif tersedia di `/assets`; `/reports` masih placeholder dan export CSV belum ada. |

---

## 5. Langkah Berikutnya (Menuju Fase 1)

1. Lengkapi workflow siklus hidup `DAMAGED`, `LOST`, `RETIRED` (beserta guard penghapusan/pelepasan assignment dan restriksi `RETIRED` khusus `ADMIN`).
2. Implementasikan pencatatan `AuditLog` (`audit_logs`) untuk aksi kritikal dan halaman viewer Audit Log (khusus `ADMIN`).
3. Bangun halaman `/reports` beserta export keseluruhan data terfilter (CSV, Excel, PDF) dan perbaiki agregasi chart dashboard.
4. Implementasikan generator & cetak QR Code untuk `assetTag` serta refresh token flow (`POST /api/auth/refresh` + interceptor Axios).
5. Tambahkan test suite otomatis (unit & integrasi) dan manfaatkan `packages/shared` untuk tipe & formatter bersama.
