const express = require("express");
const router = express.Router();

const AuthController = require("../controllers/autentikasi.controller");
const { autentikasi } = require("../middlewares/otorisasi.middleware");

router.post(
    '/login',
    require('../middlewares/auth_limit.middleware'),
    AuthController.login
);

router.post(
    '/register',
    require('../middlewares/auth_limit.middleware'),
    AuthController.register
);

router.get(
    '/me',
    autentikasi,
    AuthController.me
);

router.post(
    '/logout',
    (req, res, next) => {
        const authHeader = req.get('authorization');
        if (authHeader) {
            return autentikasi(req, res, (err) => {
                if (err) {
                    // Jika token invalid/expired saat logout, tetap izinkan proses logout selesai
                    return AuthController.logout(req, res, next);
                }
                return AuthController.logout(req, res, next);
            });
        }
        return AuthController.logout(req, res, next);
    }
);

const resetService = require('../services/password_reset.service');
const { sendSuccess } = require('../utils/apiResponse');
router.post('/forgot-password', require('../middlewares/auth_limit.middleware'), async (req,res,next) => {
    try { return sendSuccess(res,await resetService.request(req.body?.email),null); } catch(err) {next(err);}
});
router.post('/reset-password', require('../middlewares/auth_limit.middleware'), async (req,res,next) => {
    try { await resetService.reset(req.body?.token,req.body?.password); return sendSuccess(res,'Kata sandi diperbarui. Silakan masuk kembali.',null); } catch(err) {next(err);}
});
module.exports = router;
