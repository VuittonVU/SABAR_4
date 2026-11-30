const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const bcrypt = require('bcryptjs');
const express = require('express');
const { Pool } = require('pg');

const config = require('../src/configs/config');
const appDb = require('../src/configs/database');

test('Eksekusi Functional & Integration Testing: TC-02, TC-03, TC-07, TC-08 & FR01–FR10 / SR01–SR10', async (t) => {
    const connectionString = process.env.TEST_DATABASE_URL ||
        `postgres://${config.db.user}:${config.db.password}@${config.db.host}:${config.db.port}/${config.db.database}`;
    const pool = new Pool({ connectionString });

    let server;
    let baseUrl;
    const createdUserIds = [];
    const createdJadwalIds = [];
    const createdStorageFiles = [];

    const plainPassword = 'PasswordUji123!';
    const passwordHash = await bcrypt.hash(plainPassword, 10);
    const suffix = Date.now().toString().slice(-6);

    const app = express();
    app.use(express.json());
    app.use('/api', require('../src/routes'));
    app.use(require('../src/middlewares/error.middleware').errorHandler);

    async function callApi(method, url, token = null, body = undefined) {
        const res = await fetch(`${baseUrl}${url}`, {
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        const json = await res.json().catch(() => ({}));
        return { status: res.status, json };
    }

    async function login(username, password = plainPassword) {
        const res = await callApi('POST', '/api/auth/login', null, { username, password });
        assert.equal(res.status, 200, `Login gagal untuk ${username}: ${JSON.stringify(res.json)}`);
        assert.ok(res.json.data?.token, 'Token login wajib dikembalikan');
        return res.json.data.token;
    }

    async function uploadMultipart(token, idAntrian, filename, contentBuffer, mimeType, statusRevisi = 'Revisi Uji') {
        const boundary = '----SabarTestBoundary' + Date.now() + Math.floor(Math.random() * 1000);
        const header = Buffer.from(
            `--${boundary}\r\n` +
            `Content-Disposition: form-data; name="id_antrian"\r\n\r\n${idAntrian}\r\n` +
            `--${boundary}\r\n` +
            `Content-Disposition: form-data; name="status_revisi"\r\n\r\n${statusRevisi}\r\n` +
            `--${boundary}\r\n` +
            `Content-Disposition: form-data; name="berkas"; filename="${filename}"\r\n` +
            `Content-Type: ${mimeType}\r\n\r\n`
        );
        const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
        const payload = Buffer.concat([header, contentBuffer, footer]);

        const res = await fetch(`${baseUrl}/api/berkas-revisi/upload`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': `multipart/form-data; boundary=${boundary}`,
                'Content-Length': String(payload.length),
            },
            body: payload,
        });
        const json = await res.json().catch(() => ({}));
        return { status: res.status, json };
    }

    try {
        await new Promise((resolve) => {
            server = http.createServer(app).listen(0, '127.0.0.1', () => {
                baseUrl = `http://127.0.0.1:${server.address().port}`;
                resolve();
            });
        });

        // Persiapan akun uji riil (dengan password hash bcrypt untuk login/logout penuh)
        const { rows: roles } = await pool.query(`SELECT id_referensi, nama FROM data_referensi WHERE tipe = 'role'`);
        const roleMap = Object.fromEntries(roles.map((r) => [r.nama, r.id_referensi]));

        const usernames = {
            dosen1: `tc_d1_${suffix}`,
            dosen2: `tc_d2_${suffix}`,
            mhs1: `tc_m1_${suffix}`,
            mhs2: `tc_m2_${suffix}`,
            mhs3: `tc_m3_${suffix}`,
            admin: `tc_adm_${suffix}`,
        };

        const { rows: insertedUsers } = await pool.query(`
            INSERT INTO pengguna (id_role, username, kata_sandi_hash, nama, email_npm, status_aktif) VALUES
                ($1, $4::varchar, $10, 'Dr. Uji Utama', $4::text || '@sabar.test', TRUE),
                ($1, $5::varchar, $10, 'Dr. Uji Pendamping', $5::text || '@sabar.test', TRUE),
                ($2, $6::varchar, $10, 'Mahasiswa Uji 1', $6::text || '@sabar.test', TRUE),
                ($2, $7::varchar, $10, 'Mahasiswa Uji 2', $7::text || '@sabar.test', TRUE),
                ($2, $8::varchar, $10, 'Mahasiswa Uji 3', $8::text || '@sabar.test', TRUE),
                ($3, $9::varchar, $10, 'Admin Uji TC', $9::text || '@sabar.test', TRUE)
            RETURNING id_pengguna, username;
        `, [
            roleMap['Dosen'],
            roleMap['Mahasiswa'],
            roleMap['Admin'],
            usernames.dosen1,
            usernames.dosen2,
            usernames.mhs1,
            usernames.mhs2,
            usernames.mhs3,
            usernames.admin,
            passwordHash,
        ]);

        const userIdByName = Object.fromEntries(insertedUsers.map((u) => [u.username, u.id_pengguna]));
        const idDosen1 = userIdByName[usernames.dosen1];
        const idDosen2 = userIdByName[usernames.dosen2];
        const idMhs1 = userIdByName[usernames.mhs1];
        const idMhs2 = userIdByName[usernames.mhs2];
        const idMhs3 = userIdByName[usernames.mhs3];
        const idAdmin = userIdByName[usernames.admin];
        createdUserIds.push(idDosen1, idDosen2, idMhs1, idMhs2, idMhs3, idAdmin);

        // Login nyata (FR01)
        const tokenAdmin = await login(usernames.admin);
        const tokenDosen1 = await login(usernames.dosen1);
        const tokenDosen2 = await login(usernames.dosen2);
        const tokenMhs1 = await login(usernames.mhs1);
        const tokenMhs2 = await login(usernames.mhs2);
        const tokenMhs3 = await login(usernames.mhs3);

        // Penetapan dosen pembimbing oleh Admin (FR10)
        for (const idMhs of [idMhs1, idMhs2, idMhs3]) {
            const setRes = await callApi('PATCH', `/api/admin-audit/pengguna/${idMhs}/pembimbing`, tokenAdmin, {
                id_pembimbing_1: Number(idDosen1),
                id_pembimbing_2: Number(idDosen2),
            });
            assert.equal(setRes.status, 200, `Penetapan pembimbing gagal: ${JSON.stringify(setRes.json)}`);
        }

        // Dosen 1 membuat 2 jadwal aktif (FR04, SR01)
        const resJadwal1 = await callApi('POST', '/api/jadwal', tokenDosen1, {
            tanggal: '2026-12-15',
            jam_mulai: '09:00',
            jam_selesai: '11:00',
            ruang: 'R. Uji TC-02',
            kuota_mhs: 2,
            durasi_menit: 15,
            status_jadwal: 'Aktif',
        });
        assert.equal(resJadwal1.status, 201);
        const idJadwal1 = resJadwal1.json.data.id_jadwal;
        createdJadwalIds.push(idJadwal1);

        const resJadwal2 = await callApi('POST', '/api/jadwal', tokenDosen1, {
            tanggal: '2026-12-16',
            jam_mulai: '13:00',
            jam_selesai: '15:00',
            ruang: 'R. Uji Reschedule',
            kuota_mhs: 3,
            durasi_menit: 20,
            status_jadwal: 'Aktif',
        });
        assert.equal(resJadwal2.status, 201);
        const idJadwal2 = resJadwal2.json.data.id_jadwal;
        createdJadwalIds.push(idJadwal2);

        let idAntrianMhs1;
        let idAntrianMhs2;

        // =========================================================================
        // TC-02 (+ TC-01): Penolakan antrean baru saat kuota harian penuh
        // =========================================================================
        await t.test('TC-02: Penolakan antrean baru saat kuota harian penuh tanpa entri parsial (FR02, FR03, SR02)', async () => {
            // 1. Dua mahasiswa mengambil nomor secara bersamaan (TC-01 + isi kuota 2/2)
            const [resAmbil1, resAmbil2] = await Promise.all([
                callApi('POST', '/api/antrean/ambil', tokenMhs1, { id_jadwal: idJadwal1 }),
                callApi('POST', '/api/antrean/ambil', tokenMhs2, { id_jadwal: idJadwal1 }),
            ]);

            assert.equal(resAmbil1.status, 201, `Mhs1 gagal ambil antrean: ${JSON.stringify(resAmbil1.json)}`);
            assert.equal(resAmbil2.status, 201, `Mhs2 gagal ambil antrean: ${JSON.stringify(resAmbil2.json)}`);
            assert.notEqual(
                resAmbil1.json.data.nomor_antrian,
                resAmbil2.json.data.nomor_antrian,
                'Nomor antrean paralel tidak boleh ganda (SR02/FR03)'
            );
            assert.deepEqual(
                [resAmbil1.json.data.nomor_antrian, resAmbil2.json.data.nomor_antrian].sort((a, b) => a - b),
                [1, 2]
            );
            assert.ok(resAmbil1.json.data.estimasi?.estimasi_waktu_dilayani, 'Estimasi waktu dilayani harus terhitung (SR06)');

            idAntrianMhs1 = resAmbil1.json.data.id_antrian;
            idAntrianMhs2 = resAmbil2.json.data.id_antrian;

            // 2. Pastikan daftar jadwal aktif untuk Mahasiswa 3 menandai kuota penuh (sisa_kuota = 0)
            const cekJadwal = await callApi('GET', '/api/jadwal/aktif', tokenMhs3);
            assert.equal(cekJadwal.status, 200);
            const jadwalTarget = cekJadwal.json.data.find((j) => String(j.id_jadwal) === String(idJadwal1));
            assert.ok(jadwalTarget, 'Jadwal pembimbing harus muncul bagi Mahasiswa 3');
            assert.equal(jadwalTarget.sisa_kuota, 0);
            assert.equal(jadwalTarget.is_penuh, true);

            // 3. Catat kondisi DB sebelum percobaan saat kuota penuh
            const { rows: beforeAntrian } = await pool.query(
                `SELECT COUNT(*)::int AS jumlah FROM antrian WHERE id_jadwal = $1`,
                [idJadwal1]
            );
            const { rows: beforeRiwayat } = await pool.query(
                `SELECT COUNT(*)::int AS jumlah FROM riwayat_status r JOIN antrian a ON a.id_antrian = r.id_antrian WHERE a.id_jadwal = $1`,
                [idJadwal1]
            );
            const { rows: beforeNotifMhs3 } = await pool.query(
                `SELECT COUNT(*)::int AS jumlah FROM notifikasi WHERE id_pengguna = $1`,
                [idMhs3]
            );

            // 4. Mahasiswa 3 mencoba mengambil antrean pada jadwal penuh -> DITOLAK 409 dengan pesan jelas
            const resPenuh = await callApi('POST', '/api/antrean/ambil', tokenMhs3, { id_jadwal: idJadwal1 });
            assert.equal(resPenuh.status, 409, 'Permintaan saat kuota penuh wajib ditolak 409 Conflict');
            assert.equal(resPenuh.json.success, false);
            assert.match(resPenuh.json.message, /kuota.*penuh/i, 'Pesan penolakan harus menjelaskan kuota penuh');

            // 5. Verifikasi tidak ada entri parsial di antrian, riwayat_status, maupun notifikasi
            const { rows: afterAntrian } = await pool.query(
                `SELECT COUNT(*)::int AS jumlah FROM antrian WHERE id_jadwal = $1`,
                [idJadwal1]
            );
            const { rows: afterRiwayat } = await pool.query(
                `SELECT COUNT(*)::int AS jumlah FROM riwayat_status r JOIN antrian a ON a.id_antrian = r.id_antrian WHERE a.id_jadwal = $1`,
                [idJadwal1]
            );
            const { rows: afterNotifMhs3 } = await pool.query(
                `SELECT COUNT(*)::int AS jumlah FROM notifikasi WHERE id_pengguna = $1`,
                [idMhs3]
            );

            assert.equal(afterAntrian[0].jumlah, beforeAntrian[0].jumlah, 'Jumlah baris antrian tidak boleh bertambah');
            assert.equal(afterRiwayat[0].jumlah, beforeRiwayat[0].jumlah, 'Jumlah riwayat_status tidak boleh bertambah');
            assert.equal(afterNotifMhs3[0].jumlah, beforeNotifMhs3[0].jumlah, 'Notifikasi tidak boleh dibuat untuk permintaan ditolak');

            // 6. Mahasiswa 1 mencoba mengambil antrean ganda pada jadwal yang sama -> DITOLAK 409
            const resDuplikat = await callApi('POST', '/api/antrean/ambil', tokenMhs1, { id_jadwal: idJadwal1 });
            assert.equal(resDuplikat.status, 409, 'Antrean aktif ganda pada jadwal sama wajib ditolak 409');
        });

        // =========================================================================
        // TC-03: Transisi status berurutan Menunggu -> Dipanggil -> Selesai
        // =========================================================================
        await t.test('TC-03: Transisi status berurutan Menunggu -> Dipanggil -> Selesai & riwayat urut (FR05, FR06, FR08, SR03, SR09)', async () => {
            // 1. Transisi Menunggu -> Dipanggil
            const resDipanggil = await callApi('PATCH', `/api/antrean/${idAntrianMhs1}/status`, tokenDosen1, {
                status_antrian: 'Dipanggil',
                versi: 1,
                catatan_perubahan: 'Mahasiswa dipanggil masuk ruang bimbingan',
            });
            assert.equal(resDipanggil.status, 200, `Gagal transisi ke Dipanggil: ${JSON.stringify(resDipanggil.json)}`);
            assert.equal(resDipanggil.json.data.status_antrian, 'Dipanggil');
            assert.equal(resDipanggil.json.data.versi, 2);
            assert.ok(resDipanggil.json.data.waktu_dilayani, 'waktu_dilayani harus tercatat saat Dipanggil');

            // 2. Dosen menyimpan catatan hasil bimbingan (FR06) & cek isolasi baca (SR08)
            const resCatatan = await callApi('POST', `/api/antrean/${idAntrianMhs1}/catatan`, tokenDosen1, {
                isi_catatan: 'Perbaiki bab 2 metodologi dan lengkapi daftar pustaka.',
            });
            assert.equal(resCatatan.status, 201);
            const bacaMhs1 = await callApi('GET', `/api/antrean/${idAntrianMhs1}/catatan`, tokenMhs1);
            assert.equal(bacaMhs1.status, 200);
            assert.equal(bacaMhs1.json.data.length, 1);
            const bacaMhs2 = await callApi('GET', `/api/antrean/${idAntrianMhs1}/catatan`, tokenMhs2);
            assert.equal(bacaMhs2.status, 404, 'Mahasiswa lain tidak boleh membaca catatan bimbingan bukan miliknya');

            // 3. Transisi Dipanggil -> Selesai
            const resSelesai = await callApi('PATCH', `/api/antrean/${idAntrianMhs1}/status`, tokenDosen1, {
                status_antrian: 'Selesai',
                versi: 2,
                catatan_perubahan: 'Sesi bimbingan selesai dengan arahan revisi',
            });
            assert.equal(resSelesai.status, 200, `Gagal transisi ke Selesai: ${JSON.stringify(resSelesai.json)}`);
            assert.equal(resSelesai.json.data.status_antrian, 'Selesai');
            assert.equal(resSelesai.json.data.versi, 3);

            // 4. Verifikasi urutan riwayat_status di PostgreSQL (SR03 & SR09)
            const { rows: riwayatRows } = await pool.query(`
                SELECT status_lama, status_baru, id_user, jadwal_lama, jadwal_baru, catatan_perubahan, waktu_perubahan
                FROM riwayat_status
                WHERE id_antrian = $1
                ORDER BY id_riwayat ASC
            `, [idAntrianMhs1]);

            assert.equal(riwayatRows.length, 3, 'Harus ada tepat 3 entri riwayat status kronologis');
            assert.deepEqual(
                riwayatRows.map((r) => [r.status_lama, r.status_baru]),
                [
                    [null, 'Menunggu'],
                    ['Menunggu', 'Dipanggil'],
                    ['Dipanggil', 'Selesai'],
                ]
            );
            assert.equal(String(riwayatRows[0].id_user), String(idMhs1));
            assert.equal(String(riwayatRows[1].id_user), String(idDosen1));
            assert.equal(String(riwayatRows[2].id_user), String(idDosen1));
            assert.ok(riwayatRows[1].jadwal_lama && riwayatRows[1].jadwal_baru, 'Snapshot jadwal wajib tersimpan');
            assert.ok(riwayatRows.every((r) => r.waktu_perubahan !== null));

            // 5. Verifikasi kolom waktu_dilayani dan waktu_feedback pada antrian
            const { rows: antrianDb } = await pool.query(
                `SELECT status_antrian, versi, waktu_dilayani, waktu_feedback FROM antrian WHERE id_antrian = $1`,
                [idAntrianMhs1]
            );
            assert.equal(antrianDb[0].status_antrian, 'Selesai');
            assert.equal(antrianDb[0].versi, 3);
            assert.ok(antrianDb[0].waktu_dilayani, 'waktu_dilayani wajib terisi');
            assert.ok(antrianDb[0].waktu_feedback, 'waktu_feedback wajib terisi');

            // 6. Verifikasi API Riwayat kronologis (FR08)
            const resRiwayatMhs = await callApi('GET', `/api/riwayat/${idAntrianMhs1}`, tokenMhs1);
            assert.equal(resRiwayatMhs.status, 200);
            assert.equal(resRiwayatMhs.json.data.riwayat_status.length, 3);
            assert.equal(resRiwayatMhs.json.data.catatan_bimbingan.length, 1);

            // 7. Verifikasi SR04 (Menunggu -> Ditunda -> Menunggu pada jadwal baru) untuk Mhs 2
            const resDitunda = await callApi('PATCH', `/api/antrean/${idAntrianMhs2}/status`, tokenDosen1, {
                status_antrian: 'Ditunda',
                versi: 1,
                catatan_perubahan: 'Dosen ada rapat mendadak',
            });
            assert.equal(resDitunda.status, 200);
            const resReschedule = await callApi('PATCH', `/api/antrean/${idAntrianMhs2}/status`, tokenDosen1, {
                status_antrian: 'Menunggu',
                versi: 2,
                id_jadwal_baru: String(idJadwal2),
                catatan_perubahan: 'Dipindahkan ke jadwal besok',
            });
            assert.equal(resReschedule.status, 200);
            assert.equal(String(resReschedule.json.data.id_jadwal), String(idJadwal2));

            const { rows: riwayatPindah } = await pool.query(`
                SELECT jadwal_lama, jadwal_baru
                FROM riwayat_status
                WHERE id_antrian = $1
                ORDER BY id_riwayat DESC
                LIMIT 1
            `, [idAntrianMhs2]);
            assert.equal(String(riwayatPindah[0].jadwal_lama.id_jadwal), String(idJadwal1));
            assert.equal(String(riwayatPindah[0].jadwal_baru.id_jadwal), String(idJadwal2));
        });

        // =========================================================================
        // TC-07: Penolakan transisi status di luar aturan tanpa efek samping parsial
        // =========================================================================
        await t.test('TC-07: Penolakan transisi ilegal tanpa perubahan parsial, riwayat baru, atau notifikasi baru (FR05, SR05)', async () => {
            // Ambil antrean baru untuk Mhs 3 pada jadwal 2 (status awal: Menunggu, versi: 1)
            const resAmbil3 = await callApi('POST', '/api/antrean/ambil', tokenMhs3, { id_jadwal: idJadwal2 });
            assert.equal(resAmbil3.status, 201);
            const idAntrianUji = resAmbil3.json.data.id_antrian;

            async function ambilSnapshot(idAntrian, idMhs) {
                const [{ rows: a }, { rows: r }, { rows: n }] = await Promise.all([
                    pool.query(`SELECT status_antrian, versi, id_jadwal FROM antrian WHERE id_antrian = $1`, [idAntrian]),
                    pool.query(`SELECT COUNT(*)::int AS jumlah FROM riwayat_status WHERE id_antrian = $1`, [idAntrian]),
                    pool.query(`SELECT COUNT(*)::int AS jumlah FROM notifikasi WHERE id_pengguna = $1`, [idMhs]),
                ]);
                return {
                    status: a[0].status_antrian,
                    versi: a[0].versi,
                    idJadwal: String(a[0].id_jadwal),
                    jumlahRiwayat: r[0].jumlah,
                    jumlahNotif: n[0].jumlah,
                };
            }

            async function assertDitolakTanpaEfekSamping(label, idAntrian, idMhs, token, payload, expectedStatus) {
                const before = await ambilSnapshot(idAntrian, idMhs);
                const res = await callApi('PATCH', `/api/antrean/${idAntrian}/status`, token, payload);
                assert.equal(res.status, expectedStatus, `[${label}] Harus menghasilkan HTTP ${expectedStatus}, dapat ${res.status}`);
                const after = await ambilSnapshot(idAntrian, idMhs);
                assert.deepEqual(after, before, `[${label}] Tidak boleh ada perubahan parsial, riwayat baru, atau notifikasi baru`);
            }

            // Kasus pada status Menunggu (versi 1)
            await assertDitolakTanpaEfekSamping('Menunggu -> Selesai langsung', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Selesai', versi: 1,
            }, 409);
            await assertDitolakTanpaEfekSamping('Menunggu -> Dijadwalkan Ulang', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Dijadwalkan Ulang', versi: 1,
            }, 409);
            await assertDitolakTanpaEfekSamping('Menunggu -> Menunggu', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Menunggu', versi: 1,
            }, 409);
            await assertDitolakTanpaEfekSamping('Menunggu -> Dipanggil dengan id_jadwal_baru', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Dipanggil', versi: 1, id_jadwal_baru: String(idJadwal1),
            }, 400);
            await assertDitolakTanpaEfekSamping('Konflik versi basi', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Dipanggil', versi: 99,
            }, 409);
            await assertDitolakTanpaEfekSamping('Dosen bukan pemilik jadwal', idAntrianUji, idMhs3, tokenDosen2, {
                status_antrian: 'Dipanggil', versi: 1,
            }, 404);
            await assertDitolakTanpaEfekSamping('Mahasiswa mencoba ubah status sendiri', idAntrianUji, idMhs3, tokenMhs3, {
                status_antrian: 'Dipanggil', versi: 1,
            }, 403);

            // Kasus pada status Selesai (idAntrianMhs1 versi 3) — status terminal tidak boleh diubah lagi
            await assertDitolakTanpaEfekSamping('Selesai -> Dipanggil', idAntrianMhs1, idMhs1, tokenDosen1, {
                status_antrian: 'Dipanggil', versi: 3,
            }, 409);
            await assertDitolakTanpaEfekSamping('Selesai -> Menunggu', idAntrianMhs1, idMhs1, tokenDosen1, {
                status_antrian: 'Menunggu', versi: 3,
            }, 409);
            await assertDitolakTanpaEfekSamping('Selesai -> Ditunda', idAntrianMhs1, idMhs1, tokenDosen1, {
                status_antrian: 'Ditunda', versi: 3,
            }, 409);

            // Transisi valid ke Dipanggil, lalu uji mundur ilegal
            const toDipanggil = await callApi('PATCH', `/api/antrean/${idAntrianUji}/status`, tokenDosen1, {
                status_antrian: 'Dipanggil', versi: 1,
            });
            assert.equal(toDipanggil.status, 200);
            await assertDitolakTanpaEfekSamping('Dipanggil -> Menunggu (mundur)', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Menunggu', versi: 2,
            }, 409);
            await assertDitolakTanpaEfekSamping('Dipanggil -> Dijadwalkan Ulang langsung', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Dijadwalkan Ulang', versi: 2,
            }, 409);

            // Transisi valid ke Ditunda, lalu uji ilegal dari Ditunda
            const toDitunda = await callApi('PATCH', `/api/antrean/${idAntrianUji}/status`, tokenDosen1, {
                status_antrian: 'Ditunda', versi: 2,
            });
            assert.equal(toDitunda.status, 200);
            await assertDitolakTanpaEfekSamping('Ditunda -> Selesai langsung', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Selesai', versi: 3,
            }, 409);
            await assertDitolakTanpaEfekSamping('Ditunda -> Dipanggil langsung', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Dipanggil', versi: 3,
            }, 409);
            await assertDitolakTanpaEfekSamping('Ditunda -> Menunggu tanpa id_jadwal_baru', idAntrianUji, idMhs3, tokenDosen1, {
                status_antrian: 'Menunggu', versi: 3,
            }, 400);
        });

        // =========================================================================
        // TC-08: Persistensi notifikasi dan status telah dibaca setelah logout & login kembali
        // =========================================================================
        await t.test('TC-08: Persistensi notifikasi dan status dibaca setelah logout lalu login kembali (FR01, FR09, SR10)', async () => {
            // 1. Login sesi 1 Mahasiswa 1
            const tokenSesi1 = await login(usernames.mhs1);
            const listSesi1 = await callApi('GET', '/api/notifikasi?limit=50', tokenSesi1);
            assert.equal(listSesi1.status, 200);
            assert.ok(listSesi1.json.data.length >= 3, 'Minimal harus ada 3 notifikasi dari ambil antrean, perubahan status, dan catatan');
            assert.ok(listSesi1.json.data.every((n) => n.status_dibaca === false && n.waktu_dibaca === null));

            const totalNotifAwal = listSesi1.json.data.length;
            const notifDibacaTarget = listSesi1.json.data[0];
            const notifBelumDibacaTarget = listSesi1.json.data[1];

            // 2. Tandai 1 notifikasi sebagai telah dibaca
            const resMarkOne = await callApi('PATCH', `/api/notifikasi/${notifDibacaTarget.id_notifikasi}/dibaca`, tokenSesi1);
            assert.equal(resMarkOne.status, 200);
            assert.equal(resMarkOne.json.data.status_dibaca, true);
            assert.ok(resMarkOne.json.data.waktu_dibaca, 'waktu_dibaca wajib tersimpan di database');
            const waktuBacaPertama = resMarkOne.json.data.waktu_dibaca;

            // Isolasi keamanan: Mahasiswa 2 tidak bisa menandai notifikasi Mahasiswa 1
            const resLintaUser = await callApi('PATCH', `/api/notifikasi/${notifBelumDibacaTarget.id_notifikasi}/dibaca`, tokenMhs2);
            assert.equal(resLintaUser.status, 404);

            // 3. Logout nyata Mahasiswa 1
            const resLogout1 = await callApi('POST', '/api/auth/logout', tokenSesi1);
            assert.equal(resLogout1.status, 200);

            // 4. Login kembali (sesi 2) dan verifikasi persistensi notifikasi & status baca
            const tokenSesi2 = await login(usernames.mhs1);
            const listSesi2 = await callApi('GET', '/api/notifikasi?limit=50', tokenSesi2);
            assert.equal(listSesi2.status, 200);
            assert.equal(listSesi2.json.data.length, totalNotifAwal, 'Seluruh notifikasi harus tetap tersedia setelah login ulang');

            const itemDibaca = listSesi2.json.data.find((n) => n.id_notifikasi === notifDibacaTarget.id_notifikasi);
            const itemBelum = listSesi2.json.data.find((n) => n.id_notifikasi === notifBelumDibacaTarget.id_notifikasi);
            assert.equal(itemDibaca.status_dibaca, true, 'Status telah dibaca harus tetap tersimpan setelah logout/login');
            assert.equal(itemDibaca.waktu_dibaca, waktuBacaPertama, 'Timestamp waktu_dibaca harus persisten');
            assert.equal(itemBelum.status_dibaca, false, 'Notifikasi lain harus tetap belum dibaca');
            assert.equal(itemBelum.waktu_dibaca, null);

            // 5. Tandai ulang idempoten mempertahankan waktu_dibaca pertama
            const resMarkRepeat = await callApi('PATCH', `/api/notifikasi/${notifDibacaTarget.id_notifikasi}/dibaca`, tokenSesi2);
            assert.equal(resMarkRepeat.status, 200);
            assert.equal(resMarkRepeat.json.data.waktu_dibaca, waktuBacaPertama);

            // 6. Tandai semua dibaca -> logout -> login sesi 3 -> verifikasi semua tetap status_dibaca = true
            const resMarkAll = await callApi('PATCH', '/api/notifikasi/dibaca-semua', tokenSesi2);
            assert.equal(resMarkAll.status, 200);
            assert.equal(resMarkAll.json.data.jumlah_diperbarui, totalNotifAwal - 1);

            await callApi('POST', '/api/auth/logout', tokenSesi2);
            const tokenSesi3 = await login(usernames.mhs1);
            const listSesi3 = await callApi('GET', '/api/notifikasi?limit=50', tokenSesi3);
            assert.equal(listSesi3.status, 200);
            assert.equal(listSesi3.json.data.length, totalNotifAwal);
            assert.ok(listSesi3.json.data.every((n) => n.status_dibaca === true && n.waktu_dibaca !== null));
        });

        // =========================================================================
        // Integrasi Private Object Storage & Audit Log (FR07, FR10, SR07, SR08)
        // =========================================================================
        await t.test('Integrasi Private Object Storage, Otorisasi Berkas, & Audit Log Admin (FR07, FR10, SR07, SR08)', async () => {
            const pdfBytes = Buffer.from('%PDF-1.4 Integrasi Uji SABAR\n%%EOF');
            const upRes = await uploadMultipart(tokenMhs1, idAntrianMhs1, 'Revisi_Integrasi.pdf', pdfBytes, 'application/pdf');
            assert.equal(upRes.status, 201);
            const idBerkas = upRes.json.data.id_berkas;
            const storagePath = upRes.json.data.storage_path;
            const fullPath = path.resolve(config.storage.revisiDir, storagePath);
            createdStorageFiles.push(fullPath);
            assert.ok(fs.existsSync(fullPath), 'File fisik harus tersimpan pada Private Object Storage');

            // Tolak format tidak valid (SR07)
            const upBad = await uploadMultipart(tokenMhs1, idAntrianMhs1, 'virus.exe', Buffer.from('MZ'), 'application/octet-stream');
            assert.equal(upBad.status, 400);

            // Unduh oleh Dosen pembimbing berhasil (200), Mahasiswa asing & Admin ditolak (403)
            const dlDosen = await fetch(`${baseUrl}/api/berkas-revisi/${idBerkas}/unduh`, {
                headers: { Authorization: `Bearer ${tokenDosen1}` },
            });
            assert.equal(dlDosen.status, 200);

            const dlMhs2 = await fetch(`${baseUrl}/api/berkas-revisi/${idBerkas}/unduh`, {
                headers: { Authorization: `Bearer ${tokenMhs2}` },
            });
            assert.equal(dlMhs2.status, 403);

            const dlAdmin = await fetch(`${baseUrl}/api/berkas-revisi/${idBerkas}/unduh`, {
                headers: { Authorization: `Bearer ${tokenAdmin}` },
            });
            assert.equal(dlAdmin.status, 403, 'Admin dilarang mengunduh isi berkas revisi (SR08/FR10)');

            // Pastikan percobaan akses admin tercatat di audit_log
            const { rows: auditDenied } = await pool.query(`
                SELECT aksi, nama_tabel, id_data, status
                FROM audit_log
                WHERE id_user = $1 AND aksi = 'AKSES_DITOLAK' AND nama_tabel = 'berkas_revisi'
            `, [idAdmin]);
            assert.ok(auditDenied.length >= 1, 'Percobaan akses berkas oleh Admin harus dicatat di audit_log');
        });
    } finally {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        for (const filePath of createdStorageFiles) {
            try {
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            } catch {}
        }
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
                [createdUserIds]
            );
            await pool.query(`DELETE FROM pengguna WHERE id_pengguna = ANY($1::bigint[])`, [createdUserIds]);
        }
        await pool.end();
        await appDb.pool.end();
    }
});
