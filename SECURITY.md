# Panduan Keamanan — IT Asset Management System

Dokumen ini merangkum arsitektur kontrol keamanan aplikasi, asumsi deployment produksi, serta panduan penggunaan yang bertanggung jawab.

---

## 1. Model Autentikasi & Manajemen Sesi

- **Access Token In-Memory**: Token JWT berumur pendek (`JWT_ACCESS_EXPIRY`, default `15m`) ditandatangani dengan `JWT_SECRET` (minimal 32 karakter acak kriptografis) dan disimpan **hanya di memori browser** (Zustand store). Tidak ada token autentikasi yang disimpan di `localStorage` atau `sessionStorage` untuk meminimalkan risiko pencurian token via XSS.
- **Refresh Token Cookie (`HttpOnly`)**: Token opaque acak (`48` bytes `crypto.randomBytes`, base64url) dikirim melalui cookie **`HttpOnly`**, **`SameSite=Strict`**, **`Path=/api/auth`** (`Secure` otomatis aktif saat `NODE_ENV=production`). Di database (`refresh_sessions`), hanya hash **SHA-256** (`tokenHash`) yang disimpan — raw token tidak pernah disimpan di DB.
- **Token Rotation & Reuse Detection**: Setiap panggilan `POST /api/auth/refresh` melakukan rotasi atomik di dalam transaksi DB (me-revoke sesi lama dan menerbitkan sesi baru pada `familyId` yang sama). Jika token yang sudah di-revoke dikirim ulang (**token reuse**), seluruh sesi aktif pada `familyId` tersebut otomatis dicabut dan request ditolak `401 AUTH_ERROR`.
- **Asumsi `SameSite=Strict` & Deployment Cross-Domain**:
  - Konfigurasi default `SameSite=Strict` mengasumsikan frontend (`apps/web`) dan backend (`apps/api`) berada pada **site yang sama** (contoh: di balik satu reverse proxy `app.example.com` dengan prefix `/api`, atau sub-domain/port pada `localhost`).
  - Apabila frontend dan backend harus di-host pada domain berbeda (**cross-site**), browser tidak akan mengirim cookie `SameSite=Strict`. Deployment lintas-domain wajib menggunakan **HTTPS** di kedua sisi, menyesuaikan opsi cookie menjadi `SameSite=None; Secure`, serta menetapkan `FRONTEND_URL` ke origin eksplisit yang diizinkan (hindari wildcard).

---

## 2. Rate Limiting Autentikasi & `trust proxy`

- Endpoint publik autentikasi dilindungi `express-rate-limit` per IP dengan header standar (`RateLimit-*`, `Retry-After`), tanpa header legacy `X-RateLimit-*` (`legacyHeaders: false`), dan mengembalikan envelope kanonik JSON HTTP `429` (`code: "RATE_LIMITED"`):
  - `POST /api/auth/login`: `RATE_LIMIT_LOGIN_MAX` (default `10` / `RATE_LIMIT_WINDOW_MS`, default `60000` ms).
  - `POST /api/auth/refresh`: `RATE_LIMIT_REFRESH_MAX` (default `30` / menit).
  - `POST /api/auth/logout`: `RATE_LIMIT_LOGOUT_MAX` (default `60` / menit).
  - Pada `NODE_ENV=test`, limiter dilonggarkan/dilewati agar test suite otomatis tidak terhambat oleh kuota IP loopback (dapat dipaksa aktif melalui flag uji internal).
- **Catatan Deployment (`trust proxy`)**:
  - Saat aplikasi dijalankan di belakang reverse proxy atau load balancer (Nginx, Caddy, Cloudflare, AWS ALB), Express secara default menganggap seluruh request berasal dari IP proxy.
  - Aktifkan jumlah hop proxy tepercaya secara eksplisit di entry server produksi (mis. `app.set('trust proxy', 1)` untuk 1 reverse proxy di depan Node), **jangan** gunakan `trust proxy: true` tanpa batas karena header `X-Forwarded-For` dapat dipalsukan klien untuk mem-bypass rate limit.

---

## 3. Penyajian File Upload Terautentikasi & CORS/CORP

- Penyajian file statis publik (`/uploads`) telah dihapus sepenuhnya dan header `Helmet` dikonfigurasi dengan `Cross-Origin-Resource-Policy: same-origin`.
- Seluruh foto aset dilayani melalui **`GET /api/assets/:id/photo`** yang wajib melewati:
  1. `authenticate` (JWT Bearer valid).
  2. Pemeriksaan otorisasi: `ADMIN` dan `IT_STAFF` dapat mengakses foto semua aset aktif; `EMPLOYEE` hanya diizinkan mengakses foto aset yang saat ini sedang di-assign kepadanya (diverifikasi lewat `employees.userId -> assets.assignedToId`), selain itu ditolak `403 FORBIDDEN`.
  3. Penolakan `404 NOT_FOUND` untuk aset yang telah di-soft-delete (`deletedAt != null`) maupun aset tanpa foto.
  4. Validasi format UUID parameter `:id` serta **guard path-traversal** (`path.relative(uploadRoot, resolvedPath)` wajib berada di dalam `UPLOAD_DIR`, menolak `..`, null byte, dan path absolut) sebelum memanggil `res.sendFile(...)` dengan `Cache-Control: no-store`.
- Di frontend, gambar aset dan QR PNG diambil menggunakan Axios (`Authorization: Bearer` + `responseType: 'blob'`) dan ditampilkan melalui `URL.createObjectURL` dengan pembersihan otomatis `URL.revokeObjectURL`.

---

## 4. Audit Log Append-Only & Redaksi Data Sensitif

- Seluruh aksi kritikal (autentikasi, CRUD pengguna/karyawan/master data/aset, mutasi lifecycle/transfer/maintenance, upload foto, serta export laporan) dicatat ke tabel `audit_logs` yang hanya mengekspos endpoint baca khusus `ADMIN` (`GET /api/audit-logs`, tanpa endpoint mutasi).
- Snapshot `oldValues` dan `newValues` otomatis melewati fungsi `redactSensitive()` untuk menghapus key yang cocok dengan pola `/password|token|secret|hash/i` secara rekursif (termasuk nested object dan array) sehingga password plain, hash bcrypt, maupun secret token tidak pernah tersimpan di log audit.
- Pencatatan audit pada mutasi data berjalan di dalam transaksi Prisma (`tx`) yang sama sehingga jika mutasi gagal atau di-rollback, tidak ada jejak audit palsu yang tersisa.

---

## 5. Manajemen Rahasia, Database & Responsible Use

- **Kredensial & Environment**: Jangan pernah meng-commit `.env`, `.env.test`, `.env.local`, atau folder `backups/` ke repository Git. Gunakan secret manager atau environment variables terpisah per environment dan rotasi `JWT_SECRET` secara berkala.
- **Database Safety**: Suite test menggunakan database terpisah (`DATABASE_URL_TEST` / `it_asset_test`) dan dilindungi guard wajib yang menolak berjalan bila nama database tidak mengandung `"test"`. Seluruh perubahan skema wajib melalui `prisma migrate deploy` (bukan `db push`), dan disarankan membuat `pg_dump` sebelum menjalankan migrasi di environment non-lokal.
- **Responsible Use & Pelaporan Kerentanan**: Pengujian penetrasi atau pemindaian otomatis hanya boleh dilakukan terhadap environment staging/uji yang sah. Jika menemukan potensi celah keamanan, laporkan secara internal kepada pengelola sistem dengan menyertakan langkah reproduksi, endpoint terdampak, dan dampak risiko tanpa mengeksploitasi atau mengakses data pengguna lain di environment produksi.
