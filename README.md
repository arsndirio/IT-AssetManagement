# IT Asset Management System

Sistem manajemen aset IT internal perusahaan berbasis web, dibangun dalam arsitektur monorepo menggunakan Next.js (frontend) dan Express.js + Prisma + PostgreSQL (backend).

---

## Tech Stack

| Layer | Teknologi | Versi Utama |
|---|---|---|
| Monorepo & Package Manager | Turborepo + pnpm | Turborepo `^2.0.0`, pnpm `8.15.0` |
| Backend Runtime & Framework | Node.js + TypeScript + Express.js | Express `^4.18.2`, TypeScript `^5.3.3` |
| Database & ORM | PostgreSQL + Prisma ORM | PostgreSQL `14+`, Prisma `^5.7.0` |
| Autentikasi & Keamanan | JWT (`jsonwebtoken`), `bcrypt`, `helmet`, `cors`, Zod | `zod ^3.22.4` |
| Logging & Upload | Winston + Multer (disk storage lokal) | `winston ^3.11.0`, `multer ^1.4.5-lts.1` |
| Frontend Framework | Next.js (App Router) + React | Next.js `14.0.4`, React `18.3.1` |
| UI & Chart | Ant Design + Tailwind CSS + Recharts | `antd ^6.6.5`, Tailwind `^4`, `recharts ^3.10.1` |
| State & Data Fetching | TanStack React Query + Zustand + Axios | React Query `^5.104.0`, Zustand `^5.0.15` |
| Export Client-Side | SheetJS (`xlsx`), `jspdf`, `jspdf-autotable` | `xlsx ^0.18.5`, `jspdf ^4.2.1` |

---

## Prasyarat

- **Node.js** versi `18+`
- **pnpm** versi `8.15+` (`npm install -g pnpm`)
- **PostgreSQL** versi `14+`

---

## Langkah Setup & Menjalankan Lokal

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Konfigurasi Environment Variables

Salin file contoh konfigurasi pada masing-masing aplikasi:

**Backend (`apps/api/.env`):**
```bash
cp apps/api/.env.example apps/api/.env
```
Sesuaikan nilai `DATABASE_URL`, `JWT_SECRET`, dan `JWT_REFRESH_SECRET` (minimal 32 karakter acak untuk secret JWT).

**Frontend (`apps/web/.env.local`):**
```bash
cp apps/web/.env.example apps/web/.env.local
```
Pastikan `NEXT_PUBLIC_API_URL="http://localhost:3003/api"` mengarah ke port kanonik backend.

### 3. Siapkan Database PostgreSQL

Buat database kosong di PostgreSQL (sesuai nama database di `DATABASE_URL`, misalnya `it_asset_db`):

```sql
CREATE DATABASE it_asset_db;
```

### 4. Generate Prisma Client, Jalankan Migrasi, dan Seed Data Awal

```bash
pnpm --filter api prisma:generate
pnpm --filter api db:deploy
pnpm --filter api prisma:seed
```

> **Catatan:** Untuk pengembangan perubahan skema ke depan, gunakan `pnpm --filter api db:migrate` (`prisma migrate dev`), bukan `prisma db push`.

### 5. Jalankan Development Server

Dari root project:

```bash
pnpm dev
```

Atau jalankan secara terpisah:

```bash
pnpm --filter api dev
pnpm --filter web dev
```

| Layanan | URL Default |
|---|---|
| Frontend (Web) | `http://localhost:3000` |
| Backend (API) | `http://localhost:3003` (`GET /api/health`) |

---

## Kredensial Demo (`Development Seed Only`)

Akun berikut dibuat otomatis oleh `apps/api/prisma/seed.ts` **hanya untuk keperluan development dan pengujian lokal** (ganti password sebelum digunakan di lingkungan selain lokal):

| Role | Email | Password | Akses Utama |
|---|---|---|---|
| `ADMIN` | `admin@company.com` | `Admin123!` | Akses penuh seluruh modul & manajemen user |
| `IT_STAFF` | `itstaff@company.com` | `Itstaff123!` | Manajemen aset, assignment, transfer, maintenance |
| `EMPLOYEE` | `karyawan@company.com` | `Karyawan123!` | Portal karyawan (`/employee-portal/my-assets`) |

> Karyawan baru yang dibuat melalui halaman `/employees` akan mendapatkan password acak sekali tampil (14 karakter) dari sistem.

---

## Environment Variables

### Backend (`apps/api/.env`)

| Variabel | Wajib | Default / Contoh | Deskripsi |
|---|---|---|---|
| `DATABASE_URL` | Ya | `postgresql://postgres:password@localhost:5432/it_asset_db?schema=public` | Connection string PostgreSQL |
| `JWT_SECRET` | Ya | *(min. 32 karakter)* | Secret penandatangan access token |
| `JWT_REFRESH_SECRET` | Ya | *(min. 32 karakter)* | Secret penandatangan refresh token |
| `JWT_ACCESS_EXPIRY` | Tidak | `15m` | Masa berlaku access token |
| `JWT_REFRESH_EXPIRY` | Tidak | `7d` | Masa berlaku refresh token |
| `PORT` | Tidak | `3003` | Port HTTP server backend |
| `NODE_ENV` | Tidak | `development` | `development` \| `production` \| `test` |
| `FRONTEND_URL` | Tidak | `http://localhost:3000` | Daftar origin CORS yang diizinkan (dukung koma untuk lebih dari satu origin) |
| `UPLOAD_DIR` | Tidak | `./uploads` | Direktori penyimpanan upload foto aset |
| `MAX_FILE_SIZE` | Tidak | `5242880` | Batas ukuran file upload dalam bytes (5MB) |

### Frontend (`apps/web/.env.local`)

| Variabel | Wajib | Default / Contoh | Deskripsi |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Tidak | `http://localhost:3003/api` | Base URL backend API |
| `NEXT_PUBLIC_APP_NAME` | Tidak | `IT Asset Management System` | Nama aplikasi |
| `NEXT_PUBLIC_APP_VERSION` | Tidak | `1.0.0` | Versi aplikasi |

---

## Status Fitur Saat Ini (Jujur & Aktual)

| Fitur | Status | Keterangan Aktual |
|---|---|---|
| Autentikasi & RBAC | Berjalan (parsial) | Login JWT access token & role guard `requireRole` aktif untuk `ADMIN`, `IT_STAFF`, `EMPLOYEE`. **Belum ada:** endpoint refresh token & evaluasi granular `Role.permissions`. |
| Dashboard Ringkasan | Berjalan | Statistik status aset, grafik Pie/Bar, aktivitas terbaru, dan daftar garansi habis dalam 30 hari. |
| Manajemen Aset | Berjalan (parsial) | CRUD, search, filter status/kategori, pagination server-side, upload foto, soft delete. **Belum ada:** sorting tabel, preview foto di UI, form `DAMAGED`/`LOST`. |
| Assignment & Return | Berjalan | Assign/return atomik dengan `$transaction` dan riwayat peminjaman. |
| Transfer Aset | Berjalan (parsial) | Transfer antar karyawan tercatat di `asset_transfers` & `asset_histories`. **Belum ada:** transfer lokasi/departemen dan tab riwayat transfer di UI. |
| Manajemen Maintenance | Berjalan | Mulai maintenance (admin & portal lapor kerusakan karyawan dengan pola *detach at start*), selesaikan maintenance (`COMPLETED` → `AVAILABLE`), statistik & filter. |
| Master Data & Employees | Berjalan | CRUD Departemen, Lokasi, Kategori, Brand, Vendor, dan Karyawan (beserta generate password acak sekali tampil). |
| Employee Portal | Berjalan | Karyawan dapat melihat aset yang dipinjam dan melaporkan kerusakan (`/employee-portal/my-assets`). |
| Reporting & Export | Parsial | Export Excel/PDF halaman aktif tersedia di `/assets`. Halaman `/reports` masih berupa placeholder; export CSV belum tersedia. |
| Audit Log Sistem | **Belum tersedia** | Tabel `audit_logs` ada di skema DB, namun pencatatan dan halaman tampilannya belum diimplementasikan. |
| QR Code / Asset Tag | **Belum tersedia** | Hanya input manual string `assetTag`; generator dan scanner QR Code belum ada. |

---

## Hak Akses per Role

| Endpoint / Modul | ADMIN | IT_STAFF | EMPLOYEE |
|---|---|---|---|
| Dashboard (`GET /api/dashboard/stats`) | ✅ | ✅ | ❌ (`403`) |
| Baca Aset & Master Data (`GET`) | ✅ | ✅ | ❌ (`403`) |
| Buat / Edit / Assign / Return / Transfer / Maintenance Aset | ✅ | ✅ | ❌ (`403`) |
| Hapus Aset / Maintenance / Employee / Kelola Master Data (`POST`/`PUT`/`DELETE`) | ✅ | ❌ (`403`) | ❌ (`403`) |
| Manajemen User (`/users`, `/api/users/*`) | ✅ | ❌ (`403`) | ❌ (`403`) |
| Employee Portal (`/api/portal/*`) | ✅ *(via token valid)* | ✅ *(via token valid)* | ✅ |

---

## Build Production

```bash
pnpm build
```

Untuk menjalankan hasil build production:
```bash
pnpm --filter api start
pnpm --filter web start
```

---

## License

MIT
