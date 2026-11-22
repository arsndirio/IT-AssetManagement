# ANTIGRAVITY CONTEXT — IT Asset Management System

Dokumen konteks internal ini merangkum status akhir seluruh fase implementasi, keputusan arsitektural yang mengikat, perintah verifikasi standar, serta backlog pengembangan opsional pasca-rilis `v1.0.0`.

---

## 1. Status Fase Implementasi (Lengkap & Terverifikasi)

| Fase | Ruang Lingkup | Status |
|---|---|---|
| **0A–0C** | Inisialisasi Git, perbaikan schema drift via migrasi SQL terstruktur, hardening endpoint auth/users/employees, unifikasi komponen UI & pagination | **Selesai** |
| **0D** | Pemisahan operasional `Maintenance` dan perbaikan awal UI konsistensi | **Selesai** |
| **1A** | Domain asset lifecycle state machine, transaksi atomik, penjagaan Invariant 1 (`ASSIGNED`) & Invariant 2 (`UNDER_MAINTENANCE`), FK `asset_transfers` | **Selesai** |
| **1B** | Modul Asset Transfer (`transferAsset` custody / relokasi / kombinasi) beserta UI dan riwayat | **Selesai** |
| **1C** | Modul Maintenance lengkap (`create`, `update`, `complete`, `cancel`, statistik & filter) | **Selesai** |
| **1D** | Akurasi Dashboard berbasis agregasi Prisma `groupBy` (`assetsByStatus` 6 status, `assetsByCategory`) tanpa client-side `useAssets()` | **Selesai** |
| **1E** | Autentikasi modern: JWT access in-memory + opaque refresh token cookie `HttpOnly` (`refresh_sessions` SHA-256) dengan rotasi & reuse detection | **Selesai** |
| **2A** | Audit Log system-wide append-only (`audit_logs`) terintegrasi transaksi mutasi + redaksi key sensitif + halaman `/audit-logs` (`ADMIN`-only) | **Selesai** |
| **2B** | Reporting server-side (`GET /api/reports/assets?format=csv|xlsx|pdf`, max row guard) & penghapusan `xlsx`/`jspdf` dari frontend | **Selesai** |
| **2C** | Auto yearly `assetTag` (`AST-YYYY-NNN`) retry-safe, immutability tag, endpoint QR PNG (`/api/assets/:id/qr.png`), detail aset & cetak label (`/assets/[id]/label`) | **Selesai** |
| **2D** | Derived Warranty Management berbasis tanggal-saja (`EXPIRING_SOON` <=30h, `EXPIRED`, `ACTIVE`, `NO_WARRANTY`), filter backend, `warrantySummary`, dan halaman `/warranty` | **Selesai** |
| **3A** | Infrastruktur test formal Vitest + Supertest (`app.ts` vs `server.ts`, guard DB `'test'`, factory fixtures, 5 unit + 12 integrasi suite = 51 test) | **Selesai** |
| **3B** | Security & hygiene pass: `/api/assets/:id/photo` terautentikasi + path-traversal guard, `CORP: same-origin`, `express-rate-limit` auth routes, standarisasi error ID, hapus `lucide-react`, `SECURITY.md` | **Selesai** |
| **3C** | Dataset demo deterministik (`seed-demo.ts`), skrip cek invariant (`verify-invariants.ts`), `.nvmrc` Node 24, root scripts, CI `.github/workflows/ci.yml`, dokumentasi final & checklist rilis | **Selesai** |

---

## 2. Keputusan Arsitektural & Kontrak Mengikat

1. **Envelope Respons JSON Kanonik**:
   - Seluruh endpoint JSON mengikuti envelope kanonik `AppError` (`success: false, code, message`) atau response helper (`success: true, data, meta?`), dengan pesan user-facing berbahasa Indonesia dan kode error tetap berbahasa Inggris.
   - Pengecualian biner eksplisit (dengan `Cache-Control: no-store` & tanpa ETag basi): `/api/reports/assets`, `/api/assets/:id/qr.png`, dan `/api/assets/:id/photo`.
2. **Prisma Singleton & Guard Database**:
   - Runtime API menggunakan singleton `apps/api/src/prisma/client.ts`.
   - Perubahan skema wajib melalui migrasi Prisma (`migrate deploy` / `migrate dev`), dilarang menggunakan `prisma db push`. Saat ini terdapat **4 file migrasi** di `apps/api/prisma/migrations/`.
   - Suite test wajib menggunakan database terpisah (`DATABASE_URL_TEST`) yang namanya mengandung substring `"test"` (ditegakkan di `tests/helpers/test-env-loader.ts` & `tests/helpers/test-db.ts`).
3. **Invariant Data Inti**:
   - **Invariant 1**: `asset.status === 'ASSIGNED'` ⇔ `asset.assignedToId != null` ⇔ tepat 1 `AssetAssignment` dengan `returnedDate IS NULL` dan `employeeId === asset.assignedToId`.
   - **Invariant 2**: `asset.status === 'UNDER_MAINTENANCE'` ⇔ tepat 1 `MaintenanceRecord` dengan `status === 'IN_PROGRESS'`.
   - Aset yang di-soft-delete (`deletedAt != null`) wajib terlepas dari holder, assignment aktif, dan maintenance `IN_PROGRESS`, serta tidak terekspos pada query operasional maupun export.
4. **Model Keamanan & Sesi**:
   - Tidak ada token di `localStorage`; access token hanya di memori Zustand, refresh token opaque di cookie `HttpOnly; SameSite=Strict; Path=/api/auth`.
   - Foto aset tidak lagi dilayani sebagai static route `/uploads`; seluruh akses gambar melewati `GET /api/assets/:id/photo`.
   - Log audit (`audit_logs`) append-only, ikut transaksi DB, dan melewati `redactSensitive()` secara rekursif.

---

## 3. Perintah Operasional & Verifikasi Standar

```bash
# Install & generate Prisma Client
pnpm install --frozen-lockfile
pnpm --filter api prisma:generate

# Jalankan migrasi & seed minimal / demo kaya (non-production)
pnpm --filter api db:deploy
pnpm --filter api prisma:seed
pnpm --filter api db:seed:demo
pnpm --filter api db:seed:demo:force

# Cek kualitas & pengujian
pnpm --filter api db:verify:invariants
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

---

## 4. Backlog Pengembangan Opsional (Pasca-v1.0.0)

- Integrasi store Redis untuk `express-rate-limit` pada skenario deployment multi-instance.
- Dukungan penyimpanan foto berbasis object storage (S3 / MinIO / GCS) menggantikan disk lokal.
- Pengiriman notifikasi email / webhook terjadwal untuk peringatan garansi `EXPIRING_SOON`.
- Pemindai QR Code kamera berbasis browser langsung dari antarmuka aplikasi.
- Evaluasi izin granular `Role.permissions` bila di kemudian hari dibutuhkan role kustom di luar `ADMIN` / `IT_STAFF` / `EMPLOYEE`.
