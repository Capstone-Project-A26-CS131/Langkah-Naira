const express = require('express');
const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');
const errorHandler = require('../src/middleware/errorHandler');

describe('Student Registration & Verification API (/api/students)', () => {
  let adminToken = '';
  let parentToken = '';
  let otherParentToken = '';
  let studentId = '';
  let secondStudentId = '';

  const parentEmail = `wali.reg.${Date.now()}@example.com`;
  const otherParentEmail = `wali.other.${Date.now()}@example.com`;

  beforeAll(async () => {
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@lknaira.id', password: 'Admin@1234' });
    adminToken = adminLogin.body.data.token;

    const regParent1 = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Wali Murid Utama',
        email: parentEmail,
        password: 'Password123',
        role: 'parent',
      });
    parentToken = regParent1.body.data.token;

    const regParent2 = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Wali Murid Lain',
        email: otherParentEmail,
        password: 'Password123',
        role: 'parent',
      });
    otherParentToken = regParent2.body.data.token;
  });

  afterAll(async () => {
    const idsToDelete = [studentId, secondStudentId].filter(Boolean);
    if (idsToDelete.length > 0) {
      await pool.query('DELETE FROM students WHERE id = ANY($1::text[])', [idsToDelete]);
    }
    await pool.query('DELETE FROM users WHERE email IN ($1, $2)', [parentEmail, otherParentEmail]);
    await pool.end();
  });

  describe('POST /api/students/register', () => {
    test('[+] Berhasil submit formulir pendaftaran siswa baru (201)', async () => {
      const formPayload = {
        full_name: 'Muhammad Farhan',
        nickname: 'Farhan',
        gender: 'L',
        religion: 'Islam',
        birth_place: 'Bekasi',
        birth_date: '2019-06-15',
        living_with: 'Kedua orang tua',
        hobbies: ['Membaca', 'Menggambar'],
        blood_type: 'O',
        health_notes: ['ADD/ADHD'],
        is_allergic: true,
        allergy_detail: 'Dingin',
        is_special_needs: true,
        special_needs_diagnosis: 'Speech Delay',
        birth_history: 'Normal',
        height_cm: 110.0,
        weight_kg: 17.5,
        emergency_contact_1_phone: '081234567899',
        emergency_contact_1_relation: 'Paman',
        independence_eating: 'B',
        independence_toilet: 'A',
        preferred_schedule: 'Pagi',
      };

      const res = await request(app)
        .post('/api/students/register')
        .set('Authorization', `Bearer ${parentToken}`)
        .send(formPayload);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data.id).toMatch(/^STU-\d{4}-\d{3,}$/);
      expect(res.body.data.status).toBe('pending_verification');
      expect(res.body.data.full_name).toBe(formPayload.full_name);

      studentId = res.body.data.id;
    });

    test('[-] Gagal submit formulir jika nama anak kosong (400 Validasi Joi)', async () => {
      const res = await request(app)
        .post('/api/students/register')
        .set('Authorization', `Bearer ${parentToken}`)
        .send({
          gender: 'L',
          birth_date: '2019-06-15',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    test('[-] Gagal submit formulir jika format tanggal lahir salah atau masa depan (400 Validasi Joi)', async () => {
      const badFormat = await request(app)
        .post('/api/students/register')
        .set('Authorization', `Bearer ${parentToken}`)
        .send({
          full_name: 'Ananda Test',
          gender: 'L',
          birth_date: '15-06-2019',
        });

      expect(badFormat.statusCode).toBe(400);
      expect(badFormat.body.error).toBe('VALIDATION_ERROR');

      const futureDate = await request(app)
        .post('/api/students/register')
        .set('Authorization', `Bearer ${parentToken}`)
        .send({
          full_name: 'Ananda Masa Depan',
          gender: 'L',
          birth_date: '2099-01-01',
        });

      expect(futureDate.statusCode).toBe(400);
      expect(futureDate.body.error).toBe('VALIDATION_ERROR');
    });

    test('[-] Gagal jika validasi kondisional & rentang nilai dilanggar (400 Validasi Joi)', async () => {
      const res = await request(app)
        .post('/api/students/register')
        .set('Authorization', `Bearer ${parentToken}`)
        .send({
          full_name: 'Ananda Kondisional',
          gender: 'P',
          birth_date: '2020-02-01',
          is_allergic: true,
          ever_hospitalized: true,
          is_special_needs: true,
          religion: 'Lainnya',
          hobbies: ['Lainnya'],
          emergency_contact_1_phone: 'abc',
          height_cm: 10,
          weight_kg: 500,
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
      const fields = res.body.details.map((d) => d.field);
      expect(fields).toEqual(
        expect.arrayContaining([
          'allergy_detail',
          'hospitalized_detail',
          'special_needs_diagnosis',
          'religion_other',
          'hobbies_other',
          'emergency_contact_1_phone',
          'height_cm',
          'weight_kg',
        ])
      );
    });
  });

  describe('GET /api/students & Validasi Query/Params', () => {
    test('[-] Gagal jika parameter ID siswa tidak sesuai format STU-YYYY-NNN (400)', async () => {
      const res = await request(app)
        .get('/api/students/invalid-id')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    test('[-] Gagal jika query status/page/limit pada GET /api/students tidak valid (400)', async () => {
      const res = await request(app)
        .get('/api/students?status=unknown&page=0&limit=500')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    test('[+] Admin dapat mengambil daftar siswa dengan query valid (200)', async () => {
      const res = await request(app)
        .get('/api/students?page=1&limit=10&status=pending_verification')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.pagination).toHaveProperty('total');
    });
  });

  describe('GET /api/students/my-students', () => {
    test('[+] Parent dapat melihat daftar anak yang didaftarkannya (200)', async () => {
      const res = await request(app)
        .get('/api/students/my-students')
        .set('Authorization', `Bearer ${parentToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.some((s) => s.id === studentId)).toBe(true);
    });
  });

  describe('GET /api/students/:id (RBAC Otorisasi)', () => {
    test('[+] Parent pemilik dapat melihat detail data anaknya (200)', async () => {
      const res = await request(app)
        .get(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${parentToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.id).toBe(studentId);
    });

    test('[+] Admin dapat melihat detail data siswa manapun (200)', async () => {
      const res = await request(app)
        .get(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.id).toBe(studentId);
    });

    test('[-] Parent LAIN dilarang mengintip data siswa milik orang lain (403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${otherParentToken}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });
  });

  describe('PUT /api/students/:id (Partial Update & Aturan Status)', () => {
    test('[-] Gagal jika body kosong pada PUT /api/students/:id (400)', async () => {
      const res = await request(app)
        .put(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({});

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    test('[+] Partial update tidak menimpa field default lama & mengubah string kosong enum ke null (200)', async () => {
      const res = await request(app)
        .put(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({
          nickname: 'Farhan Update',
          blood_type: '',
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.nickname).toBe('Farhan Update');
      expect(res.body.data.blood_type).toBeNull();
      expect(res.body.data.is_allergic).toBe(true);
      expect(res.body.data.allergy_detail).toBe('Dingin');
      expect(res.body.data.hobbies).toEqual(['Membaca', 'Menggambar']);
    });

    test('[-] Gagal jika mengosongkan allergy_detail padahal is_allergic di DB masih true (400)', async () => {
      const res = await request(app)
        .put(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({
          allergy_detail: '',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/students/:id/photo (Error Handling Multer)', () => {
    test('[-] Gagal jika format file bukan gambar (400 INVALID_FILE_TYPE, bukan 500)', async () => {
      const res = await request(app)
        .post(`/api/students/${studentId}/photo`)
        .set('Authorization', `Bearer ${parentToken}`)
        .attach('photo', Buffer.from('plain text file'), {
          filename: 'note.txt',
          contentType: 'text/plain',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('INVALID_FILE_TYPE');
    });

    test('[-] Gagal jika ukuran file melebihi 2MB (400 FILE_TOO_LARGE, bukan 500)', async () => {
      const overLimitBuffer = Buffer.alloc(2 * 1024 * 1024 + 10);
      const res = await request(app)
        .post(`/api/students/${studentId}/photo`)
        .set('Authorization', `Bearer ${parentToken}`)
        .attach('photo', overLimitBuffer, {
          filename: 'large.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('FILE_TOO_LARGE');
    });
  });

  describe('PATCH /api/students/:id/verify & Status Transition', () => {
    test('[-] Parent dilarang melakukan verifikasi siswa (403 Forbidden)', async () => {
      const res = await request(app)
        .patch(`/api/students/${studentId}/verify`)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({ status: 'approved' });

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    test('[-] Admin gagal menolak (reject) jika tidak memberikan rejection_note (400)', async () => {
      const res = await request(app)
        .patch(`/api/students/${studentId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'rejected' });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('VALIDATION_ERROR');
    });

    test('[+] Admin reject -> Parent edit -> Status kembali ke pending_verification (200)', async () => {
      const rejectRes = await request(app)
        .patch(`/api/students/${studentId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'rejected',
          rejection_note: 'Mohon lengkapi catatan alergi lebih detail.',
        });

      expect(rejectRes.statusCode).toBe(200);
      expect(rejectRes.body.data.status).toBe('rejected');

      const resubmitRes = await request(app)
        .put(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({ allergy_detail: 'Debu rumah dan udara dingin' });

      expect(resubmitRes.statusCode).toBe(200);
      expect(resubmitRes.body.data.status).toBe('pending_verification');
      expect(resubmitRes.body.data.rejection_note).toBeNull();
    });

    test('[+] Admin berhasil menyetujui (APPROVE) pendaftaran siswa, lalu parent tidak bisa edit/hapus (200 -> 403)', async () => {
      const res = await request(app)
        .patch(`/api/students/${studentId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'approved' });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('approved');
      expect(res.body.data).toHaveProperty('verified_by');
      expect(res.body.data).toHaveProperty('verified_at');

      const blockedEdit = await request(app)
        .put(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${parentToken}`)
        .send({ nickname: 'Ubah Setelah Approved' });

      expect(blockedEdit.statusCode).toBe(403);
      expect(blockedEdit.body.error).toBe('STUDENT_LOCKED');

      const blockedDelete = await request(app)
        .delete(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${parentToken}`);

      expect(blockedDelete.statusCode).toBe(403);
      expect(blockedDelete.body.error).toBe('STUDENT_LOCKED');
    });
  });

  describe('DELETE /api/students/:id (Soft Delete)', () => {
    test('[+] Parent dapat menghapus pengajuan pending miliknya sendiri dan data tidak lagi tampil (200 -> 404)', async () => {
      const createRes = await request(app)
        .post('/api/students/register')
        .set('Authorization', `Bearer ${parentToken}`)
        .send({
          full_name: 'Siswa Akan Dihapus',
          gender: 'P',
          birth_date: '2020-05-05',
        });

      expect(createRes.statusCode).toBe(201);
      secondStudentId = createRes.body.data.id;

      const delRes = await request(app)
        .delete(`/api/students/${secondStudentId}`)
        .set('Authorization', `Bearer ${parentToken}`);

      expect(delRes.statusCode).toBe(200);
      expect(delRes.body.data).toHaveProperty('deleted_at');

      const getAfterDelete = await request(app)
        .get(`/api/students/${secondStudentId}`)
        .set('Authorization', `Bearer ${parentToken}`);

      expect(getAfterDelete.statusCode).toBe(404);
      expect(getAfterDelete.body.error).toBe('STUDENT_NOT_FOUND');
    });

    test('[+] Admin dapat soft-delete siswa yang sudah approved (200)', async () => {
      const delRes = await request(app)
        .delete(`/api/students/${studentId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delRes.statusCode).toBe(200);
      expect(delRes.body.data.id).toBe(studentId);
    });
  });

  describe('Database Error Handler Mapping', () => {
    test('[+] Memetakan Postgres 23514 & 22P02 menjadi 400 (bukan 500)', async () => {
      const testApp = express();
      testApp.get('/err-23514', (req, res, next) => next({ code: '23514', message: 'check violation' }));
      testApp.get('/err-22p02', (req, res, next) => next({ code: '22P02', message: 'invalid input syntax' }));
      testApp.use(errorHandler);

      const res1 = await request(testApp).get('/err-23514');
      expect(res1.statusCode).toBe(400);
      expect(res1.body.error).toBe('CHECK_CONSTRAINT_VIOLATION');

      const res2 = await request(testApp).get('/err-22p02');
      expect(res2.statusCode).toBe(400);
      expect(res2.body.error).toBe('INVALID_DATA_FORMAT');
    });
  });
});
