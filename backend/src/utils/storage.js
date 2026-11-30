const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const config = require('../configs/config');
const ApiError = require('./apiError');

// Pastikan direktori private object storage ada
const privateStorageDir = config.storage.revisiDir;
if (!fs.existsSync(privateStorageDir)) {
    fs.mkdirSync(privateStorageDir, { recursive: true });
}

// Konfigurasi DiskStorage untuk private storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (!fs.existsSync(privateStorageDir)) {
            fs.mkdirSync(privateStorageDir, { recursive: true });
        }
        cb(null, privateStorageDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const baseName = path.basename(file.originalname, ext)
            .replace(/[^a-zA-Z0-9_\-]/g, '_')
            .slice(0, 80);
        const uniqueSuffix = `${Date.now()}_${uuidv4().slice(0, 8)}`;
        cb(null, `${uniqueSuffix}_${baseName}${ext}`);
    },
});

// Filter tipe berkas yang diizinkan (PDF, DOCX, DOC)
const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const ekstensiDiizinkan = ['.pdf', '.docx', '.doc'];
    const mimeDiizinkan = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'application/octet-stream', // beberapa browser mengirim DOCX sebagai octet-stream
    ];

    if (!ekstensiDiizinkan.includes(ext)) {
        return cb(ApiError.badRequest('Format berkas tidak didukung. Hanya berkas PDF, DOCX, atau DOC yang diizinkan.'));
    }

    if (!mimeDiizinkan.includes(file.mimetype)) {
        return cb(ApiError.badRequest('Tipe MIME berkas tidak valid untuk dokumen PDF atau DOCX.'));
    }

    cb(null, true);
};

// Instance Multer dengan batas ukuran 20 MB (SRS)
const uploadBerkas = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: config.storage.maxFileSize, // 20 MB
        files: 1,
    },
});

/**
 * Middleware wrapper untuk menangkap galat ukuran atau tipe file dari Multer
 */
function uploadMiddleware(req, res, next) {
    uploadBerkas.single('berkas')(req, res, (err) => {
        if (err) {
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return next(ApiError.badRequest(`Ukuran berkas melebihi batas maksimum 20 MB.`));
                }
                return next(ApiError.badRequest(`Gagal mengunggah berkas: ${err.message}`));
            }
            return next(err);
        }
        next();
    });
}

/**
 * Kompensasi Rollback: Hapus berkas fisik jika transaksi database gagal
 */
async function hapusBerkasFisik(filePath) {
    if (!filePath) return;
    try {
        const targetPath = path.isAbsolute(filePath)
            ? filePath
            : path.resolve(privateStorageDir, path.basename(filePath));
        if (fs.existsSync(targetPath)) {
            await fs.promises.unlink(targetPath);
        }
    } catch (err) {
        console.error('Gagal menghapus berkas fisik saat rollback:', err);
    }
}

module.exports = {
    uploadMiddleware,
    hapusBerkasFisik,
    privateStorageDir,
};
