# Deployment dan pemulihan

## Development dengan database tim

Gunakan petunjuk MULAI-DI-SINI.md. Folder berkas privat berada di backend/storage/private_berkas kecuali STORAGE_REVISI_DIR ditetapkan. Jangan letakkan folder itu di public/frontend/dist. Perubahan ini tidak memakai bucket eksternal; gunakan persistent volume dan backup bila deployment memakai disk server.

## Production baru dengan Docker Compose

Disediakan Dockerfile multi-stage, compose.yaml, dan reverse proxy Caddy. Konfigurasi ini belum diuji pada VPS. Jangan mengarahkannya ke data tim tanpa rencana migrasi.

Prasyarat: Docker Compose, DNS domain mengarah ke VPS, port 80/443 tersedia, SMTP, dan secret acak. Buat .env di root dengan DOMAIN, DB_PASS, JWT_SECRET, JWT_EXPIRE=24h, CLIENT_URL=https://domain-anda dan variabel SMTP dari backend/.env.example. Jangan commit .env.

Jalankan docker compose up --build -d. Database baru diinisialisasi dari fixture skema asli; app menjalankan migrasi saat startup. Berkas dan database memakai volume persisten. Caddy menangani sertifikat HTTPS otomatis jika DNS dan akses port benar.

Untuk admin pertama, jalankan docker compose exec app sh, lalu isi ADMIN_USERNAME, ADMIN_EMAIL dan ADMIN_PASSWORD dalam lingkungan shell dan jalankan node scripts/bootstrap-admin.cjs. Hindari menyimpan password dalam history shell. Skrip menolak jika admin sudah ada, dan tidak mengubah akun lama. Setelah admin ada, buat akun Dosen melalui dashboard. Registrasi mahasiswa dibuka melalui halaman web.

Periksa login, akses silang, unggahan/unduhan, SMTP dan restart container sebelum rilis. Proxy /api Vite hanya untuk development; production menyajikan frontend dan API dari Express di origin sama.

## Backup

Dari root pada server Linux: sh deploy/backup.sh /lokasi-backup/2026-11-30. Skrip menghentikan app sementara, mengambil database.dump dan files.tar.gz, lalu menyalakan kembali app. Jadwalkan pada maintenance window; simpan salinan terenkripsi di luar server. Skrip belum dieksekusi pada VPS.

## Restore pada lingkungan uji terpisah

Siapkan stack uji dengan versi kode yang sama. Hentikan app. Pulihkan database.dump dengan pg_restore ke database kosong di stack uji, lalu ekstrak files.tar.gz ke volume berkas privat. Pastikan kepemilikan file dapat dibaca user node (UID 1000). Jalankan migrasi dan mulai app. Bandingkan jumlah record, nomor versi dan beberapa unduhan, lalu catat hasil. Jangan menguji restore dengan menimpa DB production.

## Batas operasional

Rate limit autentikasi disimpan per proses; deployment multi-replica perlu penyimpanan limiter bersama. SMTP dan DNS harus dikonfigurasi pemilik layanan. UAT dan keputusan rilis tetap memerlukan pengguna tim. Disk lokal adalah penyimpanan privat persisten, bukan implementasi bucket S3/MinIO.
