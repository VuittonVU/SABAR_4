# Perubahan paket integrasi

- Registrasi web terhubung ke API; role publik ditentukan server sebagai Mahasiswa.
- Reset kata sandi via SMTP: token acak 256-bit, hash token di DB, masa berlaku 15 menit, sekali pakai, pembatalan sesi lama.
- Pembatasan percobaan endpoint autentikasi; guard halaman berdasarkan role, penghapusan sesi saat API mengembalikan 401.
- Menu notifikasi Dosen/Admin dan pemuatan halaman notifikasi lama.
- Ringkasan dashboard dosen memakai data API; dashboard mahasiswa polling 15 detik.
- Akses Admin ke riwayat privat diblokir.
- Penguncian antrean per dosen dan mahasiswa mencegah active queue ganda; nomor terbesar tetap memperhitungkan antrean dibatalkan.
- Validasi header dokumen, struktur pusat ZIP DOCX dasar, pembersihan upload tanpa id antrean, counter versi berkas persisten.
- Migrasi runner sekarang juga menjalankan migrasi storage yang sebelumnya terlewat, dan migrasi completion baru.
- Pembersihan lint frontend tanpa mematikan aturan ESLint.
- Express dapat menyajikan hasil build frontend di production; Dockerfile, Compose, Caddy dan backup disediakan.
- Manual pengguna, petunjuk lokal, deployment dan hasil uji terisolasi.

## Yang masih memerlukan lingkungan/pengguna tim

SMTP nyata, VPS/domain/DNS/HTTPS, pengujian browser/perangkat, backup/restore nyata dan UAT belum dilaksanakan. Jangan mengubah status card-card itu menjadi selesai hanya berdasarkan paket ini. Tidak ada perubahan yang dipush ke GitHub atau deployment remote dalam pekerjaan ini.

## Penyempurnaan kartu sesi

Kartu antrean halaman Berkas & Catatan Revisi memakai details/summary native, tertutup saat awal dan dapat dibuka dengan mouse/keyboard. Badge status hanya menampilkan teks tanpa bullet. Tes render, lint dan build lulus setelah perubahan. Untuk memasang perubahan ini cukup ganti frontend/src/pages/mahasiswa/BerkasRevisi.jsx dari ZIP, tidak perlu migrasi.


## Pembatalan antrean — 30 November 2026
- Tombol Batalkan Antrean di dashboard dan Ambil Antrean untuk status Menunggu.
- Modal frontend menggantikan confirm/alert browser; gagal tetap menampilkan pesan dan memungkinkan coba ulang.
- Pembatalan mencatat notifikasi mahasiswa dan dosen dalam transaksi yang sama dengan status dan riwayat.
- Setelah batal, halaman Ambil Antrean memuat ulang kuota; dashboard memuat ulang notifikasi.
- Verifikasi: lint, build, dua uji DOM, dan uji service notifikasi dengan dependency mock lulus. Uji database live pembatalan/notifikasi perlu dijalankan pengguna.

## Modal frontend di seluruh halaman
- Semua penggunaan alert/confirm browser di source frontend diganti modal frontend bersama, termasuk hapus jadwal/berkas/catatan/referensi dan pesan kegagalan.
- Pesan jadwal tidak dapat dihapus menjelaskan riwayat selesai/dibatalkan tetap dipertahankan.
- Lint, build, tiga tes DOM lulus; pemindaian source tidak menemukan alert/confirm/prompt browser.
