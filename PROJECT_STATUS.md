# Laporan Audit Status Project — IT Asset Management System

**Tanggal Audit:** 2026-11-19  
**Sifat Audit:** Read-Only (berbasis inspeksi langsung terhadap seluruh codebase)  
**Workspace:** `c:\laragon\www\it-asset-management`

---

## 1. Ringkasan Eksekutif

Secara keseluruhan, project **IT Asset Management System** sudah memiliki fondasi monorepo (`apps/api`, `apps/web`, `packages/shared`) yang berjalan dengan implementasi nyata pada fitur inti operasional, meliputi autentikasi JWT dasar, dashboard ringkasan, manajemen aset (CRUD, upload foto, assignment, return, transfer, export Excel/PDF halaman aktif), master data, portal karyawan, serta modul maintenance yang baru dilengkapi backend dan antarmukanya. Estimasi progres penyelesaian project saat ini berada di kisaran **~65%**, dengan dasar penilaian dari 12 fitur rencana: **3 fitur** telah selesai penuh end-to-end (`Dashboard`, `Master Data`, `Asset Assignment`), **7 fitur** berada pada status sebagian karena masih menyisakan celah fungsional atau belum terhubung penuh (`Auth & RBAC` tanpa refresh token & pengecekan izin granular, `Asset Management` tanpa sorting/preview foto/konsistensi kondisi, `Asset Transfer` hanya antar karyawan belum antar lokasi/departemen dan belum tampil di UI riwayat, `Maintenance` tanpa input teknisi/create/edit/detail/cancel, `Asset Lifecycle` belum memiliki workflow `DAMAGED`/`LOST`/`RETIRED`, `Warranty` hanya widget dashboard 30 hari, serta `Reporting` hanya export halaman aktif di `/assets`), sementara **1 fitur** belum berjalan pada tabel intinya (`Audit Log` pada `audit_logs` nol implementasi meski `asset_histories` terisi sebagian) dan **1 fitur** baru terwujud pada string tag tanpa QR (`QR Code / Asset Tag`). Di luar kelengkapan fitur, ditemukan utang teknis signifikan berupa ketidaksinkronan antara `apps/api/prisma/schema.prisma` dan satu-satunya file migrasi SQL, tidak adanya test runner formal, kebocoran field hash password pada respons API `/users` dan `/employees`, serta ketidakaktifan repository Git di workspace.

---

## 2. Tech Stack

### 2.1 Daftar Teknologi (Berdasarkan Manifest & Lockfile)

| Layer | Teknologi | Versi (Manifest / Lockfile) | Bukti (File) |
|---|---|---|---|
| Bahasa & Runtime | TypeScript / Node.js | TS `^5.3.3` (`5.9.3`) API & `^5` (`5.9.3`) Web; Node lokal `v24.18.0` (`.nvmrc` & `engines` **TIDAK DITEMUKAN**) | `apps/api/package.json`, `apps/web/package.json`, `pnpm-lock.yaml` |
| Monorepo / Build Orchestrator | Turborepo | `^2.0.0` (`2.11.5`) | `package.json`, `turbo.json`, `pnpm-lock.yaml` |
| Package Manager | pnpm | `pnpm@8.15.0` | `package.json`, `pnpm-workspace.yaml`, `apps/web/package.json` |
| Framework Backend | Express.js | `^4.18.2` (`4.22.3`) | `apps/api/package.json`, `apps/api/src/app.ts` |
| Framework Frontend | Next.js (App Router) + React | Next `14.0.4`, React `18.3.1`, React DOM `18.3.1` | `apps/web/package.json`, `pnpm-lock.yaml`, `apps/web/src/app/layout.tsx` |
| Database | PostgreSQL | Versi engine di manifest **TIDAK DITEMUKAN** (`README.md` mensyaratkan 14+) | `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/migration_lock.toml` |
| ORM / Query Builder | Prisma (`prisma` & `@prisma/client`) | `^5.7.0` (`5.22.0`) | `apps/api/package.json`, `pnpm-lock.yaml`, `apps/api/src/prisma/client.ts` |
| Autentikasi & Keamanan HTTP | `jsonwebtoken`, `bcrypt`, `helmet`, `cors` | JWT `^9.0.2` (`9.0.3`), bcrypt `^5.1.1`, helmet `^7.1.0` (`7.2.0`), cors `^2.8.5` (`2.8.6`) | `apps/api/package.json`, `apps/api/src/utils/jwt.ts`, `apps/api/src/utils/password.ts`, `apps/api/src/app.ts` |
| State Management & Data Fetching | Zustand, TanStack React Query, Axios | Zustand `^5.0.15`, React Query `^5.104.0`, Axios `^1.20.0` | `apps/web/package.json`, `apps/web/src/stores/auth-store.ts`, `apps/web/src/providers/query-provider.tsx`, `apps/web/src/lib/api.ts` |
| UI & Styling | Ant Design, `@ant-design/nextjs-registry`, Tailwind CSS v4, `@tailwindcss/postcss`, `clsx`, `tailwind-merge` | Antd `^6.6.5`, Registry `^1.3.0`, Tailwind `^4` (`4.3.3`), `clsx ^2.1.1`, `tailwind-merge ^3.7.0` | `apps/web/package.json`, `apps/web/src/app/globals.css`, `apps/web/postcss.config.mjs`, `apps/web/tailwind.config.ts`, `apps/web/src/lib/utils.ts` |
| Validasi | Zod (Backend) + Ant Design Form Rules (Frontend) | Zod `^3.22.4` (`3.25.76`); `react-hook-form` **TIDAK DITEMUKAN** | `apps/api/package.json`, `apps/api/src/middlewares/validation.middleware.ts`, `apps/api/src/validators/*.ts` |
| Testing | Test framework formal **TIDAK DITEMUKAN** (hanya skrip integrasi manual memakai `axios` + `ts-node`) | — | `apps/api/package.json`, `apps/api/tests/critical-asset-flow.test.ts`, `apps/api/test-*.ts` |
| Library Pendukung — Chart | Recharts | `^3.10.1` | `apps/web/package.json`, `apps/web/src/app/(dashboard)/dashboard/page.tsx` |
| Library Pendukung — Export Excel | SheetJS (`xlsx`) | `^0.18.5` | `apps/web/package.json`, `apps/web/src/app/(dashboard)/assets/page.tsx` |
| Library Pendukung — Export PDF | `jspdf` + `jspdf-autotable` | `jspdf ^4.2.1`, `jspdf-autotable ^5.0.8` | `apps/web/package.json`, `apps/web/src/app/(dashboard)/assets/page.tsx` |
| Library Pendukung — Tanggal & Upload & Log | `dayjs`, `multer` (disk lokal), `winston` | `dayjs ^1.11.23`, `multer ^1.4.5-lts.1` (`1.4.5-lts.2`), `winston ^3.11.0` (`3.19.0`) | `apps/web/package.json`, `apps/api/package.json`, `apps/api/src/controllers/asset.controller.ts`, `apps/api/src/utils/logger.ts` |
| Library Pendukung — QR / Queue / Cloud Storage | **TIDAK DITEMUKAN** (`lucide-react ^1.48.0` terpasang di `apps/web/package.json`, tidak terpakai) | — | `apps/web/package.json` |
| Linting | ESLint + `eslint-config-next` | ESLint `^9` (`9.39.5`), `eslint-config-next 16.3.7` | `apps/web/package.json`, `apps/web/eslint.config.mjs` |

### 2.2 Daftar Key Environment Variables (Tanpa Nilai)

* **Root `.env.example`**:
  `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY`, `PORT`, `NODE_ENV`, `UPLOAD_DIR`, `MAX_FILE_SIZE`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_NAME`
* **`apps/api/.env.example`**:
  `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY`, `PORT`, `NODE_ENV`, `CORS_ORIGIN`, `UPLOAD_DIR`, `MAX_FILE_SIZE`
* **`apps/api/.env`** (nama key yang aktif):
  `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY`, `PORT`, `NODE_ENV`, `UPLOAD_DIR`, `MAX_FILE_SIZE`, `FRONTEND_URL` *(Catatan: `apps/api/src/config/env.ts` memvalidasi `FRONTEND_URL`, bukan `CORS_ORIGIN`)*
* **`apps/web/.env.example`**:
  `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_VERSION`
* **`apps/web/.env.local`** (nama key yang aktif):
  `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_NAME`

---

## 3. Struktur Project

### 3.1 Pohon Folder Utama (Kedalaman 2–3)

```text
it-asset-management/
├── apps/
│   ├── api/                        # Backend Express.js + TypeScript + Prisma
│   │   ├── prisma/                 # Skema database, migrasi SQL tunggal, seed, script reset password
│   │   ├── scripts/                # Skrip utilitas maintenance & verifikasi DB (ad-hoc)
│   │   ├── src/
│   │   │   ├── config/             # Validasi env dengan Zod (env.ts)
│   │   │   ├── controllers/        # Handler request/response HTTP (8 controller)
│   │   │   ├── middlewares/        # Auth JWT, 2 guard RBAC, validasi Zod
│   │   │   ├── prisma/             # Inisialisasi PrismaClient singleton (client.ts)
│   │   │   ├── repositories/       # Kosong (hanya .gitkeep)
│   │   │   ├── routes/             # Router Express per modul + index.ts
│   │   │   ├── services/           # Business logic & akses Prisma langsung (7 service)
│   │   │   ├── types/              # Deklarasi augmentasi Express Request.user
│   │   │   ├── utils/              # JWT, bcrypt password, Winston logger, response wrapper
│   │   │   ├── validators/         # Skema validasi Zod (5 file validator)
│   │   │   └── app.ts              # Entry point Express, CORS, Helmet, static uploads, error handler
│   │   ├── tests/                  # Skrip integrasi manual critical-asset-flow.test.ts
│   │   ├── logs/                   # File log Winston
│   │   ├── uploads/                # Penyimpanan foto aset lokal (uploads/assets)
│   │   └── test-*.ts               # 4 skrip test integrasi ad-hoc di root apps/api
│   └── web/                        # Frontend Next.js 14 App Router + Ant Design + React Query
│       ├── public/                 # Aset SVG statis
│       └── src/
│           ├── app/                # Halaman & layout App Router ((auth), (dashboard), employee-portal)
│           ├── components/         # ErrorBoundary.tsx
│           ├── hooks/              # Custom React Query hooks (8 file hook)
│           ├── lib/                # Instance Axios + interceptors (api.ts) & cn() (utils.ts)
│           ├── providers/          # QueryProvider (TanStack Query)
│           └── stores/             # Zustand auth store (auth-store.ts)
├── packages/
│   └── shared/                     # Workspace package berisi constants, types, formatters (BELUM TERPAKAI)
│       └── src/                    # constants/, types/, utils/
├── .env.example
├── .npmrc
├── ANTIGRAVITY_CONTEXT.md          # Dokumen panduan internal (masih berstatus 0% / out-of-sync)
├── package.json                    # Script Turborepo root & pnpm@8.15.0
├── pnpm-workspace.yaml
├── README.md
└── turbo.json
```

### 3.2 Pola Arsitektur yang Terlihat

1. **Monorepo Workspace (`Turborepo` + `pnpm-workspace.yaml`)**: Memisahkan `apps/api`, `apps/web`, dan `packages/shared`. Namun berdasarkan pencarian impor di seluruh `apps/api/src` dan `apps/web/src`, `packages/shared` **tidak diimpor oleh aplikasi mana pun** (fungsi seperti `formatCurrency` ditulis ulang inline di `assets/page.tsx` dan `maintenance/page.tsx`).
2. **Backend — Layered Modular (`Routes → Middlewares → Controllers → Services → Prisma`)**: Folder `apps/api/src/repositories/` memang ada (`repositories/.gitkeep`), tetapi kosong; layer `services/` langsung memanggil Prisma (`prisma/client.ts` atau menginstansiasi `new PrismaClient()` lokal di `asset.service.ts`, `dashboard.service.ts`, `maintenance.service.ts`, dan bahkan langsung di `employee-portal.controller.ts` tanpa service layer).
3. **Frontend — Next.js App Router dengan Route Groups & Client-Side State/Query**: Halaman dikelompokkan ke route group `(auth)`, `(dashboard)`, dan segmen `employee-portal`. Seluruh halaman interaktif menggunakan `"use client"` dengan pemisahan layer hooks (`src/hooks/use-*.ts` berbasis TanStack Query) dan global auth state (`src/stores/auth-store.ts` berbasis Zustand + `localStorage`). Layout `(dashboard)/layout.tsx`, `assets/page.tsx`, dan `maintenance/page.tsx` menggunakan inline `React.CSSProperties` karena kendala kompilasi/styling Tailwind v4 pada Next.js 14, sedangkan halaman lain (`dashboard`, `employees`, `employee-portal`, master data) memakai kombinasi Tailwind dan Ant Design `Card`/`Table`.

---

## 4. Skema Database

Sumber: `apps/api/prisma/schema.prisma` dan `apps/api/prisma/migrations/20260929121909_init/migration.sql`.

> **Catatan Kritis Sinkronisasi Skema vs Migrasi:** Hanya terdapat **1 file migrasi** (`20260929121909_init/migration.sql`). Terdapat perbedaan nyata antara `schema.prisma` dan SQL migrasi tersebut:
> - Di `schema.prisma`, tabel `assets` memiliki kolom `assignedToId` (`assigned_to_id`) dan relasi `assignedTo`, namun kolom ini **TIDAK ADA** di `20260929121909_init/migration.sql`.
> - Di `schema.prisma`, `maintenance_records` memiliki `technician String?` (nullable) serta kolom `vendorId` (`vendor_id`) ber-FK ke `vendors`, sedangkan di `migration.sql` kolom `technician` masih `NOT NULL` dan `vendor_id` belum ada. Hal ini mengindikasikan skema pernah diperbarui dengan `prisma db push` tanpa pembuatan file migrasi baru.

### 4.1 Enum (`schema.prisma`)

* `AssetCondition`: `NEW`, `GOOD`, `FAIR`, `POOR`, `DAMAGED`
* `AssetStatus`: `AVAILABLE`, `ASSIGNED`, `UNDER_MAINTENANCE`, `DAMAGED`, `LOST`, `RETIRED`
* `MaintenanceStatus`: `PENDING`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`
* `HistoryActionType`: `CREATED`, `UPDATED`, `ASSIGNED`, `UNASSIGNED`, `TRANSFERRED`, `MAINTENANCE_STARTED`, `MAINTENANCE_COMPLETED`, `STATUS_CHANGED`, `RETIRED`, `RESTORED`

### 4.2 Detail Tabel (`schema.prisma`)

| Nama Tabel (`@@map`) | Model Prisma | Kolom Penting & Tipe | PK & FK | Index / Unique | Relasi Antar Tabel |
|---|---|---|---|---|---|
| `roles` | `Role` | `id` (UUID String), `name` (String), `description` (String?), `permissions` (Json), `created_at`, `updated_at` | PK: `id` | Unique: `name` | 1:N ke `User` |
| `users` | `User` | `id` (UUID String), `email` (String), `password` (String), `full_name` (String), `role_id` (String), `is_active` (Boolean), `last_login_at` (DateTime?) | PK: `id`; FK: `role_id` → `roles.id` (Restrict) | Unique: `email` | N:1 `Role`; 1:1 `Employee`; 1:N `AuditLog` |
| `departments` | `Department` | `id` (UUID String), `name` (String), `description` (String?), `created_at`, `updated_at` | PK: `id` | Unique: `name` | 1:N ke `Employee` |
| `locations` | `Location` | `id` (UUID String), `name` (String), `address` (String?), `created_at`, `updated_at` | PK: `id` | Unique: `name` | 1:N ke `Asset` |
| `asset_categories` | `AssetCategory` | `id` (UUID String), `name` (String), `description` (String?), `created_at`, `updated_at` | PK: `id` | Unique: `name` | 1:N ke `Asset` |
| `brands` | `Brand` | `id` (UUID String), `name` (String), `created_at`, `updated_at` | PK: `id` | Unique: `name` | 1:N ke `Asset` |
| `vendors` | `Vendor` | `id` (UUID String), `name` (String), `contact_info` (Json?), `created_at`, `updated_at` | PK: `id` | Unique: `name` | 1:N ke `Asset`, `MaintenanceRecord` |
| `employees` | `Employee` | `id` (UUID String), `user_id` (String), `employee_code` (String), `department_id` (String), `position` (String?), `phone` (String?) | PK: `id`; FK: `user_id` → `users.id` (Cascade), `department_id` → `departments.id` (Restrict) | Unique: `user_id`, `employee_code` | 1:1 `User`; N:1 `Department`; 1:N `Asset` (`AssetAssignedTo`), `AssetAssignment` |
| `assets` | `Asset` | `id` (UUID String), `asset_tag`, `serial_number`, `category_id`, `brand_id`, `model`, `specifications` (Json?), `purchase_date`, `purchase_price` (Decimal 12,2), `warranty_expiry`, `vendor_id`?, `condition` (`AssetCondition`), `status` (`AssetStatus`), `location_id`, `photo_url`?, `notes`?, `created_by`, `assigned_to_id`?, `deleted_at`? | PK: `id`; FK: `category_id` → `asset_categories.id`, `brand_id` → `brands.id`, `vendor_id` → `vendors.id` (SetNull), `location_id` → `locations.id`, `assigned_to_id` → `employees.id` *(hanya di schema.prisma, belum di migration.sql)* | Unique: `asset_tag`, `serial_number`; Index: `status`, `category_id`, `location_id`, `warranty_expiry` | N:1 `AssetCategory`, `Brand`, `Vendor`, `Location`, `Employee`; 1:N `AssetAssignment`, `AssetTransfer`, `MaintenanceRecord`, `AssetHistory` |
| `asset_assignments` | `AssetAssignment` | `id` (UUID String), `asset_id`, `employee_id`, `assigned_date`, `returned_date`?, `assigned_by`, `notes`?, `created_at` | PK: `id`; FK: `asset_id` → `assets.id`, `employee_id` → `employees.id` | Index: `asset_id`, `employee_id` | N:1 `Asset`, `Employee` |
| `asset_transfers` | `AssetTransfer` | `id` (UUID String), `asset_id`, `from_employee_id`?, `to_employee_id`?, `from_location_id`, `to_location_id`, `transfer_date`, `reason`?, `transferred_by`, `created_at` | PK: `id`; FK: `asset_id` → `assets.id` *(kolom from/to employee & location tanpa FK constraint)* | Index: `asset_id` | N:1 `Asset` |
| `maintenance_records` | `MaintenanceRecord` | `id` (UUID String), `asset_id`, `maintenance_date`, `problem_description`, `action_taken`?, `technician`? *(NOT NULL di migration.sql)*, `vendor_id`? *(tidak ada di migration.sql)*, `cost` (Decimal 12,2)?, `status` (`MaintenanceStatus`), `completion_date`?, `created_by` | PK: `id`; FK: `asset_id` → `assets.id`, `vendor_id` → `vendors.id` *(hanya di schema.prisma)* | Index: `asset_id`, `status` | N:1 `Asset`, `Vendor` |
| `asset_histories` | `AssetHistory` | `id` (UUID String), `asset_id`, `action_type` (`HistoryActionType`), `description`, `changed_by`, `metadata` (Json?), `created_at` | PK: `id`; FK: `asset_id` → `assets.id` | Index: `asset_id`, `action_type` | N:1 `Asset` |
| `audit_logs` | `AuditLog` | `id` (UUID String), `user_id`?, `action`, `resource_type`, `resource_id`?, `old_values` (Json?), `new_values` (Json?), `ip_address`?, `user_agent`?, `created_at` | PK: `id`; FK: `user_id` → `users.id` (SetNull) | Index: `user_id`, `(resource_type, resource_id)`, `action` | N:1 `User` |

### 4.3 Seeder & Data Dummy (`apps/api/prisma/seed.ts`)

`seed.ts` menanamkan data berikut via `upsert`:
- **3 Roles**: `ADMIN`, `IT_STAFF`, `EMPLOYEE`.
- **2 Users** *(bukan 3; akun `IT_STAFF` tidak di-seed)*:
  1. `admin@company.com` (password hash bcrypt untuk `Admin123!`, role `ADMIN`).
  2. `karyawan@company.com` (password hash bcrypt untuk `Karyawan123!`, role `EMPLOYEE`) yang dipasangkan dengan 1 record `Employee` (`EMP-001`, `IT Department`, `Software Engineer`).
- **Master Data**: 5 departments, 5 locations, 8 categories, 10 brands, 5 vendors (dengan `contactInfo` berbentuk JSON `{ phone, email }`).
- **8 Dummy Assets** (`AST-2024-001` s/d `AST-2024-008`): 4 berstatus `AVAILABLE`, 2 berstatus `ASSIGNED` ke `EMP-001` lengkap dengan record `AssetAssignment` aktif, dan 2 berstatus `UNDER_MAINTENANCE` (catatan: kedua aset maintenance ini tidak dibuatkan record `MaintenanceRecord` di `seed.ts`).

### 4.4 Perbandingan dengan Entity Rencana

| Entity Rencana | Status di Skema Aktual | Keterangan / Perbedaan |
|---|---|---|
| `users` | **SUDAH ADA** | Tabel `users` (`User`) sesuai skema. |
| `roles` | **SUDAH ADA** | Tabel `roles` (`Role`) sesuai skema. |
| `assets` | **SUDAH ADA** | Tabel `assets` (`Asset`); memiliki `assigned_to_id` tambahan di `schema.prisma` yang tidak ada di `migration.sql`. |
| `categories` | **ADA TAPI BERBEDA** | Nama tabel di DB adalah `asset_categories` (Model `AssetCategory`), bukan `categories`. |
| `brands` | **SUDAH ADA** | Tabel `brands` (`Brand`). |
| `vendors` | **SUDAH ADA** | Tabel `vendors` (`Vendor`), dilengkapi relasi ke `MaintenanceRecord` di `schema.prisma`. |
| `locations` | **SUDAH ADA** | Tabel `locations` (`Location`). |
| `departments` | **SUDAH ADA** | Tabel `departments` (`Department`). |
| `employees` | **SUDAH ADA** | Tabel `employees` (`Employee`), relasi 1:1 dengan `users`. |
| `asset_assignments` | **SUDAH ADA** | Tabel `asset_assignments` (`AssetAssignment`). |
| `asset_transfers` | **SUDAH ADA** | Tabel `asset_transfers` (`AssetTransfer`), tetapi `from/toEmployeeId` & `from/toLocationId` tidak memiliki constraint FK. |
| `maintenance_records` | **SUDAH ADA** | Tabel `maintenance_records` (`MaintenanceRecord`), terdapat perbedaan kolom `technician` nullable & `vendor_id` antara `schema.prisma` dan `migration.sql`. |
| `asset_histories` | **SUDAH ADA** | Tabel `asset_histories` (`AssetHistory`), baru ditulis oleh operasi transfer dan selesai maintenance. |
| `audit_logs` | **SUDAH ADA** | Tabel `audit_logs` (`AuditLog`) ada di DB, tetapi belum pernah ditulis/dibaca di kode aplikasi. |

---

## 5. Status 12 Fitur

| No | Fitur | Status | Bukti (File / Route) | Yang Masih Kurang |
|---|---|---|---|---|
| 1 | Authentication & RBAC | 🟡 Sebagian | `apps/api/src/routes/auth.routes.ts`, `auth.service.ts`, `middlewares/auth.middleware.ts`, `rbac.middleware.ts`, `role.guard.ts`, `user.routes.ts`, `apps/web/src/app/(auth)/login/page.tsx`, `(dashboard)/layout.tsx`, `(dashboard)/users/page.tsx`, `employee-portal/layout.tsx` | Tidak ada endpoint & mekanisme refresh token meski helper `generateRefreshToken`/`verifyRefreshToken` ada (`jwt.ts`); `Role.permissions` tidak dievaluasi; role `IT_STAFF` tidak di-seed; link "Lupa Password?", "Ingat Saya", "Profil Saya", "Pengaturan" di UI belum berfungsi; `users/page.tsx` meng-hardcode UUID role & tidak punya route guard sisi client untuk `IT_STAFF`; API `GET` aset/dashboard/master-data/maintenance tidak memblokir `EMPLOYEE`. |
| 2 | Dashboard ringkasan | ✅ Selesai | `GET /api/dashboard/stats` (`dashboard.routes.ts`, `dashboard.service.ts`), `apps/web/src/app/(dashboard)/dashboard/page.tsx`, `hooks/use-dashboard.ts` | Chart Pie & Bar di `dashboard/page.tsx` dihitung dari `useAssets()` tanpa parameter (default `limit=10`), sehingga grafik hanya merepresentasikan 10 aset halaman pertama bila total aset > 10; endpoint `/api/dashboard/stats` belum diproteksi `requireRole(['ADMIN', 'IT_STAFF'])`. |
| 3 | Asset Management (CRUD + search/filter/sort/pagination) | 🟡 Sebagian | `apps/api/src/routes/asset.routes.ts`, `asset.controller.ts`, `asset.service.ts`, `apps/web/src/app/(dashboard)/assets/page.tsx`, `hooks/use-assets.ts` | Tidak ada fitur **sorting** (baik di API `asset.service.ts` yang fix `createdAt: 'desc'` maupun kolom tabel UI); field `condition`, `specifications`, dan `notes` tidak ada di form UI; status `DAMAGED` & `LOST` tidak tersedia di UI `/assets`; foto aset yang diupload tidak ditampilkan di tabel/detail; `create`/`update`/`getById` di `asset.service.ts` tidak konsisten memfilter `deletedAt: null`. |
| 4 | Asset Assignment + histori | ✅ Selesai | `POST /api/assets/:id/assign`, `POST /api/assets/:id/return`, `GET /api/assets/:id` (`asset.service.ts`), modal Assign/Return & Tab `Riwayat Assignment` di `assets/page.tsx`, `employee-portal/my-assets/page.tsx` | Tidak menuliskan histori aksi `ASSIGNED`/`UNASSIGNED` ke tabel `asset_histories` atau `audit_logs` (histori hanya tersimpan di `asset_assignments`). |
| 5 | Asset Transfer (antar user/department/lokasi) + histori | 🟡 Sebagian | `POST /api/assets/:id/transfer` (`asset.service.ts` → `transferAsset`, `asset.validator.ts`), modal Transfer di `assets/page.tsx` | Hanya mendukung transfer antar **karyawan** (`newEmployeeId`). Transfer antar lokasi/departemen tidak mengubah `asset.locationId` (`fromLocationId` & `toLocationId` di `AssetTransfer` diisi sama); riwayat `AssetTransfer` & `AssetHistory` belum ditampilkan di UI modal `Riwayat Aset` (`/assets`). |
| 6 | Maintenance records (problem, action, technician, cost) | 🟡 Sebagian | `POST /api/assets/:id/maintenance/start` & `/complete`, `GET /api/maintenance`, `GET /api/maintenance/stats`, `POST /api/maintenance/:id/complete`, `DELETE /api/maintenance/:id`, `POST /api/portal/report-issue`, `apps/web/src/app/(dashboard)/maintenance/page.tsx`, `hooks/use-maintenance.ts` | Field `technician` tidak bisa diinput dari form UI maupun API `startMaintenance`; halaman `/maintenance` belum punya fitur tambah manual, edit, lihat detail modal, maupun card view khusus mobile; dua alur penyelesaian berbeda (`assetService.completeMaintenance` mereset `assignedToId` tanpa `AssetHistory`, sedangkan `maintenanceService.completeMaintenance` mempertahankan `assignedToId` → `ASSIGNED` dan mencatat `AssetHistory`). |
| 7 | Asset Lifecycle (`Available → Assigned → Under Maintenance → Damaged/Lost → Retired`) | 🟡 Sebagian | `AssetStatus` enum (`schema.prisma`), `assignAsset`, `returnAsset`, `startMaintenance`, `completeMaintenance`, `transferAsset`, `updateStatus` (`asset.service.ts`) | Belum ada workflow khusus, guard transisi, atau UI untuk status `DAMAGED`, `LOST`, dan `RETIRED`; `PATCH /api/assets/:id/status` bebas mengubah status apa pun tanpa validasi transisi, tidak membatasi `IT_STAFF` untuk `RETIRED`, serta tidak membersihkan `assignedToId` / `AssetAssignment` aktif. |
| 8 | Warranty Management | 🟡 Sebagian | Kolom `warrantyExpiry` (`schema.prisma`), DatePicker di `assets/page.tsx`, tampilan tanggal di `my-assets/page.tsx`, query 30 hari di `dashboard.service.ts` & widget `Garansi Segera Habis` di `dashboard/page.tsx` | Tidak ada modul/endpoint khusus garansi, tidak ada filter garansi kedaluwarsa/akan habis di tabel aset, kolom garansi tidak tampil di tabel maupun export `/assets`, serta widget dashboard dibatasi 5 item teratas untuk rentang 30 hari. |
| 9 | Master Data (location, department, employee, category, brand, vendor) | ✅ Selesai | `master-data.routes.ts`, `master-data.service.ts`, `employee.routes.ts`, `employee.service.ts`, halaman `/departments`, `/locations`, `/categories`, `/brands`, `/vendors`, `/employees` | Tombol `Tambah` & `Edit` pada halaman master data UI tetap tampil untuk `IT_STAFF` meskipun endpoint mutasi backend memblokir dengan `authorize('ADMIN')` (403); input `contactInfo` vendor di UI mengirim string teks biasa sedangkan `seed.ts` menyimpan objek JSON `{ phone, email }`. |
| 10 | QR Code / Asset Tag | 🟡 Sebagian | Field unik `assetTag` di `Asset`, input manual `assetTag` di `assets/page.tsx`, search berdasarkan `assetTag` | Hanya ada input string manual `Asset Tag`. Generator QR Code, library QR, cetak label QR, auto-generate tag, dan pemindai QR **TIDAK DITEMUKAN**. |
| 11 | Audit Log | ❌ Belum | Model `AuditLog` (`audit_logs`) & `AssetHistory` (`asset_histories`) di `schema.prisma` | `prisma.auditLog` **TIDAK DITEMUKAN** di seluruh `apps/api/src` maupun `apps/web/src`. Tidak ada pencatatan `AuditLog`, tidak ada endpoint API audit log, dan tidak ada halaman UI log aktivitas sistem. |
| 12 | Reporting + export (CSV/Excel/PDF) | 🟡 Sebagian | `handleExportExcel` (`xlsx`) & `handleExportPdf` (`jspdf` + `jspdf-autotable`) di `apps/web/src/app/(dashboard)/assets/page.tsx` | Halaman `apps/web/src/app/(dashboard)/reports/page.tsx` masih stub placeholder (`"Fitur ini sedang dalam pengembangan"`); belum ada export format **CSV**; belum ada endpoint reporting di backend; tombol export di `/assets` hanya mengekspor baris pada halaman pagination aktif saja. |

---

## 6. Daftar Route / API & Halaman

### 6.1 Endpoint Backend (`apps/api/src/app.ts` & `src/routes/`)

| Method | Path | Controller / Handler | Middleware Auth / Role / Validasi |
|---|---|---|---|
| `GET` | `/uploads/*` | `express.static('uploads')` (`app.ts`) | Publik (tanpa autentikasi) |
| `GET` | `/api/health` | Inline handler (`routes/index.ts`) | Publik |
| `POST` | `/api/auth/login` | `loginController` (`auth.controller.ts`) | `validate(loginSchema)` (Publik) |
| `GET` | `/api/auth/me` | `getMeController` (`auth.controller.ts`) | `authenticate` |
| `GET` | `/api/dashboard/stats` | `dashboardController.getStats` (`dashboard.controller.ts`) | `authenticate` *(tanpa guard role)* |
| `GET` | `/api/assets` | `assetController.getAll` (`asset.controller.ts`) | `authenticate` *(tanpa guard role)* |
| `GET` | `/api/assets/:id` | `assetController.getById` (`asset.controller.ts`) | `authenticate` *(tanpa guard role)* |
| `POST` | `/api/assets` | `assetController.create` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `validate(createAssetSchema)` |
| `PUT` | `/api/assets/:id` | `assetController.update` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `validate(updateAssetSchema)` |
| `DELETE` | `/api/assets/:id` | `assetController.remove` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN'])` |
| `POST` | `/api/assets/:id/photo` | `assetController.uploadPhoto` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `upload.single('photo')` |
| `PATCH` | `/api/assets/:id/status` | `assetController.updateStatus` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `validate(updateAssetStatusSchema)` |
| `POST` | `/api/assets/:id/assign` | `assetController.assignAssetHandler` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `validate(assignAssetSchema)` |
| `POST` | `/api/assets/:id/return` | `assetController.returnAssetHandler` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `validate(returnAssetSchema)` |
| `POST` | `/api/assets/:id/maintenance/start` | `assetController.startMaintenance` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `validate(startMaintenanceSchema)` |
| `POST` | `/api/assets/:id/maintenance/complete` | `assetController.completeMaintenance` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `validate(completeMaintenanceSchema)` |
| `POST` | `/api/assets/:id/transfer` | `assetController.transferAssetHandler` (`asset.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])`, `validate(transferAssetSchema)` |
| `GET` | `/api/maintenance` | `maintenanceController.getAll` (`maintenance.controller.ts`) | `authenticate` *(tanpa guard role)* |
| `GET` | `/api/maintenance/stats` | `maintenanceController.getStats` (`maintenance.controller.ts`) | `authenticate` *(tanpa guard role)* |
| `POST` | `/api/maintenance/:id/complete` | `maintenanceController.completeMaintenance` (`maintenance.controller.ts`) | `authenticate`, `requireRole(['ADMIN', 'IT_STAFF'])` *(tanpa `validate`)* |
| `DELETE` | `/api/maintenance/:id` | `maintenanceController.remove` (`maintenance.controller.ts`) | `authenticate`, `requireRole(['ADMIN'])` |
| `GET` | `/api/employees` | `employeeCtrl.getEmployees` (`employee.controller.ts`) | `authenticate` *(tanpa guard role)* |
| `POST` | `/api/employees` | `employeeCtrl.createEmployee` (`employee.controller.ts`) | `authenticate`, `authorize('ADMIN', 'IT_STAFF')`, `validate(createEmployeeSchema)` |
| `PUT` | `/api/employees/:id` | `employeeCtrl.updateEmployee` (`employee.controller.ts`) | `authenticate`, `authorize('ADMIN', 'IT_STAFF')`, `validate(updateEmployeeSchema)` |
| `DELETE` | `/api/employees/:id` | `employeeCtrl.deleteEmployee` (`employee.controller.ts`) | `authenticate`, `authorize('ADMIN')` |
| `GET` | `/api/master-data/departments` | `masterDataCtrl.getDepartments` (`master-data.controller.ts`) | `authenticate` |
| `POST` / `PUT` / `DELETE` | `/api/master-data/departments` & `/:id` | `masterDataCtrl.*Department` | `authenticate`, `authorize('ADMIN')`, `validate(...)` *(POST/PUT)* |
| `GET` | `/api/master-data/locations` | `masterDataCtrl.getLocations` | `authenticate` |
| `POST` / `PUT` / `DELETE` | `/api/master-data/locations` & `/:id` | `masterDataCtrl.*Location` | `authenticate`, `authorize('ADMIN')`, `validate(...)` *(POST/PUT)* |
| `GET` | `/api/master-data/categories` | `masterDataCtrl.getCategories` | `authenticate` |
| `POST` / `PUT` / `DELETE` | `/api/master-data/categories` & `/:id` | `masterDataCtrl.*Category` | `authenticate`, `authorize('ADMIN')`, `validate(...)` *(POST/PUT)* |
| `GET` | `/api/master-data/brands` | `masterDataCtrl.getBrands` | `authenticate` |
| `POST` / `PUT` / `DELETE` | `/api/master-data/brands` & `/:id` | `masterDataCtrl.*Brand` | `authenticate`, `authorize('ADMIN')`, `validate(...)` *(POST/PUT)* |
| `GET` | `/api/master-data/vendors` | `masterDataCtrl.getVendors` | `authenticate` |
| `POST` / `PUT` / `DELETE` | `/api/master-data/vendors` & `/:id` | `masterDataCtrl.*Vendor` | `authenticate`, `authorize('ADMIN')`, `validate(...)` *(POST/PUT)* |
| `GET` | `/api/users` | `userCtrl.getUsers` (`user.controller.ts`) | `authenticate`, `requireRole(['ADMIN'])` |
| `GET` | `/api/users/roles` | `userCtrl.getRoles` (`user.controller.ts`) | `authenticate`, `requireRole(['ADMIN'])` |
| `POST` | `/api/users` | `userCtrl.createUser` (`user.controller.ts`) | `authenticate`, `requireRole(['ADMIN'])`, `validate(createUserSchema)` |
| `PUT` | `/api/users/:id` | `userCtrl.updateUser` (`user.controller.ts`) | `authenticate`, `requireRole(['ADMIN'])`, `validate(updateUserSchema)` |
| `DELETE` | `/api/users/:id` | `userCtrl.deleteUser` (`user.controller.ts`) | `authenticate`, `requireRole(['ADMIN'])` |
| `PATCH` | `/api/users/:id/reset-password` | `userCtrl.resetPassword` (`user.controller.ts`) | `authenticate`, `requireRole(['ADMIN'])`, `validate(resetPasswordSchema)` |
| `GET` | `/api/portal/my-assets` | `getMyAssets` (`employee-portal.controller.ts`) | `authenticate` |
| `POST` | `/api/portal/report-issue` | `reportIssue` (`employee-portal.controller.ts`) | `authenticate` *(cek kepemilikan `assignedToId` di controller; tanpa `validate`)* |

### 6.2 Halaman Frontend (`apps/web/src/app/`)

| Route | File Halaman | Fungsi & Kondisi Aktual | Guard / Akses Layout |
|---|---|---|---|
| `/` | `src/app/page.tsx` | Server redirect langsung ke `/login` | Publik |
| `/login` | `src/app/(auth)/login/page.tsx` | Form login email/password; redirect otomatis per role setelah login | Publik |
| `/dashboard` | `src/app/(dashboard)/dashboard/page.tsx` | 4 kartu KPI, Pie & Bar chart, aksi cepat, aktivitas terbaru, garansi segera habis | Layout `(dashboard)`: redirect jika belum login atau role `EMPLOYEE` |
| `/assets` | `src/app/(dashboard)/assets/page.tsx` | Daftar aset terkelompok per kategori, filter status/search/kategori, pagination, CRUD, upload foto, assign, return, transfer, maintenance, riwayat modal, export Excel/PDF | Layout `(dashboard)` (`ADMIN`, `IT_STAFF`) |
| `/employees` | `src/app/(dashboard)/employees/page.tsx` | CRUD karyawan, pencarian client-side, tombol hapus khusus `ADMIN` | Layout `(dashboard)` (`ADMIN`, `IT_STAFF`) |
| `/departments` | `src/app/(dashboard)/departments/page.tsx` | CRUD Departemen (tombol Hapus khusus `ADMIN`) | Layout `(dashboard)` |
| `/locations` | `src/app/(dashboard)/locations/page.tsx` | CRUD Lokasi (tombol Hapus khusus `ADMIN`) | Layout `(dashboard)` |
| `/categories` | `src/app/(dashboard)/categories/page.tsx` | CRUD Kategori Aset (tombol Hapus khusus `ADMIN`) | Layout `(dashboard)` |
| `/brands` | `src/app/(dashboard)/brands/page.tsx` | CRUD Brand (tombol Hapus khusus `ADMIN`) | Layout `(dashboard)` |
| `/vendors` | `src/app/(dashboard)/vendors/page.tsx` | CRUD Vendor (tombol Hapus khusus `ADMIN`) | Layout `(dashboard)` |
| `/maintenance` | `src/app/(dashboard)/maintenance/page.tsx` | 4 stat cards, tabs status, search, filter tanggal, pagination server-side, modal Selesaikan Maintenance, hapus khusus `ADMIN` | Layout `(dashboard)` |
| `/reports` | `src/app/(dashboard)/reports/page.tsx` | **Placeholder kosong** (`"Fitur ini sedang dalam pengembangan"`) | Layout `(dashboard)` |
| `/users` | `src/app/(dashboard)/users/page.tsx` | CRUD User & Reset Password (menu disembunyikan dari non-ADMIN di sidebar, namun route page tidak memblokir `IT_STAFF`) | Layout `(dashboard)` |
| `/employee-portal/my-assets` | `src/app/employee-portal/my-assets/page.tsx` | Daftar aset yang di-assign ke karyawan login (polling 15 detik) + modal Lapor Kerusakan | Layout `employee-portal`: hanya untuk `EMPLOYEE` |

---

## 7. Business Logic yang Sudah Berjalan

Aturan bisnis aktual yang ditemukan di kode sumber:

1. **Unik & Proteksi Soft-Delete Aset (`apps/api/src/services/asset.service.ts`)**:
   - `create` & `update`: Memeriksa keunikan `serialNumber` dan `assetTag`.
   - `remove`: Berjalan dalam `prisma.$transaction`; menolak penghapusan (error `CONFLICT`) jika `asset.status !== 'AVAILABLE'`, lalu memperbarui `deletedAt = new Date()` dengan kondisi atomik `where: { id, status: 'AVAILABLE' }`.
2. **Validasi & Konkurensi Assignment (`asset.service.ts` — `assignAsset`)**:
   - Memvalidasi keberadaan `employee`.
   - Di dalam `$transaction`, hanya mengizinkan assign jika `asset.status === 'AVAILABLE'` dan `asset.assignedToId === null`.
   - Menggunakan update atomik `tx.asset.updateMany({ where: { id: assetId, status: 'AVAILABLE', assignedToId: null }, ... })`; jika `count === 0` (race condition), melempar `CONFLICT` dan membatalkan transaksi.
   - Otomatis membuat record baru di `assetAssignment`.
3. **Alur Return Aset (`asset.service.ts` — `returnAsset`)**:
   - Di dalam `$transaction`, menolak return jika `asset.status !== 'ASSIGNED'`.
   - Melakukan `updateMany` atomik (`where: { id: assetId, status: 'ASSIGNED' }`) untuk mengubah status ke `AVAILABLE` dan `assignedToId: null`.
   - Menutup record `assetAssignment` aktif (`returnedDate: null`) dengan mengisi `returnedDate = new Date()` dan menggabungkan catatan pengembalian.
4. **Alur Transfer Aset & Pencatatan Histori (`asset.service.ts` — `transferAsset`)**:
   - Di dalam `$transaction`, hanya mengizinkan transfer jika `asset.status === 'ASSIGNED'` dan `asset.assignedToId !== newEmployeeId`, serta karyawan tujuan ada.
   - Menggunakan `updateMany` atomik dengan guard `status: 'ASSIGNED', assignedToId: oldEmployeeId`.
   - Otomatis menutup `assetAssignment` peminjam lama (`[Auto-Return]`), membuat `assetAssignment` baru untuk karyawan tujuan, mencatat `AssetHistory` (`actionType: 'TRANSFERRED'`), dan membuat record `AssetTransfer` (meskipun `fromLocationId`/`toLocationId` masih diisi sama dengan `asset.locationId`).
5. **Alur Maintenance & Penarikan Otomatis (`asset.service.ts`, `maintenance.service.ts`, `employee-portal.controller.ts`)**:
   - **Mulai Maintenance (`asset.service.ts` — `startMaintenance`)**: Di dalam `$transaction`, hanya boleh dimulai bila aset berstatus `AVAILABLE` atau `ASSIGNED`. Status aset diubah menjadi `UNDER_MAINTENANCE` dan `assignedToId` di-null-kan; jika sebelumnya `ASSIGNED`, assignment aktif otomatis ditutup dengan catatan `[Auto-Return]`. Lalu membuat `MaintenanceRecord` berstatus `IN_PROGRESS`.
   - **Pelaporan Karyawan (`employee-portal.controller.ts` — `reportIssue`)**: Memverifikasi kepemilikan via `asset.findFirst({ where: { id: assetId, assignedToId: employee.id } })` (menolak `403` jika bukan peminjamnya), lalu dalam `$transaction` membuat `MaintenanceRecord` (`IN_PROGRESS`) dan mengubah `asset.status` ke `UNDER_MAINTENANCE` (tanpa mengosongkan `assignedToId`).
   - **Penyelesaian Maintenance (terdapat 2 implementasi berbeda)**:
     - Via `/assets/:id/maintenance/complete` (`asset.service.ts` — `completeMaintenance`): Hanya valid jika status aset `UNDER_MAINTENANCE` atau `DAMAGED`, wajib punya record `IN_PROGRESS`, memvalidasi `endDate >= maintenanceDate`, lalu via `$transaction` mengubah `asset.status` ke `'AVAILABLE'` dan mengosongkan `assignedToId: null` tanpa menulis `AssetHistory`.
     - Via `/maintenance/:id/complete` (`maintenance.service.ts` — `completeMaintenance`): Memastikan record ada dan belum `COMPLETED`, lalu via `$transaction` mengubah record ke `COMPLETED`, mengembalikan `asset.status` menjadi `'ASSIGNED'` bila `record.asset.assignedToId` masih terisi atau `'AVAILABLE'` bila kosong, serta mencatat `AssetHistory` (`MAINTENANCE_COMPLETED`).
6. **Pembuatan Akun Otomatis pada Karyawan (`apps/api/src/services/employee.service.ts`)**:
   - `createEmployee`: Memvalidasi keunikan `email` dan `employeeCode`, lalu dalam `$transaction` membuat record `User` ber-role `EMPLOYEE` dengan password default hardcoded (`'Employee123!'`) sekaligus record `Employee`. `deleteEmployee` tidak menghapus record, melainkan menonaktifkan `User.isActive = false`.
7. **Deteksi Garansi Segera Habis (`apps/api/src/services/dashboard.service.ts`)**:
   - Mengambil hingga 5 aset aktif (`deletedAt: null`) yang `warrantyExpiry` berada di antara hari ini (`gte: new Date()`) hingga 30 hari ke depan (`lte: +30 hari`), lalu menghitung `daysLeft`.
8. **Pencatatan `AuditLog`**: **BELUM ADA aturan sama sekali** di kode aplikasi (tabel `audit_logs` kosong implementasi).

---

## 8. Kualitas & Keamanan Dasar

* **Testing**:
  - Tidak ada unit/integration test framework formal (`jest`, `vitest`, `playwright`) maupun script `"test"` di `package.json`.
  - Terdapat 5 skrip pengujian manual berbasis HTTP (`axios`) + `PrismaClient`: `apps/api/tests/critical-asset-flow.test.ts`, `apps/api/test-concurrency.ts`, `apps/api/test-lifecycle.ts`, `apps/api/test-phase3.ts`, `apps/api/test-transfer.ts`.
  - Cara menjalankan: memerlukan database PostgreSQL ter-seed (minimal 2 employee) dan backend berjalan pada `http://localhost:3003`, lalu dieksekusi manual satu per satu (mis. `npx ts-node tests/critical-asset-flow.test.ts`).
* **Validasi Input & Error Handling**:
  - Mayoritas rute mutasi backend memvalidasi `req.body` memakai Zod (`validation.middleware.ts`), namun `POST /api/portal/report-issue`, `POST /api/maintenance/:id/complete`, `createVendorSchema.contactInfo` (`z.any()`), dan query parameter pagination/search tidak memakai validasi Zod.
  - Di `apps/api/src/app.ts`, global error handler menyembunyikan detail pesan error bila `NODE_ENV === 'production'`. Namun sebagian besar controller (`asset.controller.ts`, `user.controller.ts`, `master-data.controller.ts`, `employee.controller.ts`, `auth.controller.ts`) menangani `catch` sendiri dan langsung mengembalikan `error.message` ke client (berisiko membocorkan error Prisma bila terjadi exception tak terduga). Sebaliknya `maintenance.controller.ts` dan `employee-portal.controller.ts` meneruskan error ke `next(error)` dengan pesan berawalan `NOT_FOUND:`/`CONFLICT:` tanpa menyertakan `status`, sehingga mengembalikan HTTP `500` alih-alih `404`/`409`.
* **Pengecekan Otorisasi per Role**:
  - Terdapat dua middleware RBAC yang melakukan hal serupa (`authorize` di `rbac.middleware.ts` dan `requireRole` di `role.guard.ts`).
  - Endpoint `GET /api/dashboard/stats`, `GET /api/assets*`, `GET /api/maintenance*`, `GET /api/employees`, dan `GET /api/master-data/*` hanya menggunakan `authenticate` tanpa pembatasan role (sehingga `EMPLOYEE` bisa membacanya via API langsung). `PATCH /api/assets/:id/status` mengizinkan `IT_STAFF` mengubah status ke `RETIRED`.
* **Password Hashing, Kebocoran Data Sensitif & Proteksi Query**:
  - Password di-hash menggunakan `bcrypt` dengan `SALT_ROUNDS = 10` (`utils/password.ts`).
  - **Temuan Keamanan — Kebocoran Hash Password pada Response API**: `user.service.ts` (`getUsers`, `createUser`, `updateUser`) dan `employee.service.ts` (`getAllEmployees`, `createEmployee`, `updateEmployee`) mengembalikan objek `User` secara utuh tanpa mengecualikan kolom `password`, sehingga hash bcrypt terkirim pada response endpoint `/api/users` dan `/api/employees`.
  - **Proteksi Query**: Seluruh akses database menggunakan Prisma Client API (parameterized queries), tanpa raw SQL unsafe.
* **CORS, Helmet, Upload & Token Auth**:
  - `helmet()` aktif (`app.ts`).
  - `cors()` di `app.ts` meng-hardcode origin `localhost:3000–3003` dengan `credentials: true` (tidak membaca `FRONTEND_URL` ataupun `CORS_ORIGIN`).
  - Upload file (`asset.controller.ts`) membatasi ukuran 5MB dan mimetype `jpg|jpeg|png`, namun direktori `/uploads` disajikan secara statis tanpa autentikasi.
  - JWT access token disimpan di `localStorage` (`stores/auth-store.ts`), bukan cookie `HttpOnly` (tidak membutuhkan token CSRF klasik, namun terpapar jika ada XSS). Refresh token tidak pernah dipakai; endpoint logout backend dan blacklist token tidak ada.
* **README & Dokumentasi Setup**:
  - Tersedia `README.md` di root dan `ANTIGRAVITY_CONTEXT.md`.
  - Ketidaksesuaian faktual pada `README.md`: kredensial default seed yang ditulis di `README.md` (`admin123`, `itstaff@company.com`/`itstaff123`, `employee@company.com`/`employee123`) berbeda dari implementasi nyata `apps/api/prisma/seed.ts` (`admin@company.com`/`Admin123!`, `karyawan@company.com`/`Karyawan123!`, tanpa `IT_STAFF`); `README.md` juga menyebut Ant Design 5 & `CORS_ORIGIN`, padahal terpasang `antd ^6.6.5` dan `env.ts` memakai `FRONTEND_URL`.

---

## 9. TODO, Stub & Utang Teknis

| Lokasi | Temuan | Dampak |
|---|---|---|
| `apps/web/src/app/(dashboard)/reports/page.tsx` | Halaman masih berupa stub `<Empty description="Fitur ini sedang dalam pengembangan" />`. | Modul `/reports` tidak dapat digunakan; link sidebar mengarah ke halaman kosong. |
| `apps/api/prisma/schema.prisma` vs `apps/api/prisma/migrations/20260929121909_init/migration.sql` | Skema Prisma memiliki `assets.assigned_to_id`, `maintenance_records.vendor_id`, dan `technician` nullable yang belum ada di file migrasi SQL. | Menjalankan `prisma migrate deploy` pada database baru akan menghasilkan skema database yang tidak cocok dengan query Prisma Client (error runtime). |
| `apps/api/src/services/asset.service.ts`, `dashboard.service.ts`, `maintenance.service.ts`, `employee-portal.controller.ts` | Menginstansiasi `new PrismaClient()` baru di tiap file alih-alih mengimpor singleton `apps/api/src/prisma/client.ts`. | Membuka banyak connection pool terpisah ke PostgreSQL dan berpotensi memicu kelelahan koneksi. |
| `apps/web/src/app/(dashboard)/users/page.tsx` | `ROLE_OPTIONS` meng-hardcode 3 UUID statis (`4c1531ab-...`, `b41ac1c2-...`, `c9e7cd13-...`) padahal hook `useRoles()` sudah ada di `use-users.ts`; juga tidak ada redirect jika `IT_STAFF` mengakses URL `/users` secara langsung. | Pembuatan user baru di database hasil fresh seed akan gagal FK constraint karena UUID role dibuat acak saat seed. |
| `apps/api/src/services/user.service.ts`, `employee.service.ts` | Query `findMany`/`create`/`update` menyertakan seluruh kolom model `User` termasuk `password`. | Hash bcrypt password user ikut terekspos dalam payload JSON API. |
| `apps/api/src/services/asset.service.ts` vs `maintenance.service.ts` | `assetService.completeMaintenance` mereset `assignedToId = null` & `status = 'AVAILABLE'` tanpa menulis `AssetHistory`; `maintenanceService.completeMaintenance` mempertahankan `assignedToId` (`ASSIGNED`/`AVAILABLE`) & menulis `AssetHistory`. | Perilaku status aset pasca-maintenance berbeda tergantung halaman/endpoint mana yang dipakai (`/assets` vs `/maintenance`). |
| `apps/web/src/app/(dashboard)/dashboard/page.tsx` | PieChart dan BarChart dihitung dari `useAssets()` tanpa argumen (hanya 10 aset halaman pertama). | Visualisasi grafik di Dashboard menjadi tidak akurat apabila jumlah aset melebihi 10. |
| `apps/web/src/app/(dashboard)/assets/page.tsx` | `handleExportExcel` dan `handleExportPdf` hanya mengekspor `assets` pada halaman aktif; `StatusBadge` memuat key `'MAINTENANCE'` padahal enum Prisma adalah `'UNDER_MAINTENANCE'`; form tidak mendukung `DAMAGED`/`LOST`. | Hasil export tidak mencakup seluruh inventaris/hasil filter penuh; status rusak/hilang tidak dapat dikelola lewat UI. |
| `apps/web/src/lib/api.ts`, `apps/api/tests/*`, `apps/api/test-*.ts`, `.env.example` | Fallback API client & seluruh file test hardcoded ke port `3003`, sedangkan `.env.example` memakai `PORT=3001`. | Test script dan fallback URL gagal terhubung bila server dijalankan memakai port `.env.example`. |
| `apps/api/src/utils/jwt.ts`, `validators/auth.validator.ts` | Fungsi `generateRefreshToken`, `verifyRefreshToken`, `decodeToken`, dan `refreshTokenSchema` dibuat tetapi tidak ada endpoint `/auth/refresh`. | Sesi pengguna akan terputus paksa saat access token kedaluwarsa (default 15m). |
| `apps/api/src/middlewares/rbac.middleware.ts` & `role.guard.ts` | Dua middleware otorisasi berbeda dengan fungsi duplikat (`authorize` vs `requireRole`). | Inkonsistensi format pesan error `403` dan pemeliharaan kode ganda. |
| `apps/api/src/repositories/.gitkeep` & `packages/shared/` | Folder `repositories/` kosong; `packages/shared` tidak diimpor di mana pun oleh `api` ataupun `web`. | Layer abstraksi data dan tipe/formatter bersama belum termanfaatkan (`formatCurrency` diduplikasi di komponen UI). |
| `apps/api/src/services/employee.service.ts` | Hardcode password default `'Employee123!'` di line 24 saat membuat karyawan baru; `deleteEmployee` menonaktifkan user (`isActive: false`) tanpa mengecek aset yang sedang dipinjam. | Karyawan baru memiliki password seragam yang mudah ditebak; user nonaktif berpotensi masih memegang aset berstatus `ASSIGNED`. |
| `apps/api/src/controllers/*.ts`, `auth.service.ts` | Banyak `console.log('[DEBUG] ...')` dan emoji log tertinggal di kode controller/service (alih-alih menggunakan `logger` Winston). | Mengotori stdout server dan menyulitkan pengelolaan log terstruktur. |
| `apps/web/src/app/(dashboard)/vendors/page.tsx` | Form mengikat `contactInfo` sebagai teks di `Input.TextArea` dan kolom tabel merender `contactInfo` langsung, sedangkan `seed.ts` mengisi `contactInfo` sebagai JSON `{ phone, email }`. | Berpotensi menyebabkan error React (*Objects are not valid as a React child*) ketika tabel merender data vendor hasil seed. |
| `apps/api/scripts/*.ts` | Terdapat skrip perbaikan manual `fix-maintenance-dates.ts`, `fix-maintenance-sync.ts`, dan `reset-asset-data.ts`. | Mengindikasikan pernah terjadi ketidaksinkronan data historis sebelum guard transaksi ditambahkan. |
| `apps/web/package.json` | `lucide-react` terpasang tanpa dipakai; `@ant-design/icons` dipakai di seluruh UI tanpa tercantum di `dependencies` `apps/web/package.json` (mengandalkan hoisting `.npmrc`). | Ketergantungan implisit pada hoisting pnpm dan paket tidak terpakai dalam bundle/manifest. |
| `ANTIGRAVITY_CONTEXT.md` | Dokumen panduan masih berstatus `Tahap saat ini: 1 - Setup Project`, `Progress: 0%` (2026-09-29), serta menyebut `react-hook-form` & `Prettier` yang tidak ada. | Informasi status dokumentasi internal tidak mencerminkan kondisi kode aktual. |

---

## 10. Aktivitas Git & Kesimpulan

### 10.1 Status Git

Perintah yang dijalankan pada root workspace:

```text
> git status
fatal: not a git repository (or any of the parent directories): .git

> git log --oneline -15
fatal: not a git repository (or any of the parent directories): .git
```

Workspace `c:\laragon\www\it-asset-management` saat ini **tidak diinisialisasi sebagai repository Git** (direktori `.git` tidak ditemukan), sehingga riwayat commit tidak tersedia untuk diaudit.

### 10.2 Kesimpulan Faktual

* **Bagian yang Sudah Solid:**
  - Fondasi monorepo backend Express + Prisma + PostgreSQL dan frontend Next.js + Ant Design + React Query berjalan serta memiliki struktur CRUD yang fungsional.
  - Alur transaksi kritis pada aset (`assignAsset`, `returnAsset`, `transferAsset`, `startMaintenance`, serta `completeMaintenance` di `maintenance.service.ts` dan `reportIssue` di portal karyawan) sudah memakai `prisma.$transaction` dan update kondisional atomik untuk mencegah race condition.
  - Modul Master Data (Department, Location, Category, Brand, Vendor), Employee Management, Employee Portal, Dashboard ringkasan, dan halaman Maintenance sudah terhubung nyata ke endpoint API dan database.
* **Bagian yang Sedang Berjalan / Setengah Jalan:**
  - Autentikasi & RBAC sudah aktif untuk login dan proteksi route utama, namun belum dilengkapi mekanisme refresh token, endpoint `GET` belum dibatasi per role, `users/page.tsx` masih memakai ID role hardcoded, dan password hash masih ikut keluar pada respons `/users` & `/employees`.
  - Manajemen Aset & Transfer berfungsi untuk alur dasar (`AVAILABLE`/`ASSIGNED`/`UNDER_MAINTENANCE`), namun belum memiliki sorting, tampilan foto aset, dukungan penuh status `DAMAGED`/`LOST`/`RETIRED`, transfer lokasi/departemen, maupun tampilan UI riwayat transfer.
  - Skema Prisma dan folder migrasi SQL berada dalam kondisi tidak sinkron, serta pengujian baru berupa skrip `axios` manual yang hardcoded ke port `3003`.
* **Bagian yang Belum Disentuh:**
  - Halaman `/reports` masih berupa placeholder kosong.
  - Pencatatan dan tampilan `AuditLog` (`audit_logs`) belum diimplementasikan sama sekali di kode aplikasi.
  - Generator, cetak label, maupun pemindai QR Code belum ada.
  - Automated test runner (unit/E2E), pemanfaatan `packages/shared`, dan layer `repositories/` belum diimplementasikan.
