const config = require('./configs/config');
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { checkConnection } = require('./configs/database');
const requestLogger = require('./middlewares/logger.middleware');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');
const logger = require('./utils/logger');

const app = express();

app.use(cors({
  origin: config.cors.origin || '*',
}));

app.use(express.json());

// Logging setiap request HTTP yang masuk
app.use(requestLogger);

// Routing utama
app.use('/api', routes);

app.get('/', (req, res, next) => {
    if (config.env === 'production') return next();
    res.json({
        success: true,
        message: 'SABAR Backend is Running',
        data: null,
    });
});

if (config.env === 'production') {
  const path = require('node:path');
  const dist = path.resolve(__dirname, '../../frontend/dist');
  app.use(express.static(dist));
  app.get('/{*path}', (req,res,next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(dist,'index.html'));
  });
}
// Penanganan route tidak ditemukan (404)
app.use(notFoundHandler);

// Penanganan error terpusat (Global Error Handler)
app.use(errorHandler);

let server;
checkConnection().then(() => {
    server = app.listen(config.port, () => {
        logger.info(`Server berjalan di port ${config.port} dalam mode ${config.env || 'development'}`);
    });
}).catch((err) => {
    logger.error('Gagal menghubungkan ke database saat startup:', err);
    process.exit(1);
});
