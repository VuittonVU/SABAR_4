const bcrypt = require('bcryptjs');
const { pool } = require('../configs/database');
const ApiError = require('../utils/apiError');

const kolomPenggunaDetail = `
    p.id_pengguna, p.id_role, r.nama AS role, p.username, p.nama, p.email_npm,
    p.status_aktif, p.created_at,
    p.id_pembimbing_1, p1.nama AS nama_pembimbing_1,
    p.id_pembimbing_2, p2.nama AS nama_pembimbing_2
`;
const kolomReferensi = 'id_referensi, tipe, nama, nilai, detail_info';

async function ambilPenggunaDenganDetail(client, idPengguna) {
    const { rows } = await client.query(`
        SELECT ${kolomPenggunaDetail}
        FROM pengguna p
        LEFT JOIN data_referensi r ON r.id_referensi = p.id_role
        LEFT JOIN pengguna p1 ON p1.id_pengguna = p.id_pembimbing_1
        LEFT JOIN pengguna p2 ON p2.id_pengguna = p.id_pembimbing_2
        WHERE p.id_pengguna = $1;
    `, [idPengguna]);
    return rows[0] || null;
}

async function dalamTransaksi(work) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await work(client);
        await client.query('COMMIT');
        return result;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

async function catat(client, idUser, aksi, namaTabel, idData, ipAddress, status = 'berhasil') {
    await client.query(`
        INSERT INTO audit_log (id_user, aksi, nama_tabel, id_data, ip_address, status)
        VALUES ($1, $2, $3, $4, $5, $6);
    `, [idUser, aksi, namaTabel, idData, ipAddress || null, status]);
}

async function validasiRole(client, idRole) {
    const { rows } = await client.query(
        `SELECT id_referensi, nama FROM data_referensi WHERE id_referensi = $1 AND tipe = 'role'`,
        [idRole],
    );
    if (!rows.length) throw ApiError.badRequest('Role pengguna tidak valid.');
    return rows[0];
}

async function validasiPembimbing(client, idPengguna, roleNama, idPembimbing1, idPembimbing2) {
    const p1 = idPembimbing1 === undefined || idPembimbing1 === '' ? null : idPembimbing1;
    const p2 = idPembimbing2 === undefined || idPembimbing2 === '' ? null : idPembimbing2;

    if (roleNama !== 'Mahasiswa') {
        if (p1 !== null || p2 !== null) {
            throw ApiError.badRequest('Hanya pengguna dengan peran Mahasiswa yang dapat memiliki dosen pembimbing.');
        }
        return { p1: null, p2: null };
    }

    if (p1 !== null && p2 !== null && String(p1) === String(p2)) {
        throw ApiError.badRequest('Dosen Pembimbing 1 dan Dosen Pembimbing 2 harus berbeda.');
    }

    if (idPengguna !== null && idPengguna !== undefined) {
        if ((p1 !== null && String(p1) === String(idPengguna))
            || (p2 !== null && String(p2) === String(idPengguna))) {
            throw ApiError.badRequest('Mahasiswa tidak dapat menjadi dosen pembimbing bagi dirinya sendiri.');
        }
    }

    const daftarId = [p1, p2].filter((id) => id !== null).map(String);
    if (daftarId.length > 0) {
        const { rows } = await client.query(`
            SELECT p.id_pengguna::text AS id_pengguna
            FROM pengguna p
            JOIN data_referensi r ON r.id_referensi = p.id_role
            WHERE p.id_pengguna = ANY($1::bigint[])
              AND r.tipe = 'role'
              AND r.nama = 'Dosen'
              AND p.status_aktif = TRUE;
        `, [daftarId]);

        const validIds = new Set(rows.map((r) => r.id_pengguna));
        if (daftarId.some((id) => !validIds.has(id))) {
            throw ApiError.badRequest('Dosen pembimbing yang dipilih tidak valid atau bukan akun Dosen aktif.');
        }
    }

    return { p1, p2 };
}

async function daftarPengguna(idAdmin, ipAddress) {
    return dalamTransaksi(async (client) => {
        const { rows } = await client.query(`
            SELECT ${kolomPenggunaDetail}
            FROM pengguna p
            LEFT JOIN data_referensi r ON r.id_referensi = p.id_role
            LEFT JOIN pengguna p1 ON p1.id_pengguna = p.id_pembimbing_1
            LEFT JOIN pengguna p2 ON p2.id_pengguna = p.id_pembimbing_2
            ORDER BY p.id_pengguna;
        `);
        await catat(client, idAdmin, 'DAFTAR', 'pengguna', null, ipAddress);
        return rows;
    });
}

async function buatPengguna(idAdmin, data, ipAddress) {
    const hash = await bcrypt.hash(data.password, 10);
    return dalamTransaksi(async (client) => {
        const role = await validasiRole(client, data.id_role);
        const { p1, p2 } = await validasiPembimbing(
            client,
            null,
            role.nama,
            data.id_pembimbing_1 ?? null,
            data.id_pembimbing_2 ?? null,
        );
        const { rows } = await client.query(`
            INSERT INTO pengguna (id_role, username, kata_sandi_hash, nama, email_npm, id_pembimbing_1, id_pembimbing_2)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING id_pengguna;
        `, [data.id_role, data.username.trim(), hash, data.nama.trim(), data.email_npm.trim().toLowerCase(), p1, p2]);
        await catat(client, idAdmin, 'BUAT', 'pengguna', rows[0].id_pengguna, ipAddress);
        return ambilPenggunaDenganDetail(client, rows[0].id_pengguna);
    });
}

async function ubahPengguna(idAdmin, idPengguna, data, ipAddress) {
    const values = [];
    const updates = [];
    const kolom = { id_role: 'id_role', username: 'username', nama: 'nama', email_npm: 'email_npm' };

    for (const [field, column] of Object.entries(kolom)) {
        if (data[field] !== undefined) {
            if (field === 'id_role') {
                values.push(data[field]);
            } else {
                const normalized = field === 'email_npm' ? data[field].trim().toLowerCase() : data[field].trim();
                values.push(normalized);
            }
            updates.push(`${column} = $${values.length}`);
        }
    }
    if (data.password !== undefined) {
        values.push(await bcrypt.hash(data.password, 10));
        updates.push(`kata_sandi_hash = $${values.length}`);
    }

    return dalamTransaksi(async (client) => {
        const { rows: existingRows } = await client.query(`
            SELECT p.id_pengguna, p.id_role, r.nama AS role, p.id_pembimbing_1, p.id_pembimbing_2
            FROM pengguna p
            LEFT JOIN data_referensi r ON r.id_referensi = p.id_role
            WHERE p.id_pengguna = $1
            FOR UPDATE OF p;
        `, [idPengguna]);

        if (!existingRows.length) throw ApiError.notFound('Pengguna tidak ditemukan.');
        const existing = existingRows[0];

        let targetRoleNama = existing.role;
        if (data.id_role !== undefined) {
            const roleBaru = await validasiRole(client, data.id_role);
            targetRoleNama = roleBaru.nama;
        }

        if (existing.role === 'Dosen' && targetRoleNama !== 'Dosen') {
            const { rowCount } = await client.query(
                `SELECT 1 FROM pengguna WHERE id_pembimbing_1 = $1 OR id_pembimbing_2 = $1 LIMIT 1`,
                [idPengguna],
            );
            if (rowCount > 0) {
                throw ApiError.conflict('Dosen ini masih ditetapkan sebagai pembimbing mahasiswa. Ubah pembimbing mahasiswa terkait terlebih dahulu.');
            }
        }

        const pembimbingDiubah = data.id_pembimbing_1 !== undefined || data.id_pembimbing_2 !== undefined;
        if (targetRoleNama === 'Mahasiswa') {
            if (pembimbingDiubah) {
                const effP1 = data.id_pembimbing_1 !== undefined ? data.id_pembimbing_1 : existing.id_pembimbing_1;
                const effP2 = data.id_pembimbing_2 !== undefined ? data.id_pembimbing_2 : existing.id_pembimbing_2;
                const { p1, p2 } = await validasiPembimbing(client, idPengguna, targetRoleNama, effP1, effP2);
                if (data.id_pembimbing_1 !== undefined) {
                    values.push(p1);
                    updates.push(`id_pembimbing_1 = $${values.length}`);
                }
                if (data.id_pembimbing_2 !== undefined) {
                    values.push(p2);
                    updates.push(`id_pembimbing_2 = $${values.length}`);
                }
            }
        } else {
            if ((data.id_pembimbing_1 !== undefined && data.id_pembimbing_1 !== null)
                || (data.id_pembimbing_2 !== undefined && data.id_pembimbing_2 !== null)) {
                throw ApiError.badRequest('Hanya pengguna dengan peran Mahasiswa yang dapat memiliki dosen pembimbing.');
            }
            if (existing.id_pembimbing_1 !== null || existing.id_pembimbing_2 !== null || pembimbingDiubah) {
                values.push(null);
                updates.push(`id_pembimbing_1 = $${values.length}`);
                values.push(null);
                updates.push(`id_pembimbing_2 = $${values.length}`);
            }
        }

        values.push(idPengguna);
        await client.query(`
            UPDATE pengguna
            SET ${updates.join(', ')}
            WHERE id_pengguna = $${values.length};
        `, values);
        await catat(client, idAdmin, 'UBAH', 'pengguna', idPengguna, ipAddress);
        return ambilPenggunaDenganDetail(client, idPengguna);
    });
}

async function aturPembimbingMahasiswa(idAdmin, idMahasiswa, data, ipAddress) {
    return dalamTransaksi(async (client) => {
        const { rows: existingRows } = await client.query(`
            SELECT p.id_pengguna, r.nama AS role, p.id_pembimbing_1, p.id_pembimbing_2
            FROM pengguna p
            LEFT JOIN data_referensi r ON r.id_referensi = p.id_role
            WHERE p.id_pengguna = $1
            FOR UPDATE OF p;
        `, [idMahasiswa]);

        if (!existingRows.length) throw ApiError.notFound('Pengguna tidak ditemukan.');
        const existing = existingRows[0];

        if (existing.role !== 'Mahasiswa') {
            throw ApiError.badRequest('Penetapan dosen pembimbing hanya berlaku untuk pengguna dengan peran Mahasiswa.');
        }

        const effP1 = data.id_pembimbing_1 !== undefined ? data.id_pembimbing_1 : existing.id_pembimbing_1;
        const effP2 = data.id_pembimbing_2 !== undefined ? data.id_pembimbing_2 : existing.id_pembimbing_2;
        const { p1, p2 } = await validasiPembimbing(client, idMahasiswa, 'Mahasiswa', effP1, effP2);

        await client.query(`
            UPDATE pengguna
            SET id_pembimbing_1 = $1, id_pembimbing_2 = $2
            WHERE id_pengguna = $3;
        `, [p1, p2, idMahasiswa]);

        await catat(client, idAdmin, 'ATUR_PEMBIMBING', 'pengguna', idMahasiswa, ipAddress);
        return ambilPenggunaDenganDetail(client, idMahasiswa);
    });
}

async function ubahStatusPengguna(idAdmin, idPengguna, statusAktif, ipAddress) {
    return dalamTransaksi(async (client) => {
        const { rowCount } = await client.query(`
            UPDATE pengguna
            SET status_aktif = $1
            WHERE id_pengguna = $2;
        `, [statusAktif, idPengguna]);
        if (!rowCount) throw ApiError.notFound('Pengguna tidak ditemukan.');
        await catat(
            client,
            idAdmin,
            statusAktif ? 'AKTIFKAN' : 'NONAKTIFKAN',
            'pengguna',
            idPengguna,
            ipAddress,
        );
        return ambilPenggunaDenganDetail(client, idPengguna);
    });
}

async function daftarReferensi(idAdmin, ipAddress) {
    return dalamTransaksi(async (client) => {
        const { rows } = await client.query(`
            SELECT ${kolomReferensi}
            FROM data_referensi
            ORDER BY id_referensi;
        `);
        await catat(client, idAdmin, 'DAFTAR', 'data_referensi', null, ipAddress);
        return rows;
    });
}

async function buatReferensi(idAdmin, data, ipAddress) {
    return dalamTransaksi(async (client) => {
        const { rows } = await client.query(`
            INSERT INTO data_referensi (tipe, nama, nilai, detail_info)
            VALUES ($1, $2, $3, $4)
            RETURNING ${kolomReferensi};
        `, [data.tipe.trim(), data.nama.trim(), data.nilai ?? null, data.detail_info ?? null]);
        await catat(client, idAdmin, 'BUAT', 'data_referensi', rows[0].id_referensi, ipAddress);
        return rows[0];
    });
}

async function ubahReferensi(idAdmin, idReferensi, data, ipAddress) {
    const kolom = { tipe: 'tipe', nama: 'nama', nilai: 'nilai', detail_info: 'detail_info' };
    const values = [];
    const updates = [];
    for (const [field, column] of Object.entries(kolom)) {
        if (data[field] !== undefined) {
            values.push(typeof data[field] === 'string' && ['tipe', 'nama'].includes(field)
                ? data[field].trim()
                : data[field]);
            updates.push(`${column} = $${values.length}`);
        }
    }

    return dalamTransaksi(async (client) => {
        values.push(idReferensi);
        const { rows } = await client.query(`
            UPDATE data_referensi
            SET ${updates.join(', ')}
            WHERE id_referensi = $${values.length}
            RETURNING ${kolomReferensi};
        `, values);
        if (!rows[0]) throw ApiError.notFound('Data referensi tidak ditemukan.');
        await catat(client, idAdmin, 'UBAH', 'data_referensi', idReferensi, ipAddress);
        return rows[0];
    });
}

async function hapusReferensi(idAdmin, idReferensi, ipAddress) {
    return dalamTransaksi(async (client) => {
        const { rowCount } = await client.query(
            'DELETE FROM data_referensi WHERE id_referensi = $1',
            [idReferensi],
        );
        if (!rowCount) throw ApiError.notFound('Data referensi tidak ditemukan.');
        await catat(client, idAdmin, 'HAPUS', 'data_referensi', idReferensi, ipAddress);
        return { id_referensi: idReferensi };
    });
}

async function catatAksesDitolak(idUser, idData, ipAddress) {
    await pool.query(`
        INSERT INTO audit_log (id_user, aksi, nama_tabel, id_data, ip_address, status)
        VALUES ($1, 'AKSES_DITOLAK', 'berkas_revisi', $2, $3, 'ditolak');
    `, [idUser, idData, ipAddress || null]);
}

async function daftarAuditLog(idAdmin) {
    const { rows } = await pool.query(`
        SELECT a.id_log, a.id_user, p.nama AS nama_user, p.username,
               a.aksi, a.nama_tabel, a.id_data, a.ip_address, a.status,
               to_char(a.waktu, 'YYYY-MM-DD HH24:MI:SS') AS waktu
        FROM audit_log a
        LEFT JOIN pengguna p ON p.id_pengguna = a.id_user
        ORDER BY a.id_log DESC
        LIMIT 100;
    `);
    return rows;
}

module.exports = {
    daftarPengguna,
    buatPengguna,
    ubahPengguna,
    aturPembimbingMahasiswa,
    ubahStatusPengguna,
    daftarReferensi,
    buatReferensi,
    ubahReferensi,
    hapusReferensi,
    daftarAuditLog,
    catatAksesDitolak,
};
