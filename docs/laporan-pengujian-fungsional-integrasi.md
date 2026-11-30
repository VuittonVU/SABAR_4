# Laporan Eksekusi Functional & Integration Testing — SABAR

**Tanggal Eksekusi:** 30 November 2026  
**Lingkup Pengujian:** Keterhubungan Front End, Application API, PostgreSQL (`sabar_db`), dan Private Object Storage terhadap kebutuhan fungsional (**FR01–FR10**), aturan sistem (**SR01–SR10**), dan Skenario Uji Kritis (**TC-02, TC-03, TC-07, TC-08**).  
**Skrip Otomasi:** [functional-integration-tc.test.cjs](file:///d:/Project/SABAR/backend/tests/functional-integration-tc.test.cjs), [dosen-pembimbing.test.cjs](file:///d:/Project/SABAR/backend/tests/dosen-pembimbing.test.cjs), [berkas-revisi.test.cjs](file:///d:/Project/SABAR/backend/tests/berkas-revisi.test.cjs)

---

## 1. Ringkasan Eksekusi Checklist Skenario Uji Kritis

| ID | Skenario Uji | Cakupan SRS | Langkah & Kondisi Uji | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-02** | Penolakan antrean baru saat kuota harian penuh (+ permintaan paralel TC-01) | FR02, FR03, SR01, SR02, SR06 | Jadwal aktif dibuat dengan `kuota_mhs = 2`. 2 mahasiswa mengambil nomor paralel (`Promise.all`) lalu mahasiswa ke-3 mencoba mendaftar saat `sisa_kuota = 0` (`is_penuh = true`). Diuji juga pendaftaran ganda oleh mahasiswa yang sudah terdaftar. | 2 permintaan paralel menghasilkan nomor unik `#1` & `#2` + estimasi waktu; permintaan ke-3 ditolak **HTTP 409** (*"Kuota bimbingan untuk jadwal ini sudah penuh (2/2)."*) tanpa menambah baris pada `antrian`, `riwayat_status`, maupun `notifikasi`. Pendaftaran ganda ditolak **HTTP 409**. | **PASS** |
| **TC-03** | Transisi status berurutan `Menunggu → Dipanggil → Selesai` (+ penundaan & reschedule) | FR05, FR06, FR08, SR03, SR04, SR09 | Dosen mengubah antrean `Menunggu` (v1) → `Dipanggil` (v2), menambah catatan bimbingan, lalu mengubah `Dipanggil` (v2) → `Selesai` (v3). Diuji pula alur `Menunggu → Ditunda → Menunggu` ke jadwal baru. | Seluruh transisi mengembalikan **HTTP 200**, `versi` naik berurutan `1 → 2 → 3`, `waktu_dilayani` & `waktu_feedback` tercatat, dan `riwayat_status` menyimpan 3 baris berurutan (`NULL → Menunggu`, `Menunggu → Dipanggil`, `Dipanggil → Selesai`) lengkap dengan `id_user`, `waktu_perubahan`, serta snapshot `jadwal_lama`/`jadwal_baru`. | **PASS** |
| **TC-07** | Penolakan transisi status di luar aturan tanpa perubahan parsial, riwayat baru, atau notifikasi baru | FR05, SR05 | Menguji 15 skenario ilegal & konflik: `Menunggu → Selesai`, `Menunggu → Dijadwalkan Ulang`, `Menunggu → Menunggu`, `Menunggu → Dipanggil` dengan `id_jadwal_baru`, versi basi (`versi: 99`), dosen lain, mahasiswa sendiri, `Selesai → Dipanggil/Menunggu/Ditunda`, `Dipanggil → Menunggu/Dijadwalkan Ulang`, `Ditunda → Selesai/Dipanggil`, serta `Ditunda → Menunggu` tanpa `id_jadwal_baru`. | Seluruh skenario ditolak sesuai aturan (**HTTP 409 / 400 / 403 / 404**). Pemeriksaan langsung PostgreSQL sebelum & sesudah tiap skenario membuktikan `antrian` (`status_antrian`, `versi`, `id_jadwal`), jumlah baris `riwayat_status`, dan jumlah baris `notifikasi` **identik 100%** (nol perubahan parsial). | **PASS** |
| **TC-08** | Verifikasi persistensi notifikasi dan status telah dibaca setelah logout & login kembali | FR01, FR09, SR10 | Mahasiswa login nyata (`POST /api/auth/login`), melihat daftar notifikasi belum dibaca, menandai 1 notifikasi dibaca (`PATCH /api/notifikasi/:id/dibaca`), logout (`POST /api/auth/logout`), lalu login kembali (sesi ke-2). Dilanjutkan uji idempotensi `waktu_dibaca`, `PATCH /api/notifikasi/dibaca-semua`, lalu logout & login sesi ke-3. | Seluruh notifikasi tetap persisten setelah logout/login berulang. Notifikasi yang sudah dibaca mempertahankan `status_dibaca = true` dan `waktu_dibaca` awal; notifikasi lain tetap `false`; akses lintas pengguna ditolak **HTTP 404**. | **PASS** |

---

## 2. Matriks Keterlusuran (*Traceability*) FR01–FR10 & SR01–SR10

| Kode | Area Uji | Verifikasi Terintegrasi | Status |
| :--- | :--- | :--- | :--- |
| **FR01 / SR08** | Autentikasi, logout, & kontrol peran | Login bcrypt (`POST /api/auth/login`), logout (`POST /api/auth/logout` tercatat di `audit_log`), tolak akses lintas peran (`403`) & lintas pemilik (`404`). | **PASS** |
| **FR02 / FR03 / SR02 / SR06** | Jadwal, kuota, nomor unik, & estimasi | Penguncian baris `FOR UPDATE`, nomor antrean unik saat paralel, penolakan saat penuh/duplikat (`409`), estimasi waktu dilayani, serta filter 2 dosen pembimbing statis. | **PASS** |
| **FR04 / SR01** | Kelola jadwal & kuota dosen | Pembuatan & pembacaan jadwal aktif dosen (`POST /api/jadwal`, `GET /api/jadwal/aktif`). | **PASS** |
| **FR05 / SR03 / SR04 / SR05 / SR09** | Transisi status & optimistik locking | Alur normal (`Menunggu → Dipanggil → Selesai`), tunda & reschedule ke jadwal baru, tolak 15 transisi ilegal/konflik versi tanpa efek samping. | **PASS** |
| **FR06 / SR08** | Catatan hasil bimbingan | Tambah & baca catatan terotorisasi (`POST/GET /api/antrean/:id/catatan`), pembaruan `waktu_feedback`, penolakan baca oleh mahasiswa lain (`404`). | **PASS** |
| **FR07 / SR07 / SR08** | Arsip berkas revisi & Private Object Storage | Upload PDF valid ke storage privat + metadata PostgreSQL, tolak ekstensi terlarang (`400`), unduh terotorisasi (`200` pemilik/dosen, `403` mahasiswa lain & admin). | **PASS** |
| **FR08** | Riwayat bimbingan kronologis | Agregasi linimasa status, catatan, dan berkas (`GET /api/riwayat/:idAntrian`). | **PASS** |
| **FR09 / SR10** | Notifikasi persisten dalam aplikasi | Pembuatan notifikasi atomik, penandaan dibaca per item & massal, persistensi melintasi sesi logout/login. | **PASS** |
| **FR10 / SR08** | Administrasi & Audit Log | Penetapan 2 dosen pembimbing oleh Admin, pencatatan audit operasional, serta pencatatan `AKSES_DITOLAK` saat Admin mencoba mengunduh berkas revisi. | **PASS** |

---

## 3. Perbaikan yang Diterapkan Selama Pengujian

1. **Backend (`antrean.service.js`, `catatan_bimbingan.service.js`)**:
   - Menambahkan pengisian otomatis `waktu_dilayani` saat status antrean berpindah ke `Dipanggil` dan `waktu_feedback` saat catatan bimbingan disimpan.
   - Memperbaiki perhitungan kuota pada jadwal tujuan reschedule agar tidak menghitung baris antrean berstatus `Dibatalkan`.
2. **Frontend (`AmbilAntrean.jsx`, `KelolaAntrean.jsx`, `Notifikasi.jsx`)**:
   - Menyegarkan daftar kuota otomatis di halaman `AmbilAntrean` setelah percobaan pengambilan antrean ditolak (mis. kuota baru saja penuh) tanpa menghilangkan banner pesan penolakan.
   - Menampilkan error transisi status/konflik versi secara inline pada `KelolaAntrean` tanpa mengubah state lokal secara parsial.
   - Menyinkronkan `waktu_dibaca` dari respons server serta menampilkan indikator status & waktu baca pada `Notifikasi`.

---

## 4. Cara Menjalankan Ulang Pengujian

Jalankan perintah berikut dari root repositori:

```powershell
# Menjalankan skenario TC-02, TC-03, TC-07, TC-08 & integrasi FR01–FR10
npm --prefix backend run test:tc

# Menjalankan seluruh suite pengujian backend (TC + Dosen Pembimbing + Berkas Revisi)
npm --prefix backend run test

# Memverifikasi kompilasi produksi Front End
npm --prefix frontend run build
```
