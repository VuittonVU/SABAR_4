# Integrasi autentikasi

Login POST /api/auth/login: username/nim dan password. Respons data.token dan data.user.
Registrasi POST /api/auth/register: nama, nim, email, password. Role Mahasiswa ditentukan backend; akun staf dibuat Admin.
Pemulihan POST /api/auth/forgot-password: email. Memerlukan konfigurasi SMTP backend.
Reset POST /api/auth/reset-password: token dan password. Halaman membaca token dari fragment URL; token sekali pakai 15 menit.
Logout POST /api/auth/logout dan menghapus sesi browser. Reset kata sandi mencabut sesi lama dengan token_version.
Vite meneruskan /api ke localhost:3000 pada development. Production menggunakan frontend build yang disajikan Express pada origin sama.
