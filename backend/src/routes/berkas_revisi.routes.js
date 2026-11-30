const router = require('express').Router();
const { autentikasi, otorisasi, idValid } = require('../middlewares/otorisasi.middleware');
const auditService = require('../services/admin_audit.service');
const controller = require('../controllers/berkas_revisi.controller');
const { uploadMiddleware } = require('../utils/storage');
const ApiError = require('../utils/apiError');

router.use(autentikasi);

// Interceptor untuk menolak dan mencatat jika Admin mencoba mengakses berkas revisi
router.use(async (req, res, next) => {
    if (res.locals.peran !== 'Admin') return next();

    const id = /^\/([1-9][0-9]{0,18})(?:\/|$)/.exec(req.path)?.[1];
    try {
        await auditService.catatAksesDitolak(
            res.locals.idPengguna,
            idValid(id) ? id : null,
            req.ip,
        );
        return next(ApiError.forbidden('Admin tidak diizinkan mengakses atau mengunduh berkas revisi.'));
    } catch (err) {
        return next(err);
    }
});

// Hanya Mahasiswa dan Dosen yang diizinkan mengakses berkas revisi
router.use(otorisasi('Mahasiswa', 'Dosen'));

// Endpoint unggah berkas revisi (Mahasiswa / Dosen)
router.post('/upload', uploadMiddleware, controller.unggah);
router.post('/', uploadMiddleware, controller.unggah);

// Endpoint unduhan terotorisasi
router.get('/:idBerkas/unduh', controller.unduh);
router.get('/:idBerkas', controller.unduh);

// Endpoint daftar berkas revisi per antrean
router.get('/antrean/:idAntrian', controller.daftarPerAntrean);

// Endpoint hapus dan ubah keterangan berkas revisi
router.delete('/:idBerkas', controller.hapus);
router.patch('/:idBerkas', controller.ubahKeterangan);

module.exports = router;
