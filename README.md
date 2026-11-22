# IT Asset Management System

Sistem manajemen aset TI internal perusahaan berbasis web dalam arsitektur monorepo menggunakan **Next.js (App Router)** pada frontend dan **Express.js + Prisma ORM + PostgreSQL** pada backend. Dirancang untuk melacak siklus hidup aset dari pengadaan, penugasan karyawan, transfer antar pemegang/lokasi, pemeliharaan, monitoring garansi, pelaporan ekspor dokumen, QR labeling, hingga audit trail append-only.

---

## Fitur Utama (12 Modul Terimplementasi)

1. **Autentikasi & Manajemen Sesi Modern**
   - Access token JWT berumur pendek (`15m`) disimpan in-memory (Zustand store; tidak ada token di `localStorage`).
   - Refresh token opaque acak disematkan pada cookie **`HttpOnly; SameSite=Strict; Path=/api/auth`**, hanya hash SHA-256 yang disimpan di tabel `refresh_sessions`, dilengkapi **token rotation atomik** dan **reuse detection** (revoke seluruh `familyId` bila token bekas dipakai ulang).
   - Rate limiting IP pada `/api/auth/login`, `/api/auth/refresh`, dan `/api/auth/logout` dengan header standar `RateLimit-*` dan HTTP `429 RATE_LIMITED`.
2. **Role-Based Access Control (RBAC)**
   - Tiga role aktif (`ADMIN`, `IT_STAFF`, `EMPLOYEE`) ditegakkan di backend melalui `authenticate` + `requireRole` dan guard rute di frontend.
3. **Dashboard Analitik Server-Side**
   - Kartu KPI real-time, grafik Donut (`assetsByStatus` selalu lengkap 6 status) dan Bar (`assetsByCategory` lengkap termasuk kategori bernilai `0`) langsung dari agregasi Prisma `groupBy` (`deletedAt: null`), ringkasan garansi (`warrantySummary`), dan aktivitas terbaru.
4. **Manajemen Aset (CRUD, Soft Delete & Upload Foto Aman)**
   - Pencarian, filter multi-kriteria (`status`, `categoryId`, `warrantyStatus`), sorting, dan pagination server-side.
   - Auto-generate `assetTag` tahunan (`AST-YYYY-NNN`) dengan retry konkurensi `P2002` serta proteksi immutability `assetTag` saat update.
   - Foto aset disimpan di `UPLOAD_DIR` dan disajikan **hanya lewat endpoint terautentikasi** `GET /api/assets/:id/photo` (cek kepemilikan `EMPLOYEE`, `CORP: same-origin`, dan guard path-traversal).
5. **Mesin Lifecycle Aset & Penjagaan Invariant DB**
   - Seluruh transisi status dikendalikan melalui `src/domain/asset-lifecycle.ts` (`assign`, `return`, `transfer`, `maintenance/start`, `maintenance/complete`, `maintenance/cancel`, `mark-damaged`, `mark-lost`, `restore`, terminal `retire` khusus `ADMIN`).
   - Mutasi dijalankan secara atomik (`prisma.$transaction`) menjaga **Invariant 1** (`ASSIGNED ⇔ assignedToId != null ⇔ 1 assignment aktif`) dan **Invariant 2** (`UNDER_MAINTENANCE ⇔ 1 maintenance IN_PROGRESS`).
6. **Assignment & Custodial History**
   - Penugasan (`assign`) dan pengembalian (`return`) atomik dengan penutupan record `AssetAssignment` serta pencatatan `AssetHistory`.
7. **Transfer Aset (Custody & Relokasi Lokasi)**
   - Mendukung pemindahan pemegang (`fromEmployeeId -> toEmployeeId`), relokasi lokasi (`fromLocationId -> toLocationId`), atau kombinasi keduanya sekaligus sambil menutup/membuka assignment secara atomik bila aset berstatus `ASSIGNED`.
8. **Manajemen Maintenance**
   - Memulai maintenance (memutus assignment aktif via pola *detach-at-start*), pembaruan catatan teknisi/vendor/biaya, penyelesaian (`COMPLETED -> AVAILABLE`), serta pembatalan (`CANCELLED -> AVAILABLE`).
9. **Master Data & Manajemen User/Karyawan**
   - CRUD Departemen, Lokasi, Kategori Aset, Brand, Vendor, dan Karyawan (termasuk pembuat password acak sekali tampil) serta manajemen user khusus `ADMIN` tanpa kebocoran field hash password.
10. **Employee Portal (`/employee-portal/my-assets`)**
    - Karyawan dapat memantau perangkat yang sedang ditugaskan kepadanya dan melaporkan kerusakan langsung (`report-issue`) ke antrean maintenance.
11. **QR Code & Halaman Detail / Cetak Label**
    - Generasi PNG QR Code server-side (`GET /api/assets/:id/qr.png` memuat `${APP_PUBLIC_URL}/assets/:id`), tampilan blob terautentikasi pada detail `/assets/[id]`, dan layout label siap cetak `/assets/[id]/label`.
12. **Monitoring Garansi, Reporting Server-Side & Audit Log Append-Only**
    - Status garansi dihitung server berbasis tanggal-saja (`EXPIRING_SOON` 0–30 hari, `EXPIRED`, `ACTIVE`, `NO_WARRANTY`) dengan halaman `/warranty`.
    - Export laporan inventaris 14 kolom dalam format **CSV**, **XLSX** (`exceljs`), dan **PDF** (`pdfkit`) dari backend (`GET /api/reports/assets`) dengan `Cache-Control: no-store`.
    - Audit log system-wide append-only (`audit_logs`) ikut transaksi mutasi + redaksi rekursif field sensitif (`password|token|secret|hash`), dapat ditinjau oleh `ADMIN` melalui `/audit-logs`.

---

## Tech Stack

| Layer | Teknologi | Versi Utama |
|---|---|---|
| Monorepo & Task Runner | Turborepo + pnpm | Turborepo `^2.0.0`, pnpm `8.15.0` |
| Runtime | Node.js | `24` (`.nvmrc`, `engines: >=24 <25`) |
| Backend Framework | Express.js + TypeScript | Express `^4.18.2`, TypeScript `^5.3.3` |
| Database & ORM | PostgreSQL + Prisma ORM | PostgreSQL `14+`, Prisma `^5.7.0` |
| Keamanan & Validasi | `jsonwebtoken`, `bcrypt`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`, `zod` | Zod `^3.22.4` |
| Dokumen, QR & Upload | `exceljs`, `pdfkit`, `qrcode`, `multer`, `winston` | ExcelJS `^4.4.0`, PDFKit `^0.21.0`, QRCode `^1.5.4` |
| Testing Backend | Vitest + Supertest | Vitest `^5.1.1`, Supertest `^7.3.2` |
| Frontend Framework | Next.js (App Router) + React | Next.js `14.0.4`, React `18.3.1` |
| UI, Ikon & Chart | Ant Design + `@ant-design/icons` + Tailwind CSS + Recharts | Antd `^6.6.5`, Tailwind `^4`, Recharts `^3.10.1` |
| State & Data Fetching | TanStack React Query + Zustand + Axios + `dayjs` | React Query `^5.104.0`, Zustand `^5.0.15` |

---

## Arsitektur Singkat

```text
it-asset-management/
├── .github/workflows/ci.yml      # Pipeline CI GitHub Actions (Postgres 14 + Lint + Typecheck + Test + Build)
├── apps/
│   ├── api/                      # Backend Express + Prisma
│   │   ├── prisma/
│   │   │   ├── schema.prisma     # 15 model + 4 migration SQL terverifikasi
│   │   │   ├── seed.ts           # Seed minimal awal (3 role, 3 akun demo, 8 aset)
│   │   │   └── seed-demo.ts      # Dataset demo kaya (>=30 aset, 10 employee, transfer, maintenance, audit)
│   │   ├── scripts/
│   │   │   └── verify-invariants.ts  # Verifikasi konsistensi Invariant 1 & 2, duplikat, dan orphan records
│   │   ├── src/
│   │   │   ├── app.ts            # Konfigurasi Express (Helmet CORP same-origin, CORS, cookie-parser, routes)
│   │   │   ├── server.ts         # Bootstrap HTTP server
│   │   │   ├── config/           # Validasi environment variables dengan Zod (env.ts)
│   │   │   ├── domain/           # Logika murni (asset-lifecycle, warranty, audit-actions)
│   │   │   ├── middlewares/      # Auth JWT, requireRole, Zod validation, rate-limit auth
│   │   │   ├── controllers/      # Adapter HTTP request & envelope respons kanonik
│   │   │   ├── services/         # Logika bisnis & transaksi Prisma
│   │   │   ├── validators/       # Skema input Zod
│   │   │   └── routes/           # Definisi rute API (/api/*)
│   │   └── tests/                # 17 file test (5 unit + 12 integrasi Supertest) terhadap it_asset_test
│   └── web/                      # Frontend Next.js 14 App Router
│       └── src/
│           ├── app/              # (auth)/login, (dashboard)/*, employee-portal/my-assets
│           ├── components/       # AssetQrImage, AssetPhoto, StatusBadge, ErrorBoundary, dll.
│           ├── hooks/            # React Query hooks + blob URL fetcher terautentikasi
│           ├── lib/              # Axios instance + auto-refresh queue interceptor
│           └── stores/           # Zustand in-memory auth store
├── docs/
│   ├── RELEASE_CHECKLIST.md      # Panduan rilis manual pasca-3C
│   └── screenshots/SHOT_LIST.md  # Daftar target tangkapan layar UI
├── .nvmrc                        # Pin runtime Node.js 24
├── SECURITY.md                   # Kontrol keamanan, cookie SameSite, CORP, & audit trail
└── LICENSE                       # Lisensi MIT
```

---

## Prasyarat

- **Node.js**: versi `24` (disarankan menggunakan `nvm use` agar sesuai `.nvmrc`)
- **pnpm**: versi `8.15.0` (`corepack enable` atau `npm install -g pnpm@8.15.0`)
- **PostgreSQL**: versi `14+` berjalan di `localhost:5432` (atau host DB yang dikonfigurasi)

---

## Quick Setup (Lingkungan Lokal Baru)

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Siapkan Environment Variables

Salin file template konfigurasi tanpa memasukkan kredensial nyata ke Git:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Pastikan pada `apps/api/.env`:
- `DATABASE_URL` mengarah ke database pengembangan Anda (mis. `it_asset_db`).
- `DATABASE_URL_TEST` mengarah ke database pengujian terpisah yang mengandung kata **`test`** (mis. `it_asset_test`).
- `JWT_SECRET` diisi string acak minimal 32 karakter (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

### 3. Buat Database, Migrasi, dan Seed Awal

Buat database di PostgreSQL (`it_asset_db`), lalu jalankan:

```bash
pnpm --filter api prisma:generate
pnpm --filter api db:deploy
pnpm --filter api prisma:seed
```

### 4. Jalankan Server Pengembangan

```bash
pnpm dev
```

| Layanan | URL Default | Keterangan |
|---|---|---|
| Frontend Web | `http://localhost:3000` | Next.js App Router |
| Backend API | `http://localhost:3003` | Healthcheck: `GET /api/health` |

---

## Dataset Demo Kaya & Verifikasi Invariant

Untuk kebutuhan demo atau evaluasi dengan **32 aset aktif (+1 contoh soft-delete)**, **10 karyawan lintas 6 departemen**, **seluruh 6 status aset**, **seluruh 4 status garansi**, **6 transfer**, **10 record maintenance**, dan **audit logs sampel bebas data sensitif**:

```bash
# Pada database kosong (ditolak otomatis bila DB sudah terisi atau NODE_ENV=production):
pnpm --filter api db:seed:demo

# Untuk truncate tabel aplikasi CASCADE & reseed ulang saat development:
pnpm --filter api db:seed:demo:force

# Cek konsistensi seluruh invariant database:
pnpm --filter api db:verify:invariants
```

### Kredensial Akun Demo (*Development Seed Only*)

> **Peringatan:** Password di bawah hanya berlaku untuk seed development/demo lokal. Jangan gunakan di environment produksi atau staging terbuka.

| Role | Email | Password | Akses |
|---|---|---|---|
| `ADMIN` | `admin@company.com` | `Admin123!` | Akses penuh semua modul termasuk Users & Audit Log |
| `IT_STAFF` | `itstaff@company.com` | `Itstaff123!` | Operasional aset, assignment, transfer, maintenance, report, QR |
| `EMPLOYEE` | `karyawan@company.com` | `Karyawan123!` | Portal karyawan (`/employee-portal/my-assets`) |

---

## Script Pengujian, Kualitas & Build

| Perintah | Deskripsi |
|---|---|
| `pnpm lint` | Menjalankan ESLint pada aplikasi frontend (`apps/web`) |
| `pnpm typecheck` | Menjalankan `tsc --noEmit` pada backend & frontend |
| `pnpm test` | Menjalankan 17 suite Vitest (`51` unit & integrasi test) pada `apps/api` terhadap database uji `DATABASE_URL_TEST` |
| `pnpm build` | Build produksi backend (`tsc` -> `apps/api/dist`) dan frontend (`next build` -> `apps/web/.next`) |
| `pnpm --filter api db:verify:invariants` | Memeriksa Invariant 1 & 2, duplikat assignment/maintenance aktif, dan record yatim |

> **Catatan Database Test:** Test suite backend dilengkapi guard wajib yang menolak berjalan apabila nama database pada `DATABASE_URL_TEST` / `DATABASE_URL` tidak mengandung substring `"test"`.

---

## Keamanan & Rilis

- Detail arsitektur autentikasi cookie `HttpOnly`, rate limiting, `trust proxy`, endpoint foto terautentikasi, dan redaksi audit log terdokumentasi di [**SECURITY.md**](./SECURITY.md).
- Daftar langkah manual menjelang rilis pertama (`v1.0.0`) tersedia di [**docs/RELEASE_CHECKLIST.md**](./docs/RELEASE_CHECKLIST.md).
- Panduan pengambilan screenshot manual UI tersedia di [**docs/screenshots/SHOT_LIST.md**](./docs/screenshots/SHOT_LIST.md).

---

## Limitasi Aktual (Jujur)

- **Cookie `SameSite=Strict`**: Pengaturan default mengasumsikan frontend dan backend berada pada *same site* (mis. reverse proxy domain yang sama atau `localhost`). Deployment cross-domain memerlukan HTTPS + penyesuaian `SameSite=None; Secure` + konfigurasi origin CORS eksplisit.
- **Store Rate Limiting In-Memory**: `express-rate-limit` memakai memory store bawaan per proses Node; deployment multi-instance disarankan memakai shared store (mis. Redis) serta konfigurasi `trust proxy` eksplisit jika berada di balik reverse proxy.
- **Penyimpanan Foto Disk Lokal**: File upload foto aset disimpan pada filesystem lokal (`UPLOAD_DIR`). Deployment skala multi-container memerlukan shared persistent volume atau migrasi ke object storage (S3/MinIO).
- **RBAC Berbasis Role (`ADMIN` / `IT_STAFF` / `EMPLOYEE`)**: Kolom `Role.permissions` belum digunakan sebagai evaluator permission matrix granular per aksi.
- **Cakupan Garansi & QR**: Belum tersedia pengiriman notifikasi email/webhook otomatis saat garansi akan habis maupun kamera QR scanner built-in di dalam aplikasi web (pemindaian QR menggunakan kamera/scanner eksternal yang membuka URL `/assets/:id`).

---

## Lisensi

Proyek ini dirilis di bawah lisensi [MIT](./LICENSE).
