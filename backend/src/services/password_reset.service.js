const crypto = require('node:crypto');
const nodemailer = require('nodemailer');
const { query } = require('../configs/database');
const transaction = require('../utils/transaction');
const ApiError = require('../utils/apiError');
const bcrypt = require('bcryptjs');
const hash = token => crypto.createHash('sha256').update(token).digest('hex');
const message = 'Jika email terdaftar dan akun aktif, tautan pemulihan telah dikirim. Periksa kotak masuk Anda.';
async function request(email) {
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) throw ApiError.badRequest('Email tidak valid.');
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM || !process.env.CLIENT_URL) throw ApiError.serviceUnavailable('Pemulihan belum tersedia. Hubungi administrator untuk konfigurasi email.');
  const base = new URL(process.env.CLIENT_URL);
  if (process.env.NODE_ENV === 'production' && base.protocol !== 'https:') throw ApiError.serviceUnavailable('Pemulihan memerlukan HTTPS.');
  const { rows } = await query('SELECT id_pengguna FROM pengguna WHERE lower(email_npm)=lower($1) AND status_aktif=true', [email.trim()]);
  if (!rows.length) return message;
  const token = crypto.randomBytes(32).toString('hex');
  await transaction(async client => {
    await client.query('SELECT id_pengguna FROM pengguna WHERE id_pengguna=$1 FOR UPDATE', [rows[0].id_pengguna]);
    await client.query('DELETE FROM password_reset WHERE id_pengguna=$1 OR expires_at < NOW()', [rows[0].id_pengguna]);
    await client.query("INSERT INTO password_reset(token_hash,id_pengguna,expires_at) VALUES ($1,$2,NOW()+INTERVAL '15 minutes')", [hash(token), rows[0].id_pengguna]);
  });
  const url = new URL('/reset-kata-sandi', base);
  url.hash = `token=${token}`;
  try {
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === 'true', auth: process.env.SMTP_USER ? {user: process.env.SMTP_USER, pass: process.env.SMTP_PASS} : undefined, connectionTimeout: 10000, socketTimeout: 15000 });
    await transport.sendMail({ from: process.env.SMTP_FROM, to: email.trim(), subject: 'Pemulihan kata sandi SABAR', text: `Buka tautan ini dalam 15 menit untuk mengganti kata sandi: ${url.href}\nAbaikan jika Anda tidak meminta pemulihan.` });
  } catch {
    await query('DELETE FROM password_reset WHERE token_hash=$1', [hash(token)]);
    throw ApiError.serviceUnavailable('Email pemulihan gagal dikirim. Coba lagi nanti.');
  }
  return message;
}
async function reset(token, password) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw ApiError.badRequest('Tautan pemulihan tidak valid.');
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password,'utf8') > 72) throw ApiError.badRequest('Kata sandi minimal 8 karakter dan maksimal 72 byte.');
  const digest = hash(token);
  const passwordHash = await bcrypt.hash(password,10);
  return transaction(async client => {
    const {rows} = await client.query('SELECT id_pengguna FROM password_reset WHERE token_hash=$1 AND expires_at > NOW()', [digest]);
    if (!rows.length) throw ApiError.badRequest('Tautan tidak valid atau kedaluwarsa.');
    await client.query('SELECT id_pengguna FROM pengguna WHERE id_pengguna=$1 FOR UPDATE', [rows[0].id_pengguna]);
    const consumed = await client.query('DELETE FROM password_reset WHERE token_hash=$1 AND expires_at > NOW() RETURNING id_pengguna',[digest]);
    if (!consumed.rows.length) throw ApiError.badRequest('Tautan sudah digunakan atau kedaluwarsa.');
    await client.query('UPDATE pengguna SET kata_sandi_hash=$2, token_version=token_version+1 WHERE id_pengguna=$1 AND status_aktif=true',[rows[0].id_pengguna,passwordHash]);
    await client.query('DELETE FROM password_reset WHERE id_pengguna=$1',[rows[0].id_pengguna]);
  });
}
module.exports = { request, reset };
