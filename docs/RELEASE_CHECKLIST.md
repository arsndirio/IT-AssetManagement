# Release Checklist — IT Asset Management System (`v1.0.0`)

Daftar periksa langkah manual untuk mempublikasikan artefak rilis ke repository GitHub dengan aman. Seluruh persiapan kode, CI workflow, dokumentasi, dan dataset demo sudah selesai disiapkan di branch `main` lokal.

---

## 1. Verifikasi Pra-Push (Lokal)

- [x] `pnpm lint` bebas error.
- [x] `pnpm typecheck` lolos bersih di `api` dan `web`.
- [x] `pnpm test` (`17` file test, `51` test unit & integrasi terhadap `it_asset_test`) lolos 100%.
- [x] `pnpm build` produksi `api` dan `web` sukses.
- [x] `pnpm --filter api db:verify:invariants` nol pelanggaran.
- [ ] Pastikan `git status` bersih dan tidak ada file `.env`, `.env.local`, `.env.test`, `uploads/` nyata, atau `backups/` yang ikut ter-track (`git ls-files`).

---

## 2. Pengambilan Screenshot Manual (Opsional / Sebelum Rilis Publik)

Pengambilan file PNG ke workspace dari sub-agen browser terhalang pembatasan path sandbox lokal. Bila ingin melampirkan gambar UI pada README atau rilis GitHub:

1. Siapkan database demo (`pnpm --filter api db:seed:demo:force` pada DB development lokal yang aman).
2. Jalankan aplikasi (`pnpm dev`) dan buka `http://localhost:3000`.
3. Ambil tangkapan layar sesuai daftar di [`docs/screenshots/SHOT_LIST.md`](./screenshots/SHOT_LIST.md) pada viewport desktop (`1440x900`).
4. Simpan file PNG di `docs/screenshots/` dan tambahkan tautan markdown di `README.md` dalam commit dokumentasi terpisah bila diinginkan.

---

## 3. Publikasi ke GitHub (Langkah Manual User)

1. **Buat Repository Baru di GitHub** (disarankan berstatus **Private** terlebih dahulu), kosong tanpa README/gitignore otomatis agar riwayat commit lokal tidak konflik.
2. **Hubungkan Remote & Push Branch `main`**:
   ```bash
   git remote add origin https://github.com/<username>/<repo-name>.git
   git branch -M main
   git push -u origin main
   ```
3. **Verifikasi GitHub Actions CI**:
   - Buka tab **Actions** pada repository GitHub Anda.
   - Pastikan workflow **CI** (`.github/workflows/ci.yml`) berjalan otomatis dengan PostgreSQL 14 service dan seluruh langkah (`pnpm install --frozen-lockfile`, `prisma:generate`, `lint`, `typecheck`, `test`, `build`) selesai **hijau**.
4. **Buat Tag Rilis `v1.0.0`**:
   ```bash
   git tag -a v1.0.0 -m "Release v1.0.0 — IT Asset Management System"
   git push origin v1.0.0
   ```
5. **Review Keamanan Sebelum Mengubah Visibility ke Public**:
   - Pastikan tidak ada secret/password produksi pada riwayat commit (`git log -p`).
   - Pastikan konfigurasi branch protection pada `main` (require status check CI) sudah diaktifkan.
   - Bila seluruh pemeriksaan beres, ubah visibility repository ke **Public** (bila diperlukan).
