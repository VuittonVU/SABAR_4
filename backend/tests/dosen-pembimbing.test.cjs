const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const config = require('../src/configs/config');

test('Aturan 2 Dosen Pembimbing Statis, Filter Jadwal, dan Validasi Ambil Antrean', async () => {
    const connectionString = process.env.TEST_DATABASE_URL ||
        `postgres://${config.db.user}:${config.db.password}@${config.db.host}:${config.db.port}/${config.db.database}`;
    const pool = new Pool({ connectionString });

    let server;
    let baseUrl;
    const createdUserIds = [];
    const createdJadwalIds = [];

    try {
        const { rows: roles } = await pool.query(`SELECT id_referensi, nama FROM data_referensi WHERE tipe = 'role'`);
        const roleMap = Object.fromEntries(roles.map((r) => [r.nama, r.id_referensi]));

        const suffix = Date.now().toString().slice(-6);
        const { rows: users } = await pool.query(`
            INSERT INTO pengguna (id_role, username, kata_sandi_hash, nama, email_npm, status_aktif) VALUES
                ($1, 'dp_d1_${suffix}', 'hash', 'Dr. Pembimbing Satu', 'dp_d1_${suffix}@test.id', TRUE),
                ($1, 'dp_d2_${suffix}', 'hash', 'Dr. Pembimbing Dua', 'dp_d2_${suffix}@test.id', TRUE),
                ($1, 'dp_d3_${suffix}', 'hash', 'Dr. Dosen Lain', 'dp_d3_${suffix}@test.id', TRUE),
                ($2, 'dp_m1_${suffix}', 'hash', 'Mahasiswa Uji Pembimbing', 'dp_m1_${suffix}@test.id', TRUE),
                ($3, 'dp_adm_${suffix}', 'hash', 'Admin Uji Pembimbing', 'dp_adm_${suffix}@test.id', TRUE)
            RETURNING id_pengguna;
        `, [roleMap['Dosen'], roleMap['Mahasiswa'], roleMap['Admin']]);

        const [idD1, idD2, idD3, idMhs, idAdmin] = users.map((u) => u.id_pengguna);
        createdUserIds.push(idD1, idD2, idD3, idMhs, idAdmin);

        const { rows: jadwals } = await pool.query(`
            INSERT INTO jadwal_bimbingan (id_dosen, tanggal, jam_mulai, jam_selesai, ruang, kuota_mhs, status_jadwal, durasi_menit) VALUES
                ($1, CURRENT_DATE + INTERVAL '3 day', '09:00', '11:00', 'R. P1', 5, 'Aktif', 15),
                ($2, CURRENT_DATE + INTERVAL '4 day', '13:00', '15:00', 'R. P2', 5, 'Aktif', 15),
                ($3, CURRENT_DATE + INTERVAL '5 day', '10:00', '12:00', 'R. Lain', 5, 'Aktif', 15)
            RETURNING id_jadwal;
        `, [idD1, idD2, idD3]);

        const [idJadwal1, idJadwal2, idJadwal3] = jadwals.map((j) => j.id_jadwal);
        createdJadwalIds.push(idJadwal1, idJadwal2, idJadwal3);

        const tokens = {
            mhs: jwt.sign({ sub: String(idMhs) }, config.jwt.secret, { expiresIn: '1h' }),
            admin: jwt.sign({ sub: String(idAdmin) }, config.jwt.secret, { expiresIn: '1h' }),
        };

        const app = express();
        app.use(express.json());
        app.use('/api', require('../src/routes'));
        app.use(require('../src/middlewares/error.middleware').errorHandler);

        await new Promise((resolve) => {
            server = http.createServer(app).listen(0, '127.0.0.1', () => {
                baseUrl = `http://127.0.0.1:${server.address().port}`;
                resolve();
            });
        });

        async function call(method, url, roleKey, body) {
            const res = await fetch(`${baseUrl}${url}`, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${tokens[roleKey]}`,
                },
                body: body === undefined ? undefined : JSON.stringify(body),
            });
            return { status: res.status, json: await res.json() };
        }

        // 1. Mahasiswa belum ditetapkan pembimbing: tidak melihat jadwal siapapun & tidak bisa ambil antrean
        const kosongAktif = await call('GET', '/api/jadwal/aktif', 'mhs');
        assert.equal(kosongAktif.status, 200);
        assert.equal(kosongAktif.json.data.length, 0, 'Mahasiswa tanpa pembimbing harus melihat 0 jadwal di /api/jadwal/aktif');

        const kosongTersedia = await call('GET', '/api/antrean/jadwal-tersedia', 'mhs');
        assert.equal(kosongTersedia.status, 200);
        assert.equal(kosongTersedia.json.data.length, 0, 'Mahasiswa tanpa pembimbing harus melihat 0 jadwal di /api/antrean/jadwal-tersedia');

        const tolakTanpaPembimbing = await call('POST', '/api/antrean/ambil', 'mhs', { id_jadwal: idJadwal1 });
        assert.equal(tolakTanpaPembimbing.status, 403, 'Ambil antrean tanpa pembimbing harus ditolak 403');

        // 2. Validasi aturan admin saat menetapkan pembimbing
        const tolakSama = await call('PATCH', `/api/admin-audit/pengguna/${idMhs}/pembimbing`, 'admin', {
            id_pembimbing_1: Number(idD1),
            id_pembimbing_2: Number(idD1),
        });
        assert.equal(tolakSama.status, 400, 'Pembimbing 1 dan 2 yang sama harus ditolak 400');

        const tolakBukanDosen = await call('PATCH', `/api/admin-audit/pengguna/${idMhs}/pembimbing`, 'admin', {
            id_pembimbing_1: Number(idAdmin),
            id_pembimbing_2: null,
        });
        assert.equal(tolakBukanDosen.status, 400, 'Pembimbing bukan akun Dosen harus ditolak 400');

        const tolakTargetBukanMhs = await call('PATCH', `/api/admin-audit/pengguna/${idD1}/pembimbing`, 'admin', {
            id_pembimbing_1: Number(idD2),
            id_pembimbing_2: null,
        });
        assert.equal(tolakTargetBukanMhs.status, 400, 'Menetapkan pembimbing pada akun non-Mahasiswa harus ditolak 400');

        // 3. Admin menetapkan 2 dosen pembimbing (D1 & D2) untuk Mahasiswa
        const setPembimbing = await call('PATCH', `/api/admin-audit/pengguna/${idMhs}/pembimbing`, 'admin', {
            id_pembimbing_1: Number(idD1),
            id_pembimbing_2: Number(idD2),
        });
        assert.equal(setPembimbing.status, 200, `Penetapan pembimbing gagal: ${JSON.stringify(setPembimbing.json)}`);
        assert.equal(String(setPembimbing.json.data.id_pembimbing_1), String(idD1));
        assert.equal(String(setPembimbing.json.data.id_pembimbing_2), String(idD2));

        // 4. Endpoint info pembimbing & profil (/api/antrean/pembimbing dan /api/auth/me)
        const infoPembimbing = await call('GET', '/api/antrean/pembimbing', 'mhs');
        assert.equal(infoPembimbing.status, 200);
        assert.equal(infoPembimbing.json.data.daftar.length, 2);
        assert.equal(String(infoPembimbing.json.data.pembimbing_1.id_pengguna), String(idD1));
        assert.equal(String(infoPembimbing.json.data.pembimbing_2.id_pengguna), String(idD2));

        const infoMe = await call('GET', '/api/auth/me', 'mhs');
        assert.equal(infoMe.status, 200);
        assert.equal(String(infoMe.json.data.pembimbing_1.id_pengguna), String(idD1));
        assert.equal(String(infoMe.json.data.pembimbing_2.id_pengguna), String(idD2));

        // 5. Mahasiswa HANYA melihat jadwal D1 & D2 — jadwal D3 tidak boleh muncul
        const jadwalAktif = await call('GET', '/api/jadwal/aktif', 'mhs');
        assert.equal(jadwalAktif.status, 200);
        assert.equal(jadwalAktif.json.data.length, 2);
        const idsAktif = jadwalAktif.json.data.map((j) => String(j.id_jadwal));
        assert.ok(idsAktif.includes(String(idJadwal1)), 'Jadwal Pembimbing 1 harus terlihat');
        assert.ok(idsAktif.includes(String(idJadwal2)), 'Jadwal Pembimbing 2 harus terlihat');
        assert.ok(!idsAktif.includes(String(idJadwal3)), 'Jadwal Dosen lain (D3) TIDAK boleh terlihat');

        const jadwalTersedia = await call('GET', '/api/antrean/jadwal-tersedia', 'mhs');
        assert.equal(jadwalTersedia.status, 200);
        assert.equal(jadwalTersedia.json.data.length, 2);
        assert.ok(jadwalTersedia.json.data.every((j) => [String(idD1), String(idD2)].includes(String(j.id_dosen))));

        // 6. Mahasiswa ditolak 403 saat mencoba ambil antrean pada jadwal D3 (bukan pembimbing)
        const tolakDosenLain = await call('POST', '/api/antrean/ambil', 'mhs', { id_jadwal: idJadwal3 });
        assert.equal(tolakDosenLain.status, 403, 'Ambil antrean pada jadwal bukan dosen pembimbing harus ditolak 403');

        // 7. Mahasiswa berhasil ambil antrean pada jadwal D2 (Pembimbing 2)
        const berhasilAmbil = await call('POST', '/api/antrean/ambil', 'mhs', { id_jadwal: idJadwal2 });
        assert.equal(berhasilAmbil.status, 201, `Ambil antrean pembimbing gagal: ${JSON.stringify(berhasilAmbil.json)}`);
        assert.equal(String(berhasilAmbil.json.data.jadwal.id_dosen), String(idD2));

        // 8. Admin dicegah mengubah role Dosen yang masih menjadi pembimbing
        const tolakUbahRoleDosen = await call('PATCH', `/api/admin-audit/pengguna/${idD1}`, 'admin', {
            id_role: Number(roleMap['Mahasiswa']),
        });
        assert.equal(tolakUbahRoleDosen.status, 409, 'Mengubah role dosen yang masih jadi pembimbing harus ditolak 409');

        console.log('Semua pengujian aturan 2 dosen pembimbing berhasil 100%!');
    } finally {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        // Bersihkan seluruh data uji agar database tetap bersih
        if (createdUserIds.length) {
            await pool.query(`DELETE FROM audit_log WHERE id_user = ANY($1::bigint[])`, [createdUserIds]);
            await pool.query(`DELETE FROM notifikasi WHERE id_pengguna = ANY($1::bigint[])`, [createdUserIds]);
            await pool.query(`DELETE FROM antrian WHERE id_mahasiswa = ANY($1::bigint[])`, [createdUserIds]);
        }
        if (createdJadwalIds.length) {
            await pool.query(`DELETE FROM jadwal_bimbingan WHERE id_jadwal = ANY($1::bigint[])`, [createdJadwalIds]);
        }
        if (createdUserIds.length) {
            await pool.query(
                `UPDATE pengguna SET id_pembimbing_1 = NULL, id_pembimbing_2 = NULL WHERE id_pengguna = ANY($1::bigint[])`,
                [createdUserIds],
            );
            await pool.query(`DELETE FROM pengguna WHERE id_pengguna = ANY($1::bigint[])`, [createdUserIds]);
        }
        await pool.end();
    }
});
