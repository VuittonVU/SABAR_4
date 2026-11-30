const { query } = require('../configs/database');
const transaction = require('../utils/transaction');
const ApiError = require('../utils/apiError');
const { catatNotifikasi } = require('./notifikasi.service');

const kolom = `j.id_jadwal, j.id_dosen, to_char(j.tanggal, 'YYYY-MM-DD') AS tanggal,
    j.jam_mulai, j.jam_selesai, j.ruang, j.kuota_mhs, j.status_jadwal, j.durasi_menit`;

function waktu(value) {
    if (typeof value !== 'string' || !/^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/.test(value)) {
        throw ApiError.badRequest('Jam harus dalam format HH:mm atau HH:mm:ss.');
    }
    const [h, m, s = 0] = value.split(':').map(Number);
    return h * 3600 + m * 60 + s;
}

function validasi(data) {
    const parsed = typeof data.tanggal === 'string' ? new Date(data.tanggal + 'T00:00:00Z') : new Date(NaN);
    if (Number.isNaN(parsed.getTime()) || typeof data.tanggal !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.tanggal)
        || data.tanggal < '0001-01-01'
        || parsed.toISOString().slice(0, 10) !== data.tanggal) {
        throw ApiError.badRequest('Tanggal harus valid dalam format YYYY-MM-DD.');
    }
    const mulai = waktu(data.jam_mulai);
    const selesai = waktu(data.jam_selesai);
    if (selesai <= mulai) throw ApiError.badRequest('Jam selesai harus setelah jam mulai pada hari yang sama.');
    if (!Number.isInteger(data.kuota_mhs) || data.kuota_mhs < 1 || data.kuota_mhs > 2147483647
        || !Number.isInteger(data.durasi_menit) || data.durasi_menit < 1 || data.durasi_menit > 2147483647) {
        throw ApiError.badRequest('Kuota dan durasi menit wajib berupa bilangan bulat positif.');
    }
    if (!['Aktif', 'Nonaktif'].includes(data.status_jadwal)) {
        throw ApiError.badRequest('Status jadwal harus Aktif atau Nonaktif.');
    }
    if (data.ruang !== null && (typeof data.ruang !== 'string' || data.ruang.length > 100 || data.ruang.includes('\0'))) {
        throw ApiError.badRequest('Ruang maksimal 100 karakter.');
    }
}

// Semua perubahan jadwal satu dosen dikunci lewat baris pengguna yang sama.
async function kunciDosen(client, idDosen) {
    const { rows } = await client.query('SELECT id_pengguna FROM pengguna WHERE id_pengguna = $1 FOR UPDATE', [idDosen]);
    if (!rows.length) throw ApiError.notFound('Dosen tidak ditemukan.');
}

async function cekBenturan(client, idDosen, data, idJadwal = null) {
    if (data.status_jadwal !== 'Aktif') return;
    const { rows } = await client.query(`
        SELECT id_jadwal FROM jadwal_bimbingan
        WHERE id_dosen = $1 AND tanggal = $2 AND LOWER(status_jadwal) = 'aktif'
            AND jam_mulai < $4::time AND jam_selesai > $3::time
            AND ($5::bigint IS NULL OR id_jadwal <> $5)
        LIMIT 1
    `, [idDosen, data.tanggal, data.jam_mulai, data.jam_selesai, idJadwal]);
    if (rows.length) throw ApiError.conflict('Jadwal berbenturan dengan jadwal aktif dosen.');
}

async function daftar(idDosen) {
    const { rows } = await query(`
        SELECT ${kolom},
               COUNT(a.id_antrian)::int AS total_terdaftar,
               COUNT(a.id_antrian)::int AS peserta,
               GREATEST(0, j.kuota_mhs - COUNT(a.id_antrian)::int)::int AS sisa_kuota
        FROM jadwal_bimbingan j
        LEFT JOIN antrian a ON a.id_jadwal = j.id_jadwal AND a.status_antrian NOT IN ('Dibatalkan')
        WHERE j.id_dosen = $1
        GROUP BY j.id_jadwal
        ORDER BY j.tanggal, j.jam_mulai, j.id_jadwal
    `, [idDosen]);
    return rows;
}

async function daftarAktif(idPengguna = null, peran = 'Mahasiswa') {
    if (peran === 'Mahasiswa') {
        if (!idPengguna) return [];

        const { rows } = await query(`
            SELECT j.id_jadwal, j.id_dosen,
                   to_char(j.tanggal, 'YYYY-MM-DD') AS tanggal,
                   to_char(j.jam_mulai, 'HH24:MI') AS jam_mulai,
                   to_char(j.jam_selesai, 'HH24:MI') AS jam_selesai,
                   j.ruang, j.kuota_mhs, j.durasi_menit, j.status_jadwal,
                   p.nama AS nama_dosen,
                   CASE
                       WHEN j.id_dosen = m.id_pembimbing_1 THEN 1
                       WHEN j.id_dosen = m.id_pembimbing_2 THEN 2
                       ELSE NULL
                   END AS urutan_pembimbing,
                   COUNT(a.id_antrian)::int AS total_terdaftar,
                   COUNT(a.id_antrian)::int AS peserta,
                   GREATEST(0, j.kuota_mhs - COUNT(a.id_antrian)::int)::int AS sisa_kuota,
                   BOOL_OR(a.id_mahasiswa = $1) AS sudah_terdaftar
            FROM jadwal_bimbingan j
            JOIN pengguna m ON m.id_pengguna = $1
            JOIN pengguna p ON p.id_pengguna = j.id_dosen
            LEFT JOIN antrian a ON a.id_jadwal = j.id_jadwal AND a.status_antrian NOT IN ('Dibatalkan')
            WHERE LOWER(j.status_jadwal) = 'aktif'
              AND (j.id_dosen = m.id_pembimbing_1 OR j.id_dosen = m.id_pembimbing_2)
            GROUP BY j.id_jadwal, p.nama, m.id_pembimbing_1, m.id_pembimbing_2
            ORDER BY j.tanggal ASC, j.jam_mulai ASC
        `, [idPengguna]);

        return rows.map((j) => ({
            ...j,
            urutan_pembimbing: j.urutan_pembimbing ? Number(j.urutan_pembimbing) : null,
            total_terdaftar: Number(j.total_terdaftar),
            peserta: Number(j.peserta),
            sisa_kuota: Number(j.sisa_kuota),
            is_penuh: Number(j.total_terdaftar) >= j.kuota_mhs,
            sudah_terdaftar: Boolean(j.sudah_terdaftar),
        }));
    }

    const { rows } = await query(`
        SELECT j.id_jadwal, j.id_dosen,
               to_char(j.tanggal, 'YYYY-MM-DD') AS tanggal,
               to_char(j.jam_mulai, 'HH24:MI') AS jam_mulai,
               to_char(j.jam_selesai, 'HH24:MI') AS jam_selesai,
               j.ruang, j.kuota_mhs, j.durasi_menit, j.status_jadwal,
               p.nama AS nama_dosen,
               COUNT(a.id_antrian)::int AS total_terdaftar,
               COUNT(a.id_antrian)::int AS peserta,
               GREATEST(0, j.kuota_mhs - COUNT(a.id_antrian)::int)::int AS sisa_kuota,
               BOOL_OR(a.id_mahasiswa = $1) AS sudah_terdaftar
        FROM jadwal_bimbingan j
        JOIN pengguna p ON p.id_pengguna = j.id_dosen
        LEFT JOIN antrian a ON a.id_jadwal = j.id_jadwal AND a.status_antrian NOT IN ('Dibatalkan')
        WHERE LOWER(j.status_jadwal) = 'aktif'
        GROUP BY j.id_jadwal, p.nama
        ORDER BY j.tanggal ASC, j.jam_mulai ASC
    `, [idPengguna]);

    return rows.map((j) => ({
        ...j,
        urutan_pembimbing: null,
        total_terdaftar: Number(j.total_terdaftar),
        peserta: Number(j.peserta),
        sisa_kuota: Number(j.sisa_kuota),
        is_penuh: Number(j.total_terdaftar) >= j.kuota_mhs,
        sudah_terdaftar: Boolean(j.sudah_terdaftar),
    }));
}

async function ambil(client, idDosen, idJadwal, lock = false) {
    const { rows } = await client.query(`SELECT ${kolom} FROM jadwal_bimbingan j
        WHERE j.id_jadwal = $1 AND j.id_dosen = $2 ${lock ? 'FOR UPDATE' : ''}`, [idJadwal, idDosen]);
    if (!rows.length) throw ApiError.notFound('Jadwal tidak ditemukan.');
    return rows[0];
}

async function detail(idDosen, idJadwal) {
    const { rows } = await query(`
        SELECT ${kolom},
               COUNT(a.id_antrian)::int AS total_terdaftar,
               COUNT(a.id_antrian)::int AS peserta,
               GREATEST(0, j.kuota_mhs - COUNT(a.id_antrian)::int)::int AS sisa_kuota
        FROM jadwal_bimbingan j
        LEFT JOIN antrian a ON a.id_jadwal = j.id_jadwal AND a.status_antrian NOT IN ('Dibatalkan')
        WHERE j.id_jadwal = $1 AND j.id_dosen = $2
        GROUP BY j.id_jadwal
    `, [idJadwal, idDosen]);
    if (!rows.length) throw ApiError.notFound('Jadwal tidak ditemukan.');
    return rows[0];
}

async function tambah(idDosen, input) {
    const data = { status_jadwal: 'Aktif', ruang: null, ...input };
    validasi(data);
    return transaction(async (client) => {
        await kunciDosen(client, idDosen);
        await cekBenturan(client, idDosen, data);
        const { rows } = await client.query(`
            INSERT INTO jadwal_bimbingan (id_dosen, tanggal, jam_mulai, jam_selesai, ruang, kuota_mhs, status_jadwal, durasi_menit)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id_jadwal
        `, [idDosen, data.tanggal, data.jam_mulai, data.jam_selesai, data.ruang, data.kuota_mhs, data.status_jadwal, data.durasi_menit]);
        return ambil(client, idDosen, rows[0].id_jadwal);
    });
}

async function ubah(idDosen, idJadwal, input) {
    return transaction(async (client) => {
        await kunciDosen(client, idDosen);
        const lama = await ambil(client, idDosen, idJadwal, true);
        const data = { ...lama, ...input };
        validasi(data);
        const peserta = await client.query('SELECT COUNT(*)::int AS jumlah FROM antrian WHERE id_jadwal = $1 AND status_antrian <> \'Dibatalkan\'', [idJadwal]);
        if (data.kuota_mhs < peserta.rows[0].jumlah) {
            throw ApiError.conflict('Kuota tidak boleh kurang dari jumlah peserta terdaftar.');
        }
        await cekBenturan(client, idDosen, data, idJadwal);
        await client.query(`
            UPDATE jadwal_bimbingan SET tanggal=$3, jam_mulai=$4, jam_selesai=$5,
                ruang=$6, kuota_mhs=$7, status_jadwal=$8, durasi_menit=$9
            WHERE id_jadwal=$1 AND id_dosen=$2
        `, [idJadwal, idDosen, data.tanggal, data.jam_mulai, data.jam_selesai,
            data.ruang, data.kuota_mhs, data.status_jadwal, data.durasi_menit]);
        const baru = await ambil(client, idDosen, idJadwal);
        const berubah = Object.keys(input).some((key) => lama[key] !== baru[key]);
        if (berubah) {
            const { rows } = await client.query('SELECT id_antrian, id_mahasiswa FROM antrian WHERE id_jadwal=$1', [idJadwal]);
            for (const peserta of rows) {
                await catatNotifikasi({
                    idPengguna: peserta.id_mahasiswa,
                    idAntrian: peserta.id_antrian,
                    pesan: `Jadwal bimbingan #${idJadwal} diperbarui. Periksa detail jadwal terbaru.`,
                }, client);
            }
        }
        return baru;
    });
}

async function hapus(idDosen, idJadwal) {
    return transaction(async (client) => {
        await kunciDosen(client, idDosen);
        await ambil(client, idDosen, idJadwal, true);
        const { rows } = await client.query('SELECT 1 FROM antrian WHERE id_jadwal=$1 LIMIT 1', [idJadwal]);
        if (rows.length) throw ApiError.conflict('Jadwal memiliki riwayat antrean, termasuk antrean yang dibatalkan atau selesai. Jadwal tidak dapat dihapus agar riwayat bimbingan tetap tersimpan. Gunakan status Nonaktif.');
        await client.query('DELETE FROM jadwal_bimbingan WHERE id_jadwal=$1 AND id_dosen=$2', [idJadwal, idDosen]);
        return null;
    });
}

module.exports = { daftar, daftarAktif, detail, tambah, ubah, hapus };
