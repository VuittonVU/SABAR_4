const path = require('path');
const fs = require('fs');
const { query } = require('../configs/database');
const transaction = require('../utils/transaction');
const ApiError = require('../utils/apiError');
const { idValid } = require('../middlewares/otorisasi.middleware');
const { catatNotifikasi } = require('./notifikasi.service');
const { hapusBerkasFisik, privateStorageDir } = require('../utils/storage');

/**
 * Validasi otorisasi antrean untuk mahasiswa atau dosen
 */
async function ambilValidasiAntrean(client, idAntrian, idPengguna, peran, lock = false) {
    const { rows } = await client.query(`
        SELECT a.id_antrian, a.id_mahasiswa, a.nomor_antrian, a.status_antrian,
               j.id_jadwal, j.id_dosen,
               p_mhs.nama AS nama_mahasiswa,
               p_dosen.nama AS nama_dosen
        FROM antrian a
        JOIN jadwal_bimbingan j ON j.id_jadwal = a.id_jadwal
        JOIN pengguna p_mhs ON p_mhs.id_pengguna = a.id_mahasiswa
        JOIN pengguna p_dosen ON p_dosen.id_pengguna = j.id_dosen
        WHERE a.id_antrian = $1
        ${lock ? 'FOR UPDATE OF a' : ''}
    `, [idAntrian]);

    if (!rows.length) {
        throw ApiError.notFound('Sesi antrean bimbingan tidak ditemukan.');
    }

    const antrean = rows[0];

    if (peran === 'Mahasiswa' && String(antrean.id_mahasiswa) !== String(idPengguna)) {
        throw ApiError.forbidden('Anda hanya dapat mengakses atau mengunggah berkas untuk antrean Anda sendiri.');
    }

    if (peran === 'Dosen' && String(antrean.id_dosen) !== String(idPengguna)) {
        throw ApiError.forbidden('Anda hanya dapat mengakses berkas untuk antrean mahasiswa bimbingan Anda.');
    }

    return antrean;
}

/**
 * Transaksi database dengan kompensasi storage Unggah Berkas Revisi:
 * Tahap 1: Objek fisik telah disimpan ke Private Storage oleh Multer.
 * Tahap 2: Catat metadata pada tabel berkas_revisi dalam database transaction.
 * Rollback: Jika DB gagal, hapus objek fisik di storage.
 */
async function unggahBerkas({ idPengguna, peran, idAntrian, file, statusRevisi = 'Revisi Mahasiswa' }) {
    if (!file) {
        throw ApiError.badRequest('Berkas revisi wajib disertakan.');
    }
    if (!idValid(String(idAntrian))) {
        await hapusBerkasFisik(file.path);
        throw ApiError.badRequest('ID antrean tidak valid.');
    }
    if (!idValid(String(idPengguna))) {
        await hapusBerkasFisik(file.path);
        throw ApiError.badRequest('ID pengguna tidak valid.');
    }
    if (peran === 'Admin') {
        await hapusBerkasFisik(file.path);
        throw ApiError.forbidden('Admin tidak diizinkan mengunggah berkas revisi.');
    }

    try {
        const handle = await fs.promises.open(file.path,'r');
        let header;
        try { const buffer=Buffer.alloc(8); await handle.read(buffer,0,8,0); header=buffer; } finally {await handle.close();}
        const ext=path.extname(file.originalname).toLowerCase();
        const valid = ext === '.pdf' ? header.subarray(0,5).toString() === '%PDF-'
          : ext === '.doc' ? header.toString('hex') === 'd0cf11e0a1b11ae1'
          : ext === '.docx' && header.subarray(0,4).toString('hex') === '504b0304';
        if (!valid) throw ApiError.badRequest('Isi berkas tidak sesuai format dokumen.');
        if (ext === '.docx') {
            const bytes = await fs.promises.readFile(file.path);
            const names = new Set(); let expanded=0;
            for (let i=0;i+46<=bytes.length;i++) {
                if (bytes.readUInt32LE(i)!==0x02014b50) continue;
                const length=bytes.readUInt16LE(i+28), extra=bytes.readUInt16LE(i+30), comment=bytes.readUInt16LE(i+32);
                if(i+46+length+extra+comment>bytes.length) throw ApiError.badRequest('Arsip DOCX rusak.');
                const name=bytes.subarray(i+46,i+46+length).toString('utf8');
                if(name.split('/').includes('..') || name.startsWith('/')) throw ApiError.badRequest('Arsip DOCX tidak valid.');
                expanded+=bytes.readUInt32LE(i+24); names.add(name); i+=45+length+extra+comment;
            }
            if (!names.has('[Content_Types].xml') || !names.has('word/document.xml') || expanded>100*1024*1024) throw ApiError.badRequest('Berkas bukan dokumen DOCX yang valid atau terlalu besar setelah diekstrak.');
        }
        return await transaction(async (client) => {
            // Validasi antrean dan kunci baris antrian agar nomor versi (id_antrian, versi) selalu unik
            const antrean = await ambilValidasiAntrean(client, idAntrian, idPengguna, peran, true);

            // Hitung nomor versi revisi berikutnya menggunakan MAX(versi) agar aman setelah hapus berkas
            const { rows: hitungVersi } = await client.query(`
                SELECT COALESCE(MAX(versi), 0)::int AS versi_terakhir
                FROM berkas_revisi
                WHERE id_antrian = $1
            `, [idAntrian]);

            const versiKe = (hitungVersi[0]?.versi_terakhir || 0) + 1;
            const statusLabel = statusRevisi && typeof statusRevisi === 'string'
                ? statusRevisi.trim().slice(0, 150)
                : `Revisi v${versiKe}`;

            // Simpan metadata ke tabel berkas_revisi
            const { rows: berkasRows } = await client.query(`
                INSERT INTO berkas_revisi (
                    id_antrian,
                    id_pengunggah,
                    nama_file,
                    tipe_berkas,
                    ukuran_file,
                    status_revisi,
                    storage_path,
                    versi,
                    waktu_upload
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
                RETURNING id_berkas, id_antrian, id_pengunggah, nama_file, tipe_berkas,
                          ukuran_file, status_revisi, storage_path, versi,
                          to_char(waktu_upload, 'YYYY-MM-DD HH24:MI:SS') AS waktu_upload
            `, [
                idAntrian,
                idPengguna,
                file.originalname,
                file.mimetype || 'application/octet-stream',
                file.size,
                statusLabel,
                file.filename,
                versiKe,
            ]);

            const berkas = berkasRows[0];

            // Notifikasi persisten untuk pihak terkait
            const idTujuanNotifikasi = peran === 'Mahasiswa' ? antrean.id_dosen : antrean.id_mahasiswa;
            const namaPengunggah = peran === 'Mahasiswa' ? antrean.nama_mahasiswa : antrean.nama_dosen;
            await catatNotifikasi({
                idPengguna: idTujuanNotifikasi,
                idAntrian: antrean.id_antrian,
                pesan: `${namaPengunggah} mengunggah berkas revisi baru: ${file.originalname} (v${versiKe}).`,
            }, client);

            return {
                ...berkas,
                versi_angka: berkas.versi,
                versi: `v${berkas.versi}`,
            };
        });
    } catch (err) {
        // Kompensasi Rollback: Hapus file fisik jika terjadi kesalahan
        await hapusBerkasFisik(file.path);
        throw err;
    }
}

/**
 * Mengambil detail unduhan berkas terotorisasi
 * Memverifikasi hak akses mahasiswa pemilik berkas atau dosen pembimbing terkait sebelum mengalirkan file.
 */
async function ambilDetailUnduh({ idPengguna, peran, idBerkas }) {
    if (!idValid(String(idBerkas))) {
        throw ApiError.badRequest('ID berkas tidak valid.');
    }
    if (peran === 'Admin') {
        throw ApiError.forbidden('Admin tidak diizinkan mengakses atau mengunduh berkas revisi.');
    }

    const { rows } = await query(`
        SELECT b.id_berkas, b.id_antrian, b.id_pengunggah, b.nama_file, b.tipe_berkas,
               b.ukuran_file, b.status_revisi, b.storage_path,
               to_char(b.waktu_upload, 'YYYY-MM-DD HH24:MI:SS') AS waktu_upload,
               a.id_mahasiswa, j.id_dosen
        FROM berkas_revisi b
        JOIN antrian a ON a.id_antrian = b.id_antrian
        JOIN jadwal_bimbingan j ON j.id_jadwal = a.id_jadwal
        WHERE b.id_berkas = $1
    `, [idBerkas]);

    if (!rows.length) {
        throw ApiError.notFound('Berkas revisi tidak ditemukan.');
    }

    const berkas = rows[0];

    // Otorisasi: Mahasiswa pemilik antrean/pengunggah ATAU Dosen pembimbing
    const isPemilikMahasiswa = String(berkas.id_mahasiswa) === String(idPengguna)
        || String(berkas.id_pengunggah) === String(idPengguna);
    const isDosenTerkait = String(berkas.id_dosen) === String(idPengguna);

    if (!isPemilikMahasiswa && !isDosenTerkait) {
        throw ApiError.forbidden('Anda tidak memiliki hak akses untuk mengunduh berkas revisi ini.');
    }

    // Resolusi lokasi fisik berkas di Private Object Storage
    const storagePath = berkas.storage_path || berkas.nama_file;
    const filePath = path.isAbsolute(storagePath)
        ? storagePath
        : path.resolve(privateStorageDir, storagePath);

    if (!fs.existsSync(filePath)) {
        throw ApiError.notFound('Objek berkas fisik tidak ditemukan di penyimpanan server.');
    }

    return {
        id_berkas: berkas.id_berkas,
        nama_file: berkas.nama_file,
        tipe_berkas: berkas.tipe_berkas,
        ukuran_file: berkas.ukuran_file,
        filePath,
    };
}

/**
 * Mengambil daftar berkas revisi untuk antrean tertentu
 */
async function daftarBerkasAntrean({ idPengguna, peran, idAntrian }) {
    if (!idValid(String(idAntrian))) {
        throw ApiError.badRequest('ID antrean tidak valid.');
    }
    if (peran === 'Admin') {
        throw ApiError.forbidden('Admin tidak diizinkan melihat arsip berkas revisi.');
    }

    // Validasi hak akses terhadap antrean
    await ambilValidasiAntrean({ query }, idAntrian, idPengguna, peran);

    const { rows } = await query(`
        SELECT b.id_berkas, b.id_antrian, b.id_pengunggah, b.nama_file, b.tipe_berkas,
               b.ukuran_file, b.status_revisi, b.versi,
               to_char(b.waktu_upload, 'YYYY-MM-DD HH24:MI:SS') AS waktu_upload,
               p.nama AS nama_pengunggah,
               r.nama AS peran_pengunggah
        FROM berkas_revisi b
        JOIN pengguna p ON p.id_pengguna = b.id_pengunggah
        LEFT JOIN data_referensi r ON r.id_referensi = p.id_role
        WHERE b.id_antrian = $1
        ORDER BY b.versi ASC, b.id_berkas ASC
    `, [idAntrian]);

    return rows.map((b, idx) => ({
        ...b,
        versi_angka: b.versi ?? (idx + 1),
        versi: `v${b.versi ?? (idx + 1)}`,
    }));
}

/**
 * Menghapus berkas revisi dari basis data dan media penyimpanan fisik.
 * Aturan bisnis:
 * 1. Pengguna hanya dapat menghapus berkas yang diunggah sendiri.
 * 2. Jika pengunggah adalah Mahasiswa dan Dosen pembimbing SUDAH memberikan feedback
 *    (catatan bimbingan atau lampiran dosen), maka Mahasiswa DILARANG menghapus berkas tersebut.
 */
async function hapusBerkas({ idPengguna, peran, idBerkas }) {
    if (!idValid(String(idBerkas))) {
        throw ApiError.badRequest('ID berkas tidak valid.');
    }

    const { rows } = await query(`
        SELECT b.id_berkas, b.id_antrian, b.id_pengunggah, b.nama_file, b.storage_path,
               a.id_mahasiswa, j.id_dosen
        FROM berkas_revisi b
        JOIN antrian a ON a.id_antrian = b.id_antrian
        JOIN jadwal_bimbingan j ON j.id_jadwal = a.id_jadwal
        WHERE b.id_berkas = $1
    `, [idBerkas]);

    if (!rows.length) {
        throw ApiError.notFound('Berkas revisi tidak ditemukan.');
    }

    const berkas = rows[0];

    // Otorisasi: hanya pengunggah yang berhak menghapus berkas
    if (String(berkas.id_pengunggah) !== String(idPengguna)) {
        throw ApiError.forbidden('Anda hanya dapat menghapus berkas yang Anda unggah sendiri.');
    }

    // Aturan khusus: Mahasiswa tidak boleh menghapus jika dosen sudah memberi feedback
    if (peran === 'Mahasiswa') {
        const { rows: cekFeedback } = await query(`
            SELECT
                (SELECT COUNT(*)::int FROM catatan_bimbingan WHERE id_antrian = $1) AS total_catatan,
                (SELECT COUNT(*)::int FROM berkas_revisi WHERE id_antrian = $1 AND id_pengunggah = $2) AS total_berkas_dosen
        `, [berkas.id_antrian, berkas.id_dosen]);

        const sudahAdaFeedback = (cekFeedback[0]?.total_catatan || 0) > 0 || (cekFeedback[0]?.total_berkas_dosen || 0) > 0;
        if (sudahAdaFeedback) {
            throw ApiError.forbidden('Berkas revisi tidak dapat dihapus karena dosen pembimbing telah memberikan catatan / evaluasi bimbingan.');
        }
    }

    // Hapus record dari database
    await query('DELETE FROM berkas_revisi WHERE id_berkas = $1', [idBerkas]);

    // Hapus berkas fisik dari storage
    const storagePath = berkas.storage_path || berkas.nama_file;
    const filePath = path.isAbsolute(storagePath)
        ? storagePath
        : path.resolve(privateStorageDir, storagePath);
    await hapusBerkasFisik(filePath);

    return { id_berkas: berkas.id_berkas, id_antrian: berkas.id_antrian };
}

/**
 * Mengubah keterangan / status revisi berkas.
 * Aturan bisnis:
 * 1. Pengguna hanya dapat mengubah keterangan berkas yang diunggah sendiri.
 * 2. Jika pengunggah adalah Mahasiswa dan Dosen pembimbing SUDAH memberikan feedback,
 *    maka Mahasiswa DILARANG mengubah berkas tersebut.
 */
async function ubahKeteranganBerkas({ idPengguna, peran, idBerkas, statusRevisi }) {
    if (!idValid(String(idBerkas))) {
        throw ApiError.badRequest('ID berkas tidak valid.');
    }
    if (!statusRevisi || typeof statusRevisi !== 'string' || !statusRevisi.trim()) {
        throw ApiError.badRequest('Keterangan revisi tidak boleh kosong.');
    }

    const { rows } = await query(`
        SELECT b.id_berkas, b.id_antrian, b.id_pengunggah, b.nama_file,
               a.id_mahasiswa, j.id_dosen
        FROM berkas_revisi b
        JOIN antrian a ON a.id_antrian = b.id_antrian
        JOIN jadwal_bimbingan j ON j.id_jadwal = a.id_jadwal
        WHERE b.id_berkas = $1
    `, [idBerkas]);

    if (!rows.length) {
        throw ApiError.notFound('Berkas revisi tidak ditemukan.');
    }

    const berkas = rows[0];

    if (String(berkas.id_pengunggah) !== String(idPengguna)) {
        throw ApiError.forbidden('Anda hanya dapat mengubah keterangan berkas yang Anda unggah sendiri.');
    }

    if (peran === 'Mahasiswa') {
        const { rows: cekFeedback } = await query(`
            SELECT
                (SELECT COUNT(*)::int FROM catatan_bimbingan WHERE id_antrian = $1) AS total_catatan,
                (SELECT COUNT(*)::int FROM berkas_revisi WHERE id_antrian = $1 AND id_pengunggah = $2) AS total_berkas_dosen
        `, [berkas.id_antrian, berkas.id_dosen]);

        const sudahAdaFeedback = (cekFeedback[0]?.total_catatan || 0) > 0 || (cekFeedback[0]?.total_berkas_dosen || 0) > 0;
        if (sudahAdaFeedback) {
            throw ApiError.forbidden('Berkas revisi tidak dapat diubah karena dosen pembimbing telah memberikan catatan / evaluasi bimbingan.');
        }
    }

    const labelClean = statusRevisi.trim().slice(0, 150);
    const { rows: updatedRows } = await query(`
        UPDATE berkas_revisi
        SET status_revisi = $2
        WHERE id_berkas = $1
        RETURNING id_berkas, id_antrian, nama_file, status_revisi
    `, [idBerkas, labelClean]);

    return updatedRows[0];
}

module.exports = {
    unggahBerkas,
    ambilDetailUnduh,
    daftarBerkasAntrean,
    hapusBerkas,
    ubahKeteranganBerkas,
};
