const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const config = require('../src/configs/config');

test('Implementasi Berkas Revisi Privat, Konsistensi Metadata Dua Tahap, dan Unduhan Terotorisasi', async () => {
    const connectionString = process.env.TEST_DATABASE_URL ||
        `postgres://${config.db.user}:${config.db.password}@${config.db.host}:${config.db.port}/${config.db.database}`;
    const pool = new Pool({ connectionString });

    let server;
    let baseUrl;
    let tempFilePaths = [];

    try {
        // Persiapan Data Uji di database
        // Ambil atau buat akun Dosen, Mahasiswa Pemilik, Mahasiswa Lain, dan Admin
        const { rows: roles } = await pool.query(`SELECT id_referensi, nama FROM data_referensi WHERE tipe = 'role'`);
        const roleMap = Object.fromEntries(roles.map((r) => [r.nama, r.id_referensi]));

        // Buat user unik untuk test
        const testSuffix = Date.now().toString().slice(-6);
        const { rows: users } = await pool.query(`
            INSERT INTO pengguna (id_role, username, kata_sandi_hash, nama, email_npm) VALUES
                ($1, 'dosen_rev_${testSuffix}', 'hash', 'Dosen Pembimbing Rev', 'dosen_rev_${testSuffix}@test.id'),
                ($2, 'mhs_rev1_${testSuffix}', 'hash', 'Mahasiswa Pemilik Rev', 'mhs_rev1_${testSuffix}@test.id'),
                ($2, 'mhs_rev2_${testSuffix}', 'hash', 'Mahasiswa Asing Rev', 'mhs_rev2_${testSuffix}@test.id'),
                ($3, 'admin_rev_${testSuffix}', 'hash', 'Admin Rev', 'admin_rev_${testSuffix}@test.id')
            RETURNING id_pengguna, username, nama;
        `, [roleMap['Dosen'], roleMap['Mahasiswa'], roleMap['Admin']]);

        const idDosen = users[0].id_pengguna;
        const idMhs1 = users[1].id_pengguna;
        const idMhs2 = users[2].id_pengguna;
        const idAdmin = users[3].id_pengguna;

        // Buat Jadwal Bimbingan
        const { rows: jadwalRows } = await pool.query(`
            INSERT INTO jadwal_bimbingan (id_dosen, tanggal, jam_mulai, jam_selesai, ruang, kuota_mhs, status_jadwal, durasi_menit)
            VALUES ($1, CURRENT_DATE + INTERVAL '1 day', '09:00', '11:00', 'R. Bimbingan 101', 5, 'Aktif', 15)
            RETURNING id_jadwal;
        `, [idDosen]);
        const idJadwal = jadwalRows[0].id_jadwal;

        // Buat Antrean untuk Mahasiswa 1
        const { rows: antreanRows } = await pool.query(`
            INSERT INTO antrian (id_jadwal, id_mahasiswa, nomor_antrian, status_antrian, waktu_daftar, versi)
            VALUES ($1, $2, 1, 'Menunggu', CURRENT_TIMESTAMP, 1)
            RETURNING id_antrian;
        `, [idJadwal, idMhs1]);
        const idAntrian = antreanRows[0].id_antrian;

        // Generate JWT Token untuk masing-masing user (sub berisi id_pengguna sebagai string)
        const tokenMhs1 = jwt.sign({ sub: String(idMhs1) }, config.jwt.secret, { expiresIn: '1h' });
        const tokenMhs2 = jwt.sign({ sub: String(idMhs2) }, config.jwt.secret, { expiresIn: '1h' });
        const tokenDosen = jwt.sign({ sub: String(idDosen) }, config.jwt.secret, { expiresIn: '1h' });
        const tokenAdmin = jwt.sign({ sub: String(idAdmin) }, config.jwt.secret, { expiresIn: '1h' });

        // Mulai server Express untuk pengujian
        const express = require('express');
        const app = express();
        app.use(express.json());
        app.use('/api', require('../src/routes'));
        app.use(require('../src/middlewares/error.middleware').errorHandler);

        await new Promise((resolve) => {
            server = http.createServer(app).listen(0, '127.0.0.1', () => {
                const addr = server.address();
                baseUrl = `http://127.0.0.1:${addr.port}`;
                resolve();
            });
        });

        // Helper fungsi request multipart upload
        async function uploadMultipart(token, idAntrianParam, filename, contentBuffer, mimeType, statusRevisi) {
            const boundary = '----WebKitFormBoundary' + Date.now();
            let body = Buffer.from(
                `--${boundary}\r\n` +
                `Content-Disposition: form-data; name="id_antrian"\r\n\r\n` +
                `${idAntrianParam}\r\n` +
                (statusRevisi ? `--${boundary}\r\nContent-Disposition: form-data; name="status_revisi"\r\n\r\n${statusRevisi}\r\n` : '') +
                `--${boundary}\r\n` +
                `Content-Disposition: form-data; name="berkas"; filename="${filename}"\r\n` +
                `Content-Type: ${mimeType}\r\n\r\n`
            );
            const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
            const payload = Buffer.concat([body, contentBuffer, footer]);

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

        // ==========================================
        // TEST 1: Checklist 1 & 2 - Upload Berkas PDF Valid oleh Mahasiswa Pemilik (Two-Phase Commit)
        // ==========================================
        const pdfContent = Buffer.from('%PDF-1.4 Mini Dummy Test PDF Content for SABAR\n%%EOF');
        const upload1 = await uploadMultipart(tokenMhs1, idAntrian, 'Skripsi_Bab1_v1.pdf', pdfContent, 'application/pdf', 'Revisi Bab 1');
        assert.equal(upload1.status, 201, `Upload harus berhasil 201: ${JSON.stringify(upload1.json)}`);
        assert.ok(upload1.json.data.id_berkas, 'Harus menghasilkan id_berkas');
        assert.equal(upload1.json.data.versi, 'v1', 'Harus versi v1');
        const idBerkas1 = upload1.json.data.id_berkas;

        // Verifikasi fisik berkas ada di Private Storage
        const { rows: berkasDb } = await pool.query(`SELECT storage_path, nama_file FROM berkas_revisi WHERE id_berkas = $1`, [idBerkas1]);
        assert.equal(berkasDb.length, 1, 'Metadata berkas harus tersimpan di PostgreSQL');
        const physicalPath = path.resolve(config.storage.revisiDir, berkasDb[0].storage_path);
        assert.ok(fs.existsSync(physicalPath), 'Berkas fisik harus ada di private storage disk');
        tempFilePaths.push(physicalPath);

        // ==========================================
        // TEST 2: Checklist 2 - Upload Versi Kedua (v2) oleh Dosen Pembimbing
        // ==========================================
        const docxContent = Buffer.from('PK\x03\x04Dummy DOCX bytes content');
        const upload2 = await uploadMultipart(tokenDosen, idAntrian, 'Feedback_Dosen_v2.docx', docxContent,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Feedback catatan dosen');
        assert.equal(upload2.status, 201, 'Dosen pembimbing berhak mengunggah berkas pada antrean mahasiswanya');
        assert.equal(upload2.json.data.versi, 'v2', 'Harus terhitung sebagai versi v2');
        const idBerkas2 = upload2.json.data.id_berkas;

        // ==========================================
        // TEST 3: Checklist 1 - Penolakan Berkas dengan Ekstensi Tidak Didukung
        // ==========================================
        const exeContent = Buffer.from('MZ\x90\x00Dummy binary');
        const uploadExe = await uploadMultipart(tokenMhs1, idAntrian, 'malicious.exe', exeContent, 'application/octet-stream');
        assert.equal(uploadExe.status, 400, 'Format berkas non-PDF/DOCX harus ditolak 400');

        // ==========================================
        // TEST 4: Checklist 2 - Rollback Dua Tahap (Pembersihan file fisik jika DB gagal)
        // ==========================================
        const dummyPdf = Buffer.from('%PDF-1.4 rollback test');
        // Gunakan ID antrean yang tidak ada di DB (999999999) agar query insert gagal
        const uploadFail = await uploadMultipart(tokenMhs1, 999999999, 'Rollback_Test.pdf', dummyPdf, 'application/pdf');
        assert.notEqual(uploadFail.status, 201, 'Upload dengan antrean tidak valid harus gagal');
        // Pastikan tidak ada file yatim (orphaned) tersisa dengan nama Rollback_Test
        const filesInStorage = fs.readdirSync(config.storage.revisiDir);
        const orphaned = filesInStorage.filter((f) => f.includes('Rollback_Test'));
        assert.equal(orphaned.length, 0, 'Berkas fisik harus dihapus/dibersihkan saat transaksi DB gagal (Kompensasi Rollback)');

        // ==========================================
        // TEST 5: Checklist 3 - Endpoint Unduhan Terotorisasi
        // ==========================================
        // 5.a Mahasiswa pemilik mengunduh -> Berhasil 200
        const resUnduhMhs1 = await fetch(`${baseUrl}/api/berkas-revisi/${idBerkas1}/unduh`, {
            headers: { Authorization: `Bearer ${tokenMhs1}` },
        });
        assert.equal(resUnduhMhs1.status, 200, 'Mahasiswa pemilik harus diizinkan mengunduh berkas');
        const unduhBuffer = Buffer.from(await resUnduhMhs1.arrayBuffer());
        assert.equal(unduhBuffer.toString(), pdfContent.toString(), 'Isi berkas unduhan harus identik');
        assert.ok(resUnduhMhs1.headers.get('content-disposition')?.includes('Skripsi_Bab1_v1.pdf'), 'Content-Disposition harus menyertakan nama file asli');

        // 5.b Dosen pembimbing mengunduh -> Berhasil 200
        const resUnduhDosen = await fetch(`${baseUrl}/api/berkas-revisi/${idBerkas1}/unduh`, {
            headers: { Authorization: `Bearer ${tokenDosen}` },
        });
        assert.equal(resUnduhDosen.status, 200, 'Dosen pembimbing harus diizinkan mengunduh berkas');

        // 5.c Mahasiswa lain yang bukan pemilik -> Ditolak 403 Forbidden
        const resUnduhMhs2 = await fetch(`${baseUrl}/api/berkas-revisi/${idBerkas1}/unduh`, {
            headers: { Authorization: `Bearer ${tokenMhs2}` },
        });
        assert.equal(resUnduhMhs2.status, 403, 'Mahasiswa lain harus ditolak 403');

        // 5.d Admin mengakses berkas revisi -> Ditolak 403 Forbidden & dicatat audit log
        const resUnduhAdmin = await fetch(`${baseUrl}/api/berkas-revisi/${idBerkas1}/unduh`, {
            headers: { Authorization: `Bearer ${tokenAdmin}` },
        });
        assert.equal(resUnduhAdmin.status, 403, 'Admin harus ditolak 403 sesuai aturan privasi berkas revisi');

        // Verifikasi audit log pencatatan AKSES_DITOLAK
        const { rows: auditRows } = await pool.query(`
            SELECT aksi FROM audit_log WHERE id_user = $1 AND aksi = 'AKSES_DITOLAK'
        `, [idAdmin]);
        assert.ok(auditRows.length > 0, 'Percobaan akses admin harus tercatat sebagai AKSES_DITOLAK di audit_log');

        // ==========================================
        // TEST 6: Checklist 4 - Mengambil Daftar Berkas Per Antrean
        // ==========================================
        const resDaftar = await fetch(`${baseUrl}/api/berkas-revisi/antrean/${idAntrian}`, {
            headers: { Authorization: `Bearer ${tokenMhs1}` },
        });
        assert.equal(resDaftar.status, 200, 'Daftar berkas revisi harus berhasil diambil');
        const daftarJson = await resDaftar.json();
        assert.equal(daftarJson.data.length, 2, 'Harus ada 2 berkas terdaftar');
        assert.equal(daftarJson.data[0].versi, 'v1');
        assert.equal(daftarJson.data[1].versi, 'v2');

        console.log('Semua pengujian berkas revisi privat & konsistensi metadata berhasil 100%!');
    } finally {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        // Bersihkan data fisik uji
        for (const p of tempFilePaths) {
            try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
        }
        await pool.end();
    }
});
