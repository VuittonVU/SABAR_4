# SABAR - Paket integrasi 30 November 2026

Paket ini melengkapi ZIP tim tanggal 30 November. Salin isi backend, frontend, docs dan file deployment ke checkout branchVuitton. Pertahankan backend/.env dan folder storage privat yang sudah ada. Jangan menghapus .git. Jangan jalankan scripts/reset_data.js untuk update.

## Menjalankan pada Windows

1. Jalankan Cloudflared seperti sebelumnya, jika database masih memakai tunnel tim.
2. Dari folder proyek:

```powershell
npm ci --prefix backend
npm ci --prefix frontend
node backend/scripts/migrate-jadwal-notifikasi.cjs
npm run dev --prefix backend
```

3. Buka terminal kedua:

```powershell
npm run dev --prefix frontend
```

4. Buka URL Vite yang tercetak. Login dengan akun yang sudah ada. Migrasi tidak menghapus akun maupun antrean tim.

Registrasi publik sekarang hanya membuat Mahasiswa. Untuk akun Dosen/Admin gunakan halaman administrasi, bukan request registrasi publik dengan id_role.

## Pemulihan kata sandi

Tambahkan SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM dan CLIENT_URL pada backend/.env mengikuti contoh. Restart backend. SMTP_FROM harus diizinkan penyedia email. Pengiriman email nyata perlu diverifikasi menggunakan akun tim; uji otomatis hanya menggantikan layanan email dengan penangkap pesan lokal.

Tanpa konfigurasi SMTP, fitur menampilkan kegagalan konfigurasi. Token tidak ditampilkan di halaman atau log server. Token berlaku 15 menit dan hanya sekali pakai; reset membatalkan sesi sebelumnya.

## Sebelum PR

```powershell
npm run lint --prefix frontend
npm run build --prefix frontend
```

Pengujian PostgreSQL: gunakan database uji tersendiri, isi TEST_DATABASE_URL, lalu npm test --prefix backend. Tes baru membuat schema unik dan membersihkannya. Jangan memakai database production untuk pengujian. Tes lama berkas-revisi.test.cjs tidak dipakai npm test karena masih memakai database konfigurasi bila TEST_DATABASE_URL kosong.

Baca docs/release untuk ringkasan perubahan, hasil pengujian, manual pengguna, dan deployment. Konfigurasi Docker/HTTPS disediakan sebagai persiapan; belum dijalankan di VPS. UAT, pengujian lintas browser/perangkat, SMTP nyata, serta backup/restore nyata tetap perlu dilakukan tim.

Hotfix: halaman berkas sudah diperbaiki dan dilengkapi tes render DOM. Jika sebelumnya memakai paket awal, ganti frontend/src/pages/mahasiswa/BerkasRevisi.jsx. Tidak perlu migrasi untuk perbaikan halaman ini. Jika ingin menjalankan tes UI baru, salin juga frontend/package.json, package-lock.json dan tests lalu npm ci --prefix frontend.
