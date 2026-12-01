const rateLimit = require('express-rate-limit');
const { errorResponse } = require('../utils/response');

const createAuthLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_TEST !== 'true',
    handler: (req, res) => errorResponse(res, message, 'TOO_MANY_REQUESTS', 429),
  });

const loginLimiter = createAuthLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Terlalu banyak percobaan login. Silakan coba lagi dalam 15 menit.',
});

const registerLimiter = createAuthLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Terlalu banyak percobaan registrasi. Silakan coba lagi dalam 15 menit.',
});

module.exports = {
  createAuthLimiter,
  loginLimiter,
  registerLimiter,
};
