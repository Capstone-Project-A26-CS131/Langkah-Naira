const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');

describe('AI Registration Extraction API (/api/ai)', () => {
  const endpoint = '/api/ai/extract-registration';
  const uniqueSuffix = Date.now();
  const parentEmail = `wali.ai.${uniqueSuffix}@example.com`;
  const therapistEmail = `terapis.ai.${uniqueSuffix}@example.com`;

  let adminToken = '';
  let parentToken = '';
  let therapistToken = '';

  const validPayload = {
    raw_text:
      'Halo admin LK Naira, mau daftarin anak saya Rizky lahir 10 Maret 2019 di Bekasi, tinggal bersama kedua orang tua. Ada keluhan belum lancar bicara (speech delay). Nomor kontak saya 081234567890.',
  };

  const originalFetch = global.fetch;

  beforeAll(async () => {
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@lknaira.id', password: 'Admin@1234' });
    adminToken = adminLogin.body.data.token;

    const regParent = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Wali Murid AI Test',
        email: parentEmail,
        password: 'Password123!',
        role: 'parent',
      });
    parentToken = regParent.body.data.token;

    await request(app)
      .post('/api/auth/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Terapis AI Test',
        email: therapistEmail,
        password: 'Password123!',
        role: 'therapist',
      });

    const therapistLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: therapistEmail, password: 'Password123!' });
    therapistToken = therapistLogin.body.data.token;
  });

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  afterAll(async () => {
    await pool.query('DELETE FROM users WHERE email IN ($1, $2)', [
      parentEmail,
      therapistEmail,
    ]);
    await pool.end();
  });

  describe('POST /api/ai/extract-registration', () => {
    test('[+] Parent berhasil mengekstrak data dan mengirim payload yang sesuai ke FastAPI (200)', async () => {
      const mockParsed = {
        child_name: 'Rizky',
        birth_place: 'Bekasi',
        birth_date: '2019-03-10',
        special_needs_diagnosis: 'Speech Delay',
        living_with: 'Kedua orang tua',
        parent_phone: '081234567890',
      };

      global.fetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          status: 'success',
          parsed: mockParsed,
        }),
      });

      const res = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${parentToken}`)
        .send(validPayload);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.parsed).toEqual(mockParsed);

      // Pastikan URL tujuan, method, header, dan isi body yang dikirim ke FastAPI tepat
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/extract-registration'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(validPayload),
        })
      );
    });

    test('[+] Admin berhasil mengekstrak data pendaftaran dari raw_text (200)', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          status: 'success',
          parsed: { child_name: 'Rizky' },
        }),
      });

      const res = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.parsed.child_name).toBe('Rizky');
    });

    test('[-] Gagal jika raw_text kosong, melebihi 5.000 karakter, atau ada field asing (400 VALIDATION_ERROR)', async () => {
      const emptyRes = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({ raw_text: '   ', extra_field: 'tidak-valid' });

      expect(emptyRes.statusCode).toBe(400);
      expect(emptyRes.body.error).toBe('VALIDATION_ERROR');

      const tooLongRes = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({ raw_text: 'a'.repeat(5001) });

      expect(tooLongRes.statusCode).toBe(400);
      expect(tooLongRes.body.error).toBe('VALIDATION_ERROR');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('[-] Gagal tanpa token autentikasi (401)', async () => {
      const res = await request(app)
        .post(endpoint)
        .send(validPayload);

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('[-] Therapist dilarang mengakses endpoint ekstraksi AI (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${therapistToken}`)
        .send(validPayload);

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('[-] Meneruskan error 422 OUT_OF_CONTEXT jika teks di luar konteks pendaftaran', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: async () => ({
          detail: 'Teks tidak mengandung informasi pendaftaran.',
        }),
      });

      const res = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({ raw_text: 'Halo, berapa harga bakso satu mangkok?' });

      expect(res.statusCode).toBe(422);
      expect(res.body.error).toBe('OUT_OF_CONTEXT');
    });

    test('[-] Menangani koneksi gagal atau respons non-JSON dari AI menjadi 503 SERVICE_UNAVAILABLE', async () => {
      global.fetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

      const connErrRes = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${parentToken}`)
        .send(validPayload);

      expect(connErrRes.statusCode).toBe(503);
      expect(connErrRes.body.error).toBe('SERVICE_UNAVAILABLE');

      // Simulasi server FastAPI mengembalikan HTML error (gagal parse JSON)
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 502,
        json: async () => {
          throw new SyntaxError('Unexpected token < in JSON');
        },
      });

      const htmlErrRes = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${parentToken}`)
        .send(validPayload);

      expect(htmlErrRes.statusCode).toBe(503);
      expect(htmlErrRes.body.error).toBe('SERVICE_UNAVAILABLE');
    });

    test('[-] Menangani batas waktu tunggu (timeout) layanan AI menjadi 504 GATEWAY_TIMEOUT', async () => {
      const abortError = new Error('The operation was aborted');
      abortError.name = 'AbortError';
      global.fetch.mockRejectedValueOnce(abortError);

      const res = await request(app)
        .post(endpoint)
        .set('Authorization', `Bearer ${parentToken}`)
        .send(validPayload);

      expect(res.statusCode).toBe(504);
      expect(res.body.error).toBe('GATEWAY_TIMEOUT');
    });
  });

  describe('POST /api/ai/suggest-followup', () => {
    const followupEndpoint = '/api/ai/suggest-followup';
    const validFollowupPayload = { missing_fields: ['birth_date', 'living_with'] };

    test('[+] Admin berhasil mendapatkan pesan pelengkap dari AI (200, source: ai)', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          status: 'success',
          message: 'Halo Bapak/Ibu, boleh dibantu informasi tanggal lahir anak dan dengan siapa anak tinggal untuk melengkapi pendaftaran di LK Naira Kencana? Terima kasih.',
          source: 'ai',
        }),
      });

      const res = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFollowupPayload);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('success');
      expect(res.body.data.source).toBe('ai');
      expect(res.body.data.message).toContain('tanggal lahir anak');

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/suggest-followup'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(validFollowupPayload),
        })
      );
    });

    test('[+] Admin berhasil mendapatkan pesan pelengkap dari template (200, source: template)', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          status: 'success',
          message: 'Halo Bapak/Ibu, boleh dibantu informasi tanggal lahir anak dan dengan siapa anak tinggal untuk melengkapi pendaftaran di LK Naira Kencana? Terima kasih.',
          source: 'template',
        }),
      });

      const res = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFollowupPayload);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.source).toBe('template');
    });

    test('[-] Gagal jika missing_fields kosong, >6 item, atau field invalid (400 VALIDATION_ERROR)', async () => {
      const emptyRes = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ missing_fields: [], extra_field: 'tidak-valid' });

      expect(emptyRes.statusCode).toBe(400);
      expect(emptyRes.body.error).toBe('VALIDATION_ERROR');

      const tooManyRes = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ missing_fields: ['birth_date', 'living_with', 'child_name', 'birth_place', 'special_needs_diagnosis', 'parent_phone', 'extra'] });

      expect(tooManyRes.statusCode).toBe(400);
      expect(tooManyRes.body.error).toBe('VALIDATION_ERROR');

      const invalidFieldRes = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ missing_fields: ['email'] });

      expect(invalidFieldRes.statusCode).toBe(400);
      expect(invalidFieldRes.body.error).toBe('VALIDATION_ERROR');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('[-] Gagal tanpa token autentikasi (401)', async () => {
      const res = await request(app)
        .post(followupEndpoint)
        .send(validFollowupPayload);

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('[-] Parent dilarang mengakses endpoint followup (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${parentToken}`)
        .send(validFollowupPayload);

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('[-] Therapist dilarang mengakses endpoint followup (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${therapistToken}`)
        .send(validFollowupPayload);

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('[-] Meneruskan error 422 VALIDATION_ERROR dari AI Service', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: async () => ({
          error: 'VALIDATION_ERROR',
          message: 'missing_fields tidak valid',
        }),
      });

      const res = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFollowupPayload);

      expect(res.statusCode).toBe(422);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    test('[-] Menangani koneksi gagal ke AI Service menjadi 503 SERVICE_UNAVAILABLE', async () => {
      global.fetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

      const res = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFollowupPayload);

      expect(res.statusCode).toBe(503);
      expect(res.body.error).toBe('SERVICE_UNAVAILABLE');
    });

    test('[-] Menangani timeout AI Service menjadi 504 GATEWAY_TIMEOUT', async () => {
      const abortError = new Error('The operation was aborted');
      abortError.name = 'AbortError';
      global.fetch.mockRejectedValueOnce(abortError);

      const res = await request(app)
        .post(followupEndpoint)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validFollowupPayload);

      expect(res.statusCode).toBe(504);
      expect(res.body.error).toBe('GATEWAY_TIMEOUT');
    });
  });
});