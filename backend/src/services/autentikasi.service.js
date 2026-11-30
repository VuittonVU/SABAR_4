const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../configs/config");
const { query } = require("../configs/database");
const ApiError = require("../utils/apiError");

function formatPembimbing(id, nama, username, emailNpm, urutan) {
    if (!id) return null;
    return {
        urutan,
        id_pengguna: id,
        nama,
        username,
        email_npm: emailNpm,
    };
}

const loginService = async ({ nim, username, password }) => {
    const identitas = String(nim ?? username ?? '').trim();
    const passwordUser = String(password ?? '');

    if (!identitas || !passwordUser) {
        throw ApiError.badRequest('NIM/NIP dan kata sandi wajib diisi.');
    }

    const { rows } = await query(`
        SELECT p.id_pengguna, p.id_role, p.status_aktif, r.nama AS role, p.username, p.kata_sandi_hash, p.nama, p.email_npm,
               p.id_pembimbing_1, p1.nama AS nama_pembimbing_1, p1.username AS username_pembimbing_1, p1.email_npm AS email_pembimbing_1,
               p.id_pembimbing_2, p2.nama AS nama_pembimbing_2, p2.username AS username_pembimbing_2, p2.email_npm AS email_pembimbing_2
        FROM pengguna p
        LEFT JOIN data_referensi r ON r.id_referensi = p.id_role
        LEFT JOIN pengguna p1 ON p1.id_pengguna = p.id_pembimbing_1
        LEFT JOIN pengguna p2 ON p2.id_pengguna = p.id_pembimbing_2
        WHERE p.username = $1 OR LOWER(p.email_npm) = LOWER($1);
    `, [identitas]);

    const user = rows[0];
    if (!user || !user.status_aktif) {
        throw ApiError.unauthorized('NIM/NIP atau kata sandi tidak valid.');
    }

    const isMatch = await bcrypt.compare(passwordUser, user.kata_sandi_hash);
    if (!isMatch) {
        throw ApiError.unauthorized('NIM/NIP atau kata sandi tidak valid.');
    }

    const token = jwt.sign(
        {
            sub: String(user.id_pengguna),
            role: user.role,
            ver: user.token_version,
        },
        config.jwt.secret,
        {
            expiresIn: config.jwt.expire || '24h',
            algorithm: 'HS256',
        }
    );

    const pembimbing1 = formatPembimbing(
        user.id_pembimbing_1, user.nama_pembimbing_1, user.username_pembimbing_1, user.email_pembimbing_1, 1,
    );
    const pembimbing2 = formatPembimbing(
        user.id_pembimbing_2, user.nama_pembimbing_2, user.username_pembimbing_2, user.email_pembimbing_2, 2,
    );

    return {
        token,
        user: {
            id_pengguna: user.id_pengguna,
            id_role: user.id_role,
            role: user.role,
            username: user.username,
            nama: user.nama,
            email_npm: user.email_npm,
            id_pembimbing_1: user.id_pembimbing_1,
            id_pembimbing_2: user.id_pembimbing_2,
            pembimbing_1: pembimbing1,
            pembimbing_2: pembimbing2,
        }
    };
};

const profilPenggunaService = async (idPengguna) => {
    const { rows } = await query(`
        SELECT p.id_pengguna, p.id_role, p.status_aktif, r.nama AS role, p.username, p.nama, p.email_npm,
               p.id_pembimbing_1, p1.nama AS nama_pembimbing_1, p1.username AS username_pembimbing_1, p1.email_npm AS email_pembimbing_1,
               p.id_pembimbing_2, p2.nama AS nama_pembimbing_2, p2.username AS username_pembimbing_2, p2.email_npm AS email_pembimbing_2
        FROM pengguna p
        LEFT JOIN data_referensi r ON r.id_referensi = p.id_role
        LEFT JOIN pengguna p1 ON p1.id_pengguna = p.id_pembimbing_1
        LEFT JOIN pengguna p2 ON p2.id_pengguna = p.id_pembimbing_2
        WHERE p.id_pengguna = $1;
    `, [idPengguna]);

    const user = rows[0];
    if (!user) {
        throw ApiError.notFound('Pengguna tidak ditemukan.');
    }

    const pembimbing1 = formatPembimbing(
        user.id_pembimbing_1, user.nama_pembimbing_1, user.username_pembimbing_1, user.email_pembimbing_1, 1,
    );
    const pembimbing2 = formatPembimbing(
        user.id_pembimbing_2, user.nama_pembimbing_2, user.username_pembimbing_2, user.email_pembimbing_2, 2,
    );

    return {
        id_pengguna: user.id_pengguna,
        id_role: user.id_role,
        role: user.role,
        username: user.username,
        nama: user.nama,
        email_npm: user.email_npm,
        status_aktif: user.status_aktif,
        id_pembimbing_1: user.id_pembimbing_1,
        id_pembimbing_2: user.id_pembimbing_2,
        pembimbing_1: pembimbing1,
        pembimbing_2: pembimbing2,
    };
};

const registerService = async ({ id_role, nama, nim, username, email, password }) => {
    const identitas = String(nim ?? username ?? '').trim();
    const namaUser = String(nama ?? '').trim();
    const emailUser = String(email ?? '').trim().toLowerCase();
    const passwordUser = String(password ?? '');

    if (!identitas || !namaUser || !emailUser || !passwordUser) {
        throw ApiError.badRequest('Semua data pendaftaran wajib diisi.');
    }

    const role = await query("SELECT id_referensi FROM data_referensi WHERE tipe='role' AND nama='Mahasiswa'");
    if (role.rows.length !== 1) throw ApiError.serviceUnavailable('Role mahasiswa belum dikonfigurasi.');
    if (id_role && String(id_role) !== String(role.rows[0].id_referensi)) {
        throw ApiError.forbidden('Pendaftaran mandiri hanya untuk mahasiswa.');
    }
    id_role = role.rows[0].id_referensi;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailUser) || emailUser.length > 100 || identitas.length > 50 || namaUser.length > 150) {
        throw ApiError.badRequest('Nama, identitas, atau email tidak valid.');
    }
    if (passwordUser.length < 8 || Buffer.byteLength(passwordUser, 'utf8') > 72) throw ApiError.badRequest('Kata sandi minimal 8 karakter dan maksimal 72 byte.');

    const existing = await query(
        `SELECT username, email_npm FROM pengguna WHERE username = $1 OR email_npm = $2;`,
        [identitas, emailUser]
    );

    if (existing.rows.length > 0) {
        if (existing.rows.some((r) => r.username === identitas)) {
            throw ApiError.conflict('NIM/NIP sudah didaftarkan.');
        }
        if (existing.rows.some((r) => r.email_npm === emailUser)) {
            throw ApiError.conflict('Email sudah didaftarkan.');
        }
    }

    const hash_password = await bcrypt.hash(passwordUser, 10);

    const insertQuery = `
        INSERT INTO pengguna 
            (id_role, username, kata_sandi_hash, nama, email_npm)
        VALUES
            ($1, $2, $3, $4, $5)
        RETURNING id_pengguna, id_role, username, nama, email_npm, created_at;
    `;

    const values = [id_role, identitas, hash_password, namaUser, emailUser];
    const result = await query(insertQuery, values);
    return result.rows[0];
};

const logoutService = async (idPengguna, ipAddress = null) => {
    if (idPengguna) {
        await query(`
            INSERT INTO audit_log (id_user, aksi, nama_tabel, id_data, ip_address, status)
            VALUES ($1, 'LOGOUT', 'pengguna', $1, $2, 'berhasil');
        `, [idPengguna, ipAddress || null]);
    }
    return true;
};

module.exports = {
    loginService,
    profilPenggunaService,
    registerService,
    logoutService,
};
