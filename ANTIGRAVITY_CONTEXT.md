# IT Asset Management System - Buku Panduan untuk Antigravity

## 🎯 TENTANG PROJECT INI

**Nama:** IT Asset Management System  
**Tujuan:** Project portfolio untuk melamar kerja sebagai Web Developer  
**Tipe:** Aplikasi internal perusahaan untuk mengelola aset IT (laptop, PC, monitor, dll)  
**Single-tenant:** Hanya untuk satu perusahaan (bukan multi-tenant)

---

## 🛠️ TEKNOLOGI YANG WAJIB DIPAKAI

### Backend (Server)
- Node.js + TypeScript
- Express.js (framework)
- Prisma (untuk akses database)
- PostgreSQL (database)
- Zod (validasi input)
- JWT (untuk login)
- bcrypt (untuk enkripsi password)
- multer (upload file)
- winston (logging)
- helmet & cors (security)

### Frontend (Tampilan)
- Next.js 14+ dengan App Router
- TypeScript
- Ant Design (komponen UI)
- Zustand (kelola state)
- React Query / TanStack Query (ambil data dari API)
- Axios (HTTP client)
- React Hook Form + Zod (form handling)
- Recharts (chart/grafik)
- dayjs (handling tanggal)
- TailwindCSS (styling)

### Tools
- Turborepo (monorepo)
- pnpm (package manager)
- ESLint + Prettier (code quality)

**PENTING:** Jangan pakai teknologi lain! Harus persis seperti di atas.

---

## 👥 ROLE PENGGUNA

### 1. Admin
- Bisa lakukan semua hal
- Kelola user
- Kelola master data
- Kelola aset
- Lihat laporan
- Retire (pensiunkan) aset
- Lihat audit log

### 2. IT Staff
- Kelola aset (CRUD)
- Assign/unassign aset
- Transfer aset
- Kelola maintenance
- Lihat laporan
- **TIDAK BISA** kelola user atau retire aset

### 3. Employee
- Lihat aset yang dipakainya saja
- **TIDAK BISA** edit apapun

---

## 📊 DATABASE

### Tabel-tabel utama:
- `roles` - Role pengguna (Admin, IT Staff, Employee)
- `users` - Data login
- `employees` - Data karyawan
- `departments` - Departemen
- `locations` - Lokasi
- `asset_categories` - Kategori aset (Laptop, PC, Monitor, dll)
- `brands` - Merk (Lenovo, Dell, HP, dll)
- `vendors` - Vendor/toko
- `assets` - Data aset (tabel utama)
- `asset_assignments` - Riwayat siapa yang pakai aset
- `asset_transfers` - Riwayat perpindahan aset
- `maintenance_records` - Riwayat maintenance
- `asset_histories` - Riwayat perubahan aset
- `audit_logs` - Log aktivitas sistem

### Status Aset:
- AVAILABLE (tersedia)
- ASSIGNED (dipakai karyawan)
- UNDER_MAINTENANCE (sedang diperbaiki)
- DAMAGED (rusak)
- LOST (hilang)
- RETIRED (dipensiunkan)

### Kondisi Aset:
- NEW (baru)
- GOOD (baik)
- FAIR (cukup)
- POOR (buruk)
- DAMAGED (rusak)

---

## 📋 FITUR YANG HARUS DIBUAT (CHECKLIST)

### Tahap 1: Setup Project
- [ ] Struktur folder monorepo
- [ ] Install dependencies
- [ ] Konfigurasi dasar

### Tahap 2: Database
- [ ] Schema database dengan Prisma
- [ ] Migration
- [ ] Seed data awal (roles, admin user, sample data)

### Tahap 3: Authentication
- [ ] Login/Logout
- [ ] JWT token (access + refresh)
- [ ] RBAC middleware
- [ ] Frontend auth flow

### Tahap 4: User & Master Data
- [ ] CRUD User
- [ ] CRUD Employee
- [ ] CRUD Department
- [ ] CRUD Location
- [ ] CRUD Asset Category
- [ ] CRUD Brand
- [ ] CRUD Vendor

### Tahap 5: Asset Management
- [ ] CRUD Asset
- [ ] List aset dengan filter & search
- [ ] Detail aset
- [ ] Upload foto
- [ ] Riwayat aset

### Tahap 6: Assignment & Transfer
- [ ] Assign aset ke karyawan
- [ ] Unassign (kembalikan) aset
- [ ] Transfer aset antar karyawan
- [ ] Riwayat assignment & transfer

### Tahap 7: Maintenance
- [ ] Catat maintenance
- [ ] Update status maintenance
- [ ] Riwayat maintenance

### Tahap 8: Dashboard & Reports
- [ ] Dashboard dengan statistik
- [ ] Chart (pie, bar)
- [ ] Widget warranty hampir habis
- [ ] Export laporan (CSV, Excel, PDF)

### Tahap 9: Advanced Features
- [ ] QR Code untuk aset
- [ ] Audit log view
- [ ] Alert warranty hampir habis

---

## ⚠️ ATURAN PENTING

### YANG BOLEH:
✅ Pakai TypeScript untuk semua kode  
✅ Ikuti struktur folder yang sudah ditentukan  
✅ Tambah error handling  
✅ Validasi semua input dengan Zod  
✅ Buat audit log untuk aksi penting  
✅ Pakai UUID untuk semua ID  
✅ Soft delete untuk aset (jangan hapus permanen)  
✅ Follow layered architecture di backend  
✅ Follow feature-based organization di frontend  

### YANG TIDAK BOLEH:
❌ Ganti teknologi  
❌ Skip validasi  
❌ Pakai JavaScript biasa (harus TypeScript)  
❌ Bikin kode yang terlalu panjang dalam satu file  
❌ Lupa error handling  
❌ Hardcode nilai (pakai environment variable)  
❌ Skip audit log  
❌ Pakai auto-increment ID (harus UUID)  
❌ Hapus data permanen  
❌ Skip TypeScript types  
❌ Loncat tahap (harus urut)  
❌ Pakai framework lain (Vue, Angular, Laravel, dll)  
❌ Pakai database lain (MySQL, MongoDB, SQLite)  

---

## 📂 STRUKTUR FOLDER

```
it-asset-management/
├── apps/
│   ├── web/              ← Frontend (Next.js)
│   │   ├── src/
│   │   │   ├── app/      ← Pages (App Router)
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── stores/
│   │   │   ├── lib/
│   │   │   └── types/
│   │   └── package.json
│   │
│   └── api/              ← Backend (Express.js)
│       ├── src/
│       │   ├── config/
│       │   ├── controllers/
│       │   ├── services/
│       │   ├── repositories/
│       │   ├── middlewares/
│       │   ├── routes/
│       │   ├── validators/
│       │   ├── utils/
│       │   ├── types/
│       │   └── app.ts
│       ├── prisma/
│       │   └── schema.prisma
│       └── package.json
│
├── packages/
│   └── shared/           ← Types & utils yang dipakai bersama
│       ├── src/
│       │   ├── types/
│       │   ├── constants/
│       │   └── utils/
│       └── package.json
│
├── package.json          ← Root package.json
├── pnpm-workspace.yaml
├── turbo.json
├── .gitignore
├── .env.example
└── ANTIGRAVITY_CONTEXT.md ← File ini
```

---

## 🔄 CARA KERJA ANTIGRAVITY

Setiap kali mulai sesi baru:
1. **BACA FILE INI** sampai selesai
2. Cek tahap mana yang sedang dikerjakan
3. Cek apa yang sudah selesai (lihat checklist)
4. Kerjakan task berikutnya
5. Update checklist setelah selesai
6. Update "STATUS SEKARANG" di bawah

---

## 📍 STATUS SEKARANG

**Tahap saat ini:** 1 - Setup Project  
**Task berikutnya:** Setup struktur folder dan install dependencies  
**Terakhir diupdate:** 2026-09-29  
**Progress:** 0%

---

## 📝 CATATAN PENTING

- Project ini adalah **portfolio**, harus terlihat profesional
- Jangan buat CRUD sederhana, harus ada **business logic** dan **workflow**
- Setiap aksi penting harus tercatat di **audit log**
- Aset tidak boleh dihapus permanen, hanya **soft delete**
- Semua ID harus **UUID**, bukan auto-increment
- Password harus di-**hash** dengan bcrypt
- Semua input harus di-**validate** dengan Zod

---

**Jika Antigravity lupa atau ragu, SELALU baca file ini dulu sebelum mulai kerja.**
