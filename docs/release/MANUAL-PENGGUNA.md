# Manual pengguna SABAR

## Mahasiswa

Daftar melalui /registrasi dengan nama, NIM, email, dan kata sandi minimal 8 karakter. Pendaftaran tidak otomatis memberi hak Dosen/Admin. Masuk memakai NIM/username atau email. Jika lupa kata sandi, gunakan email terdaftar dan buka tautan pemulihan dalam 15 menit; fasilitas ini memerlukan SMTP aktif.

Pada Ambil Antrean, pilih jadwal aktif dengan sisa kuota. Sistem menolak jadwal lampau, jadwal penuh dan antrean aktif ganda. Dashboard menampilkan antrean dan estimasi, diperbarui setiap 15 detik selama tab terlihat. Estimasi bukan jaminan waktu pelayanan. Antrean Menunggu dapat dibatalkan.

Pada Berkas & Catatan Revisi, pilih sesi lalu unggah PDF/DOC/DOCX maksimal 20 MB. Nama dan tipe dokumen diperiksa. Unduh dan baca catatan dosen pada sesi sendiri. Setelah ada feedback dosen, perubahan/hapus berkas mahasiswa mengikuti pembatasan yang ada. Nomor versi berkas tidak diulang meskipun berkas terdahulu dihapus.

Pusat Notifikasi menyediakan tandai dibaca, tandai semua, dan muat notifikasi sebelumnya. Profil menampilkan identitas akun. Keluar menghapus sesi di browser.

## Dosen

Admin membuat akun dosen. Beranda menampilkan ringkasan sesi, peserta, antrean Menunggu dan Selesai hari ini berdasarkan API. Kelola Jadwal menyediakan tambah/edit/hapus dan validasi bentrok, kuota serta durasi. Jadwal berisi antrean tidak bisa dihapus: nonaktifkan jadwal.

Kelola Antrean menyediakan pemanggilan, perubahan status dan penjadwalan ulang sesuai transisi yang diizinkan. Muat ulang bila muncul konflik versi. Tambahkan catatan atau lampiran pada sesi mahasiswa terkait. Riwayat menyajikan kronologi, catatan dan berkas. Pusat Notifikasi menampilkan pesan termasuk unggahan revisi mahasiswa.

## Admin

Kelola pengguna, role akun, status aktif, data referensi dan audit melalui dashboard Admin. Admin tidak diizinkan membaca catatan/berkas privat melalui endpoint berkas maupun riwayat. Buat akun staf melalui dashboard; registrasi publik tidak menerima role staf.

## Kegagalan umum

401: sesi habis atau akun tidak aktif, masuk ulang. 403: hak akses tidak sesuai. 409: konflik data, kuota, antrean ganda atau jadwal bentrok. Bila unggah gagal, jangan menganggap berkas tersimpan; muat daftar berkas dan cek respons. Bila backend tidak tersambung, periksa backend dan Cloudflared.
