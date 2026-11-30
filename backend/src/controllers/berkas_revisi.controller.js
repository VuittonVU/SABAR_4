const fs = require('fs');
const berkasService = require('../services/berkas_revisi.service');
const ApiError = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');

/**
 * Controller untuk mengunggah berkas revisi baru
 */
async function unggah(req, res, next) {
    try {
        const idAntrian = req.body?.id_antrian;
        const statusRevisi = req.body?.status_revisi;

        if (!idAntrian) {
            await require('../utils/storage').hapusBerkasFisik(req.file?.path);
            return next(ApiError.badRequest('ID antrean wajib disertakan.'));
        }
        if (!req.file) {
            return next(ApiError.badRequest('Berkas revisi wajib dipilih.'));
        }

        const data = await berkasService.unggahBerkas({
            idPengguna: res.locals.idPengguna,
            peran: res.locals.peran,
            idAntrian: String(idAntrian),
            file: req.file,
            statusRevisi,
        });

        return sendSuccess(res, 'Berkas revisi berhasil diunggah.', data, 201);
    } catch (err) {
        next(err);
    }
}

/**
 * Controller untuk mengunduh berkas revisi secara terotorisasi (streaming file)
 */
async function unduh(req, res, next) {
    try {
        const idBerkas = req.params.idBerkas;
        const data = await berkasService.ambilDetailUnduh({
            idPengguna: res.locals.idPengguna,
            peran: res.locals.peran,
            idBerkas: String(idBerkas),
        });

        // Mengalirkan berkas secara aman dengan header Content-Disposition
        res.setHeader('Content-Type', data.tipe_berkas || 'application/octet-stream');
        res.setHeader('Content-Length', data.ukuran_file);
        return res.download(data.filePath, data.nama_file, (err) => {
            if (err && !res.headersSent) {
                next(err);
            }
        });
    } catch (err) {
        next(err);
    }
}

/**
 * Controller untuk mengambil daftar berkas revisi pada sesi antrean tertentu
 */
async function daftarPerAntrean(req, res, next) {
    try {
        const idAntrian = req.params.idAntrian;
        const data = await berkasService.daftarBerkasAntrean({
            idPengguna: res.locals.idPengguna,
            peran: res.locals.peran,
            idAntrian: String(idAntrian),
        });

        return sendSuccess(res, 'Daftar berkas revisi berhasil diambil.', data);
    } catch (err) {
        next(err);
    }
}

/**
 * Controller untuk menghapus berkas revisi
 */
async function hapus(req, res, next) {
    try {
        const idBerkas = req.params.idBerkas;
        const data = await berkasService.hapusBerkas({
            idPengguna: res.locals.idPengguna,
            peran: res.locals.peran,
            idBerkas: String(idBerkas),
        });

        return sendSuccess(res, 'Berkas revisi berhasil dihapus.', data);
    } catch (err) {
        next(err);
    }
}

/**
 * Controller untuk mengubah keterangan berkas revisi
 */
async function ubahKeterangan(req, res, next) {
    try {
        const idBerkas = req.params.idBerkas;
        const statusRevisi = req.body?.status_revisi;
        const data = await berkasService.ubahKeteranganBerkas({
            idPengguna: res.locals.idPengguna,
            peran: res.locals.peran,
            idBerkas: String(idBerkas),
            statusRevisi,
        });

        return sendSuccess(res, 'Keterangan berkas berhasil diperbarui.', data);
    } catch (err) {
        next(err);
    }
}

module.exports = {
    unggah,
    unduh,
    daftarPerAntrean,
    hapus,
    ubahKeterangan,
};
