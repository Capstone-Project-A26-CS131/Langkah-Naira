require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const basicAuth = require('express-basic-auth');

const pool = require('./config/db');
const swaggerSpec = require('./config/swagger');
const renderSwaggerUiHtml = require('./config/swaggerHtml');
const authRoutes = require('./modules/auth/auth.routes');
const studentRoutes = require('./modules/students/student.routes');
const therapistRoutes = require('./modules/therapists/therapist.routes');
const bookingRoutes = require('./modules/bookings/booking.routes');
const aiRoutes = require('./modules/ai/ai.routes');
const analyticsRoutes = require('./modules/analytics/analytics.routes');
const errorHandler = require('./middleware/errorHandler');
const { errorResponse, successResponse } = require('./utils/response');

const app = express();
const PORT = process.env.PORT || 5001;

// Required behind Vercel/Render reverse proxies so rate limiters read client IP accurately
app.set('trust proxy', 1);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // allow frontend origin to load uploaded images
}));

const allowedOrigins = Array.from(new Set([
  'https://langkah-naira.vercel.app',
  'http://localhost:5173',
  ...(process.env.CLIENT_ORIGIN
    ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim().replace(/\/+$/, '')).filter(Boolean)
    : []),
]));

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const swaggerAuth = basicAuth({
  users: { [process.env.SWAGGER_USER || 'admin']: process.env.SWAGGER_PASSWORD || 'password123' },
  challenge: true,
  unauthorizedResponse: 'Akses Ditolak',
});

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.get('/', (req, res) => {
  return successResponse(res, 'Selamat datang di API Langkah Naira — Pusat Layanan & Terapi Anak Berkebutuhan Khusus LK Naira Kencana.', {
    version: '1.0.0',
    status: 'online',
    docs: '/api/docs',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  return res.status(200).json(swaggerSpec);
});

app.get(['/api/docs', '/api/docs/'], swaggerAuth, (req, res) => {
  res.removeHeader('Content-Security-Policy');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(renderSwaggerUiHtml());
});

app.get('/api/health', async (req, res, next) => {
  try {
    const dbRes = await pool.query('SELECT NOW() as current_time');
    return successResponse(res, 'Sistem dan Database berfungsi dengan baik.', {
      database: 'connected',
      neon_db_time: dbRes.rows[0].current_time,
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/therapists', therapistRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use((req, res) => {
  return errorResponse(res, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan di server.`, 'ROUTE_NOT_FOUND', 404);
});

app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server Langkah Naira running at http://localhost:${PORT}`);
  });
}

module.exports = app;
