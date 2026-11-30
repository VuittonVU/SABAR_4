# Hasil verifikasi paket 30 November 2026

## Pemeriksaan yang dijalankan

- Frontend: npm run lint, lulus tanpa error/warning.
- Frontend: npm run build, lulus.
- Backend: node --check untuk sumber JavaScript, lulus.
- PostgreSQL terpisah: npm test, 9 test/subtest lulus, 0 gagal.
- Migrations seluruhnya diterapkan dua kali pada schema kosong dalam tes, lulus.

## Cakupan tes baru

1. Registrasi mahasiswa dan login berhasil; role Admin dari registrasi publik ditolak; duplikasi ditolak.
2. Mahasiswa sama mengirim dua permintaan paralel ke jadwal dosen berbeda: satu berhasil, satu konflik.
3. Pembatalan antrean lalu mahasiswa lain mengambil slot: nomor tidak bentrok.
4. Tiga puluh pengguna mengirim permintaan bersamaan ke satu slot: satu 201, dua puluh sembilan 409; satu record tersimpan.
5. Admin ditolak dari endpoint riwayat privat.
6. Isi berkas tidak sesuai ekstensi ditolak; upload tanpa id antrean tidak meninggalkan file; unduhan pemilik berhasil, pengguna lain ditolak; versi berlanjut sesudah hapus; kegagalan INSERT metadata yang disuntikkan membersihkan file fisik.
7. Request reset menghasilkan email melalui mock SMTP; token sekali pakai; kata sandi baru bekerja; sesi lama ditolak.

Tes regresi jadwal-notifikasi juga memeriksa kepemilikan, konflik, validasi, status, notifikasi, dan rollback ketika penyimpanan notifikasi gagal. Log forced-test-failure merupakan simulasi yang disengaja, bukan kegagalan hasil tes.

## Batas bukti

Ini verifikasi implementasi dengan database uji, bukan hasil UAT pengguna tim. Bukan bukti semua FR/NFR telah dipenuhi. Konfigurasi Docker/Caddy belum dijalankan karena runtime Docker tidak tersedia di lingkungan pemeriksaan. Email nyata, browser nyata, performa produksi, pemulihan backup dan penggunaan VPS belum diverifikasi.

## Checklist tim berikutnya

- Jalankan alur login > jadwal > ambil antrean > panggil > catatan/lampiran > baca/unduh > notifikasi pada browser.
- Gunakan akun mahasiswa/dosen berbeda untuk mencoba akses silang.
- Coba dokumen PDF/DOC/DOCX nyata, file di atas 20 MB, putus koneksi dan storage tidak dapat ditulis.
- Uji SMTP nyata, token kedaluwarsa dan pengiriman email gagal.
- Uji responsif, keyboard, pembaca layar dan browser target.
- Lakukan backup dan restore DB+berkas pada lingkungan terpisah, bandingkan jumlah dan unduhan.
- Catat hasil aktual, bukti dan temuan di workbook QA. Validasi/UAT diisi setelah benar-benar dilakukan.

## Hotfix halaman berkas

Enam state peta dan satu ref DOM dikembalikan ke nilai awal objek kosong. Tes render DOM baru memuat sesi hasil fetch dan memeriksa input unggah, lulus. Jalankan npm run test:ui --prefix frontend. Lint dan build setelah hotfix lulus. Tidak ada migrasi atau perubahan data untuk hotfix ini.


## Konfirmasi pengujian manual pengguna — 30 November 2026
- Validasi unggahan melebihi batas 20 MB: LULUS, berdasarkan laporan pengguna bahwa berkas berlebih telah dicoba dan berhasil ditolak. Pengujian dilakukan pada lingkungan lokal pengguna; tidak dijalankan langsung oleh asisten.
