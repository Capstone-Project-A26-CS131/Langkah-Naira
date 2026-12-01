const express = require('express');
const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');
const { createAuthLimiter } = require('../src/middleware/rateLimiter');

describe('Authentication API (/api/auth)', () => {
  const uniqueSuffix = Date.now();
  const testUser = {
    name: 'Wali Murid Test',
    email: `wali.test.${uniqueSuffix}@example.com`,
    password: 'Password123!',
    phone: '081234567890',
    role: 'parent',
  };
  const therapistEmail = `terapis.test.${uniqueSuffix}@example.com`;

  let tokenParent = '';
  let tokenAdmin = '';

  beforeAll(async () => {
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@lknaira.id', password: 'Admin@1234' });
    tokenAdmin = adminLogin.body.data.token;
  });

  afterAll(async () => {
    await pool.query('DELETE FROM users WHERE email IN ($1, $2)', [testUser.email, therapistEmail]);
    await pool.end();
  });

  describe('POST /api/auth/register', () => {
    test('[+] Berhasil mendaftarkan akun parent baru (201)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testUser.email);
      expect(res.body.data.user.role).toBe('parent');
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user).not.toHaveProperty('password');

      tokenParent = res.body.data.token;
    });

    test('[-] Gagal mendaftar dengan role therapist atau admin dari publik (400 Validasi Joi)', async () => {
      const resTherapist = await request(app)
        .post('/api/auth/register')
        .send({
          ...testUser,
          email: `terapis.public.${Date.now()}@example.com`,
          role: 'therapist',
        });

      expect(resTherapist.statusCode).toBe(400);
      expect(resTherapist.body.error).toBe('VALIDATION_ERROR');
    });

    test('[-] Gagal mendaftar dengan email yang sama / duplikat (409)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send(testUser);

      expect(res.statusCode).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe('EMAIL_ALREADY_EXISTS');
    });

    test('[-] Gagal mendaftar jika nama kurang dari 3 karakter (400 Validasi Joi)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          ...testUser,
          name: 'Al',
          email: `wali.invalid.${Date.now()}@example.com`,
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    test('[-] Gagal mendaftar jika password kurang dari 6 karakter (400 Validasi Joi)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          ...testUser,
          email: `wali.shortpass.${Date.now()}@example.com`,
          password: '123',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    test('[-] Gagal mendaftar jika password tidak memenuhi kompleksitas huruf besar, kecil, dan angka (400)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          ...testUser,
          email: `wali.weakpass.${Date.now()}@example.com`,
          password: 'password123',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/users (Admin Only)', () => {
    test('[-] Parent dilarang membuat akun therapist (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/auth/users')
        .set('Authorization', `Bearer ${tokenParent}`)
        .send({
          name: 'Terapis Baru',
          email: therapistEmail,
          password: 'Password123!',
          role: 'therapist',
        });

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    test('[+] Admin berhasil membuat akun therapist baru (201)', async () => {
      const res = await request(app)
        .post('/api/auth/users')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          name: 'Terapis Baru',
          email: therapistEmail,
          password: 'Password123!',
          role: 'therapist',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('therapist');
      expect(res.body.data.user).not.toHaveProperty('password');
    });
  });

  describe('POST /api/auth/login', () => {
    test('[+] Berhasil login dengan email dan password yang benar (200)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user.email).toBe(testUser.email);
    });

    test('[-] Gagal login jika password salah (401)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: 'PasswordSalahTotal!',
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe('INVALID_CREDENTIALS');
    });

    test('[-] Gagal login jika email tidak terdaftar (401)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'email.palsu.tidakada@example.com',
          password: 'Password123',
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('GET /api/auth/me', () => {
    test('[+] Berhasil mengambil profil diri dengan Bearer token valid (200)', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tokenParent}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testUser.email);
    });

    test('[-] Gagal jika request tanpa header Authorization (401)', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('UNAUTHORIZED');
    });

    test('[-] Gagal jika token palsu / tidak valid (401)', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer token_palsu_random_xyz');

      expect(res.statusCode).toBe(401);
      expect(res.body.error).toBe('INVALID_TOKEN');
    });
  });

  describe('Rate Limiter Middleware', () => {
    test('[-] Mengembalikan 429 TOO_MANY_REQUESTS saat batas percobaan terlewati', async () => {
      const prevFlag = process.env.ENABLE_RATE_LIMIT_TEST;
      process.env.ENABLE_RATE_LIMIT_TEST = 'true';

      try {
        const testApp = express();
        const limiter = createAuthLimiter({
          windowMs: 60 * 1000,
          max: 2,
          message: 'Terlalu banyak percobaan.',
        });
        testApp.post('/limited', limiter, (req, res) => res.status(200).json({ success: true }));

        await request(testApp).post('/limited').expect(200);
        await request(testApp).post('/limited').expect(200);
        const blocked = await request(testApp).post('/limited');

        expect(blocked.statusCode).toBe(429);
        expect(blocked.body.error).toBe('TOO_MANY_REQUESTS');
      } finally {
        if (prevFlag === undefined) {
          delete process.env.ENABLE_RATE_LIMIT_TEST;
        } else {
          process.env.ENABLE_RATE_LIMIT_TEST = prevFlag;
        }
      }
    });
  });
});
