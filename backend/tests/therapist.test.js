const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');

describe('Therapist Master Data, Slots, Past Date Validation & Delete Protection', () => {
  const uniqueSuffix = Date.now();
  const parentEmail = `parent.therapist.${uniqueSuffix}@example.com`;
  const nip1 = `NIP-${uniqueSuffix}-1`;
  const nip2 = `NIP-${uniqueSuffix}-2`;

  let adminToken = '';
  let parentToken = '';
  let therapistWithFutureId = '';
  let therapistPastOnlyId = '';
  let therapistDisposableId = '';
  let studentId = '';

  const createdSlotIds = [];
  const createdBookingIds = [];

  beforeAll(async () => {
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@lknaira.id', password: 'Admin@1234' });
    adminToken = adminLogin.body.data.token;

    const regParent = await request(app).post('/api/auth/register').send({
      name: 'Parent Therapist Test',
      email: parentEmail,
      password: 'Password123!',
      role: 'parent',
    });
    parentToken = regParent.body.data.token;

    const t1Res = await request(app)
      .post('/api/therapists')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nip: nip1,
        name: `Terapis Future ${uniqueSuffix}`,
        jabatan: 'Terapis Wicara Senior',
        education: 'S1 Terapi Wicara',
        specialty: 'Terapi Wicara',
        phone: '081234567890',
        email: `terapis1.${uniqueSuffix}@lknaira.id`,
        room: 'Ruang Test 1',
        schedule_days: 'Senin - Jumat',
        default_max_slots: 10,
      });
    therapistWithFutureId = t1Res.body.data.id;

    const t2Res = await request(app)
      .post('/api/therapists')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nip: nip2,
        name: `Terapis PastOnly ${uniqueSuffix}`,
        jabatan: 'Terapis Okupasi',
        specialty: 'Okupasi',
        phone: '081234567891',
        email: `terapis2.${uniqueSuffix}@lknaira.id`,
        room: 'Ruang Test 2',
        schedule_days: 'Senin - Jumat',
        default_max_slots: 7,
      });
    therapistPastOnlyId = t2Res.body.data.id;

    const t3Res = await request(app)
      .post('/api/therapists')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Terapis Disposable ${uniqueSuffix}`,
        jabatan: 'Terapis ABA',
        specialty: 'ABA',
        room: 'Ruang Test 3',
        schedule_days: 'Sabtu',
        default_max_slots: 4,
      });
    therapistDisposableId = t3Res.body.data.id;

    const studentRes = await request(app)
      .post('/api/students/register')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        full_name: 'Siswa Past Slot Test',
        gender: 'L',
        birth_date: '2020-05-05',
      });
    studentId = studentRes.body.data.id;

    await request(app)
      .patch(`/api/students/${studentId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await pool.query('DELETE FROM bookings WHERE id = ANY($1::uuid[])', [createdBookingIds]);
    }
    if (createdSlotIds.length > 0) {
      await pool.query('DELETE FROM bookings WHERE slot_id = ANY($1::uuid[])', [createdSlotIds]);
      await pool.query('DELETE FROM therapist_slots WHERE id = ANY($1::uuid[])', [createdSlotIds]);
    }
    const therapistIds = [therapistWithFutureId, therapistPastOnlyId, therapistDisposableId].filter(Boolean);
    if (therapistIds.length > 0) {
      await pool.query('DELETE FROM therapists WHERE id = ANY($1::uuid[])', [therapistIds]);
    }
    if (studentId) {
      await pool.query('DELETE FROM students WHERE id = $1', [studentId]);
    }
    await pool.query('DELETE FROM users WHERE email = $1', [parentEmail]);
    await pool.end();
  });

  test('[+] Data terapis menyimpan & mengembalikan field pegawai (nip, jabatan, education, phone, email), mendukung update, dan menolak duplikat NIP', async () => {
    const listRes = await request(app)
      .get(`/api/therapists?search=${encodeURIComponent(nip1)}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].nip).toBe(nip1);
    expect(listRes.body.data[0].jabatan).toBe('Terapis Wicara Senior');
    expect(listRes.body.data[0].education).toBe('S1 Terapi Wicara');
    expect(listRes.body.data[0].phone).toBe('081234567890');
    expect(listRes.body.data[0].email).toBe(`terapis1.${uniqueSuffix}@lknaira.id`);

    const updateRes = await request(app)
      .put(`/api/therapists/${therapistWithFutureId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ education: 'S2 Terapi Wicara' });

    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.education).toBe('S2 Terapi Wicara');

    const dupRes = await request(app)
      .post('/api/therapists')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nip: nip1,
        name: 'Terapis Duplikat NIP',
        specialty: 'ABA',
        room: 'Ruang X',
        schedule_days: 'Senin',
      });

    expect(dupRes.statusCode).toBe(409);
    expect(dupRes.body.error).toBe('DUPLICATE_NIP');
  });

  test('[-] Menolak pembuatan slot pada tanggal masa lalu (400 PAST_SLOT_NOT_ALLOWED)', async () => {
    const res = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapistWithFutureId,
        slot_date: '2020-01-10',
        start_time: '09:00',
        end_time: '10:00',
        max_quota: 5,
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('PAST_SLOT_NOT_ALLOWED');
  });

  test('[-] Menolak pembuatan booking pada slot yang sudah lewat (400 PAST_SLOT_BOOKING_NOT_ALLOWED)', async () => {
    const pastSlotInsert = await pool.query(
      `INSERT INTO therapist_slots (therapist_id, slot_date, start_time, end_time, max_quota, booked_count, status)
       VALUES ($1, '2020-01-10', '09:00', '10:00', 8, 4, 'available')
       RETURNING id`,
      [therapistWithFutureId]
    );
    const pastSlotId = pastSlotInsert.rows[0].id;
    createdSlotIds.push(pastSlotId);

    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        student_id: studentId,
        slot_id: pastSlotId,
        service_type: 'Terapi Wicara',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('PAST_SLOT_BOOKING_NOT_ALLOWED');
  });

  test('[+] Ringkasan kuota terapis (GET /api/therapists) mengecualikan slot tanggal lampau', async () => {
    const pastOnlySlot = await pool.query(
      `INSERT INTO therapist_slots (therapist_id, slot_date, start_time, end_time, max_quota, booked_count, status)
       VALUES ($1, '2020-02-10', '09:00', '10:00', 8, 4, 'available')
       RETURNING id`,
      [therapistPastOnlyId]
    );
    createdSlotIds.push(pastOnlySlot.rows[0].id);

    const futureSlotRes = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapistWithFutureId,
        slot_date: '2027-07-01',
        start_time: '09:00',
        end_time: '10:00',
        max_quota: 3,
      });
    expect(futureSlotRes.statusCode).toBe(201);
    const futureSlotId = futureSlotRes.body.data.id;
    createdSlotIds.push(futureSlotId);

    await pool.query('UPDATE therapist_slots SET booked_count = 1 WHERE id = $1', [futureSlotId]);

    const listRes = await request(app)
      .get('/api/therapists')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.statusCode).toBe(200);

    const tFuture = listRes.body.data.find((t) => t.id === therapistWithFutureId);
    const tPastOnly = listRes.body.data.find((t) => t.id === therapistPastOnlyId);

    expect(tFuture.usedSlots).toBe(1);
    expect(tFuture.maxSlots).toBe(3);

    expect(tPastOnly.usedSlots).toBe(0);
    expect(tPastOnly.maxSlots).toBe(7);
  });

  test('[-] DELETE /api/therapists/:id ditolak untuk non-admin dan saat terapis masih punya booking aktif', async () => {
    // Parent dilarang menghapus terapis
    const forbiddenRes = await request(app)
      .delete(`/api/therapists/${therapistDisposableId}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(forbiddenRes.statusCode).toBe(403);

    // Buat slot & booking aktif untuk therapistWithFutureId
    const slotRes = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapistWithFutureId,
        slot_date: '2027-07-02',
        start_time: '09:00',
        end_time: '10:00',
        max_quota: 2,
      });
    const activeSlotId = slotRes.body.data.id;
    createdSlotIds.push(activeSlotId);

    const bookRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({
        student_id: studentId,
        slot_id: activeSlotId,
        service_type: 'Terapi Wicara',
      });
    expect(bookRes.statusCode).toBe(201);
    const bookingId = bookRes.body.data.id;
    createdBookingIds.push(bookingId);

    // Hapus terapis harus ditolak selama masih ada booking confirmed
    const deleteBlocked = await request(app)
      .delete(`/api/therapists/${therapistWithFutureId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteBlocked.statusCode).toBe(400);
    expect(deleteBlocked.body.error).toBe('THERAPIST_HAS_ACTIVE_BOOKINGS');

    // Setelah booking dibatalkan (tidak ada lagi booking aktif), delete terapis menonaktifkan record (riwayat tetap aman)
    const cancelRes = await request(app)
      .patch(`/api/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ status: 'cancelled' });
    expect(cancelRes.statusCode).toBe(200);

    const deleteDeactivate = await request(app)
      .delete(`/api/therapists/${therapistWithFutureId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteDeactivate.statusCode).toBe(200);
    expect(deleteDeactivate.body.data.is_active).toBe(false);

    // Terapis tanpa booking sama sekali dapat dihapus permanen
    const hardDelete = await request(app)
      .delete(`/api/therapists/${therapistDisposableId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(hardDelete.statusCode).toBe(200);
    expect(hardDelete.body.data.deleted).toBe(true);
  });
});
