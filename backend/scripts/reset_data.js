const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const { query } = require('../src/configs/database');
const config = require('../src/configs/config');

async function resetDatabase() {
    console.log('1. Mengosongkan data transaksi dan pengguna...');
    await query(`
        TRUNCATE TABLE 
            riwayat_status, 
            catatan_bimbingan, 
            berkas_revisi, 
            notifikasi, 
            audit_log, 
            antrian, 
            jadwal_bimbingan, 
            pengguna 
        RESTART IDENTITY CASCADE;
    `);

    console.log('2. Memastikan data referensi role tersedia...');
    const { rows: roles } = await query(`
        SELECT id_referensi, nama FROM data_referensi WHERE tipe = 'role';
    `);
    
    let roleMap = Object.fromEntries(roles.map(r => [r.nama, r.id_referensi]));
    if (!roleMap['Mahasiswa'] || !roleMap['Dosen'] || !roleMap['Admin']) {
        await query(`
            INSERT INTO data_referensi (tipe, nama, nilai) VALUES 
                ('role', 'Mahasiswa', 'Mahasiswa'),
                ('role', 'Dosen', 'Dosen'),
                ('role', 'Admin', 'Admin')
            ON CONFLICT DO NOTHING;
        `);
        const { rows: rolesBaru } = await query(`SELECT id_referensi, nama FROM data_referensi WHERE tipe = 'role';`);
        roleMap = Object.fromEntries(rolesBaru.map(r => [r.nama, r.id_referensi]));
    }

    console.log('3. Membuat hash password (password123)...');
    const defaultPassword = 'password123';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    console.log('4. Menambahkan 1 dummy data Dosen...');
    const { rows: dosenRows } = await query(`
        INSERT INTO pengguna (
            id_role, username, kata_sandi_hash, nama, email_npm, status_aktif
        ) VALUES (
            $1, 'dosen', $2, 'Dr. John Doe, M.Kom.', 'dosen@sabar.ac.id', TRUE
        ) RETURNING id_pengguna, username, nama, email_npm;
    `, [roleMap['Dosen'], passwordHash]);
    const dosen = dosenRows[0];

    console.log('5. Menambahkan 1 dummy data Mahasiswa...');
    const { rows: mhsRows } = await query(`
        INSERT INTO pengguna (
            id_role, username, kata_sandi_hash, nama, email_npm, status_aktif
        ) VALUES (
            $1, 'mahasiswa', $2, 'Budi Pratama', 'mahasiswa@sabar.ac.id', TRUE
        ) RETURNING id_pengguna, username, nama, email_npm;
    `, [roleMap['Mahasiswa'], passwordHash]);
    const mhs = mhsRows[0];

    console.log('6. Menambahkan 1 akun Administrator...');
    const { rows: adminRows } = await query(`
        INSERT INTO pengguna (
            id_role, username, kata_sandi_hash, nama, email_npm, status_aktif
        ) VALUES (
            $1, 'admin', $2, 'Administrator SABAR', 'admin@sabar.ac.id', TRUE
        ) RETURNING id_pengguna, username, nama, email_npm;
    `, [roleMap['Admin'], passwordHash]);
    const admin = adminRows[0];

    console.log('7. Menambahkan 1 jadwal bimbingan aktif untuk Dosen...');
    const { rows: jadwalRows } = await query(`
        INSERT INTO jadwal_bimbingan (
            id_dosen, tanggal, jam_mulai, jam_selesai, ruang, kuota_mhs, status_jadwal, durasi_menit
        ) VALUES (
            $1, CURRENT_DATE + INTERVAL '1 day', '09:00:00', '12:00:00', 'R. Bimbingan 204', 10, 'Aktif', 15
        ) RETURNING id_jadwal, to_char(tanggal, 'YYYY-MM-DD') as tanggal, jam_mulai, jam_selesai, kuota_mhs, status_jadwal;
    `, [dosen.id_pengguna]);
    const jadwal = jadwalRows[0];

    console.log('8. Membersihkan berkas fisik lama di private storage...');
    const storageDir = config.storage.revisiDir;
    if (fs.existsSync(storageDir)) {
        const files = fs.readdirSync(storageDir);
        for (const file of files) {
            if (file !== '.gitkeep') {
                fs.unlinkSync(path.join(storageDir, file));
            }
        }
    }

    console.log('\n==========================================');
    console.log('DATABASE BERHASIL DIRESET & DI-SEEDING!');
    console.log('==========================================');
    console.log('Akun Dosen:');
    console.log(`- Username: ${dosen.username}`);
    console.log(`- Nama    : ${dosen.nama}`);
    console.log(`- Email   : ${dosen.email_npm}`);
    console.log(`- Password: ${defaultPassword}`);
    console.log('------------------------------------------');
    console.log('Akun Mahasiswa:');
    console.log(`- Username: ${mhs.username}`);
    console.log(`- Nama    : ${mhs.nama}`);
    console.log(`- Email   : ${mhs.email_npm}`);
    console.log(`- Password: ${defaultPassword}`);
    console.log('------------------------------------------');
    console.log('Akun Admin:');
    console.log(`- Username: ${admin.username}`);
    console.log(`- Password: ${defaultPassword}`);
    console.log('------------------------------------------');
    console.log('Jadwal Bimbingan Aktif Dosen:');
    console.log(`- Tanggal : ${jadwal.tanggal}`);
    console.log(`- Jam     : ${jadwal.jam_mulai} - ${jadwal.jam_selesai} WIB`);
    console.log(`- Kuota   : ${jadwal.kuota_mhs} peserta`);
    console.log('==========================================\n');

    process.exit(0);
}

resetDatabase().catch(err => {
    console.error('Gagal mereset database:', err);
    process.exit(1);
});
