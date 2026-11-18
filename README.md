# 🖥️ IT Asset Management System

Sistem manajemen aset IT berbasis web untuk perusahaan, dibangun dengan Next.js (frontend) dan Express.js (backend) dalam arsitektur monorepo.

---

## ✨ Fitur Utama

| Fitur | Deskripsi |
|-------|-----------|
| 🔐 Autentikasi & RBAC | Login dengan JWT, 3 role: ADMIN, IT_STAFF, EMPLOYEE |
| 📦 Manajemen Aset | CRUD aset, upload foto, export Excel/PDF |
| 👤 Assignment Aset | Assign/return aset ke karyawan |
| 🔧 Maintenance | Alur maintenance lengkap: lapor → proses → selesai |
| 👨‍💼 Employee Portal | Portal karyawan untuk melihat & melaporkan kerusakan aset |
| 📊 Dashboard | Statistik aset, kondisi, status real-time |
| 📋 Master Data | Manajemen Kategori, Brand, Lokasi, Departemen, Vendor |
| 📑 Reports | Export laporan ke Excel dan PDF |

---

## 🛠️ Tech Stack

### Backend (`apps/api`)
- **Runtime**: Node.js 18+
- **Framework**: Express.js + TypeScript
- **Database**: PostgreSQL 14+ + Prisma ORM
- **Auth**: JWT (Access + Refresh Token)
- **Validation**: Zod
- **Logging**: Winston

### Frontend (`apps/web`)
- **Framework**: Next.js 14 (App Router) + TypeScript
- **UI Library**: Ant Design 5
- **State Management**: Zustand (auth) + TanStack React Query (server state)
- **HTTP Client**: Axios

---

## 📋 Prasyarat

Pastikan sudah terinstall:
- [Node.js](https://nodejs.org/) versi **18 atau lebih tinggi**
- [pnpm](https://pnpm.io/) versi **8 atau lebih tinggi** → `npm install -g pnpm`
- [PostgreSQL](https://www.postgresql.org/) versi **14 atau lebih tinggi**

---

## 🚀 Instalasi & Menjalankan Lokal

### 1. Clone & Install Dependencies

```bash
git clone <repository-url>
cd it-asset-management
pnpm install
```

### 2. Konfigurasi Environment Variables

**Backend:**
```bash
cd apps/api
cp .env.example .env
# Edit .env — isi DATABASE_URL, JWT_SECRET, dll.
```

**Frontend:**
```bash
cd apps/web
cp .env.example .env.local
# Edit .env.local — isi NEXT_PUBLIC_API_URL
```

> Lihat bagian [Environment Variables](#-environment-variables) untuk detail setiap variabel.

### 3. Setup Database

```bash
cd apps/api

# Jalankan migrasi database
npx prisma migrate dev

# Generate Prisma client
npx prisma generate

# Isi data awal (seed): roles, admin user, sample data
npx prisma db seed
```

### 4. Jalankan Development Server

Dari **root project**:
```bash
pnpm dev
```

Atau jalankan terpisah:
```bash
# Terminal 1 - Backend
cd apps/api && pnpm dev

# Terminal 2 - Frontend
cd apps/web && pnpm dev
```

| Layanan | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:3001 |

---

## 🔑 Default Login (Setelah Seed)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@company.com | admin123 |
| IT Staff | itstaff@company.com | itstaff123 |
| Employee | employee@company.com | employee123 |

---

## 🌐 Environment Variables

### Backend (`apps/api/.env`)

| Variabel | Wajib | Deskripsi |
|----------|-------|-----------|
| `DATABASE_URL` | ✅ | Connection string PostgreSQL |
| `JWT_SECRET` | ✅ | Secret key untuk access token (min. 32 karakter) |
| `JWT_REFRESH_SECRET` | ✅ | Secret key untuk refresh token (min. 32 karakter) |
| `JWT_ACCESS_EXPIRY` | ✅ | Masa berlaku access token (contoh: `15m`) |
| `JWT_REFRESH_EXPIRY` | ✅ | Masa berlaku refresh token (contoh: `7d`) |
| `PORT` | ✅ | Port server backend (default: `3001`) |
| `NODE_ENV` | ✅ | Environment: `development` / `production` |
| `CORS_ORIGIN` | ✅ | URL frontend yang diizinkan |
| `UPLOAD_DIR` | ❌ | Direktori upload file (default: `./uploads`) |
| `MAX_FILE_SIZE` | ❌ | Ukuran maksimum file dalam bytes (default: `5242880` = 5MB) |

### Frontend (`apps/web/.env.local`)

| Variabel | Wajib | Deskripsi |
|----------|-------|-----------|
| `NEXT_PUBLIC_API_URL` | ✅ | URL base backend API (contoh: `http://localhost:3001`) |
| `NEXT_PUBLIC_APP_NAME` | ❌ | Nama aplikasi yang ditampilkan di UI |

---

## 📁 Struktur Project

```
it-asset-management/
├── apps/
│   ├── api/                    # Express.js Backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma   # Database schema
│   │   │   └── seed.ts         # Data seed awal
│   │   ├── src/
│   │   │   ├── controllers/    # Request handlers
│   │   │   ├── services/       # Business logic
│   │   │   ├── middlewares/    # Auth, error handling
│   │   │   ├── routes/         # API route definitions
│   │   │   ├── validators/     # Zod validation schemas
│   │   │   └── utils/          # Helper functions
│   │   └── .env.example
│   │
│   └── web/                    # Next.js Frontend
│       ├── src/
│       │   ├── app/
│       │   │   ├── (dashboard)/  # Admin/IT halaman
│       │   │   ├── employee-portal/ # Portal karyawan
│       │   │   └── login/        # Halaman login
│       │   ├── hooks/            # Custom React Query hooks
│       │   ├── stores/           # Zustand state stores
│       │   ├── lib/              # API client, utils
│       │   └── components/       # Shared components
│       └── .env.example
│
├── packages/
│   └── shared/                 # Shared types & utilities
│
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

---

## 🏗️ Build untuk Production

```bash
# Build semua aplikasi sekaligus
pnpm build

# Atau build terpisah
cd apps/api && pnpm build    # Compile TypeScript → dist/
cd apps/web && pnpm build    # Next.js production build → .next/
```

---

## 🧩 Role & Hak Akses

| Fitur | ADMIN | IT_STAFF | EMPLOYEE |
|-------|:-----:|:--------:|:--------:|
| Dashboard & Analytics | ✅ | ✅ | ❌ |
| CRUD Aset | ✅ | ✅ | ❌ |
| **Hapus** Aset/Data | ✅ | ❌ | ❌ |
| Assign/Return Aset | ✅ | ✅ | ❌ |
| Maintenance Aset | ✅ | ✅ | ❌ |
| Master Data | ✅ | ✅ | ❌ |
| Manajemen Users | ✅ | ❌ | ❌ |
| Employee Portal | ❌ | ❌ | ✅ |
| Lapor Kerusakan | ❌ | ❌ | ✅ |

---

## 📜 License

MIT
