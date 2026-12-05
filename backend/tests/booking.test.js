const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');

describe('Bookings Authorization & Ownership API (/api/bookings)', () => {
  const uniqueSuffix = Date.now();
  const parent1Email = `parent1.book.${uniqueSuffix}@example.com`;
  const parent2Email = `parent2.book.${uniqueSuffix}@example.com`;
  const therapist1Email = `therapist1.book.${uniqueSuffix}@example.com`;
  const therapist2Email = `therapist2.book.${uniqueSuffix}@example.com`;

  let adminToken = '';
  let parent1Token = '';
  let parent2Token = '';
  let therapist1Token = '';
  let therapist2Token = '';

  let therapist1UserId = '';
  let therapistId = '';
  let therapist2Id = '';
  let slot1Id = '';
  let slot2Id = '';
  let slot3Id = '';
  let slot4Id = '';
  let overlapSlotAId = '';
  let overlapSlotBId = '';

  let pendingStudentId = '';
  let approvedStudent1Id = '';
  let approvedStudent2Id = '';

  let bookingByParent1Id = '';
  let bookingByParent2Id = '';
  const extraBookingIds = [];
  const extraSlotIds = [];
  const extraTherapistIds = [];

  const createdUserEmails = [parent1Email, parent2Email, therapist1Email, therapist2Email];

  beforeAll(async () => {
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@lknaira.id', password: 'Admin@1234' });
    adminToken = adminLogin.body.data.token;

    const regP1 = await request(app).post('/api/auth/register').send({
      name: 'Parent Satu Booking',
      email: parent1Email,
      password: 'Password123!',
      role: 'parent',
    });
    parent1Token = regP1.body.data.token;

    const regP2 = await request(app).post('/api/auth/register').send({
      name: 'Parent Dua Booking',
      email: parent2Email,
      password: 'Password123!',
      role: 'parent',
    });
    parent2Token = regP2.body.data.token;

    const regT1 = await request(app)
      .post('/api/auth/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Terapis Satu Booking',
        email: therapist1Email,
        password: 'Password123!',
        role: 'therapist',
      });
    therapist1UserId = regT1.body.data.user.id;

    const loginT1 = await request(app)
      .post('/api/auth/login')
      .send({ email: therapist1Email, password: 'Password123!' });
    therapist1Token = loginT1.body.data.token;

    const regT2 = await request(app)
      .post('/api/auth/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Terapis Dua Booking',
        email: therapist2Email,
        password: 'Password123!',
        role: 'therapist',
      });
    const therapist2UserId = regT2.body.data.user.id;

    const loginT2 = await request(app)
      .post('/api/auth/login')
      .send({ email: therapist2Email, password: 'Password123!' });
    therapist2Token = loginT2.body.data.token;

    // Buat terapis terkait dengan therapist1UserId
    const therapistRes = await request(app)
      .post('/api/therapists')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        user_id: therapist1UserId,
        name: `Terapis Wicara ${uniqueSuffix}`,
        specialty: 'Terapi Wicara',
        room: 'Ruang Wicara Auth Test',
        schedule_days: 'Senin - Jumat, 08:00 - 15:00',
        default_max_slots: 5,
      });
    therapistId = therapistRes.body.data.id;

    const therapist2Res = await request(app)
      .post('/api/therapists')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        user_id: therapist2UserId,
        name: `Terapis Okupasi ${uniqueSuffix}`,
        specialty: 'Okupasi',
        room: 'Ruang Okupasi Test',
        schedule_days: 'Senin - Jumat, 08:00 - 15:00',
        default_max_slots: 5,
      });
    therapist2Id = therapist2Res.body.data.id;

    const futureDate = '2027-06-15';
    const slot1Res = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapistId,
        slot_date: futureDate,
        start_time: '09:00',
        end_time: '10:00',
        max_quota: 5,
      });
    slot1Id = slot1Res.body.data.id;

    const slot2Res = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapistId,
        slot_date: futureDate,
        start_time: '10:30',
        end_time: '11:30',
        max_quota: 5,
      });
    slot2Id = slot2Res.body.data.id;

    const slot3Res = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapistId,
        slot_date: futureDate,
        start_time: '13:00',
        end_time: '14:00',
        max_quota: 1,
      });
    slot3Id = slot3Res.body.data.id;

    const slot4Res = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapistId,
        slot_date: futureDate,
        start_time: '14:30',
        end_time: '15:30',
        max_quota: 2,
      });
    slot4Id = slot4Res.body.data.id;

    const overlapDate = '2027-06-16';
    const overlapSlotARes = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapistId,
        slot_date: overlapDate,
        start_time: '09:00',
        end_time: '10:00',
        max_quota: 5,
      });
    overlapSlotAId = overlapSlotARes.body.data.id;

    const overlapSlotBRes = await request(app)
      .post('/api/therapists/slots')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        therapist_id: therapist2Id,
        slot_date: overlapDate,
        start_time: '09:30',
        end_time: '10:30',
        max_quota: 5,
      });
    overlapSlotBId = overlapSlotBRes.body.data.id;

    // Daftarkan siswa untuk Parent 1 (1 pending, 1 approved) dan Parent 2 (1 approved)
    const sPending = await request(app)
      .post('/api/students/register')
      .set('Authorization', `Bearer ${parent1Token}`)
      .send({
        full_name: 'Siswa Pending Test',
        gender: 'L',
        birth_date: '2020-01-10',
      });
    pendingStudentId = sPending.body.data.id;

    const s1 = await request(app)
      .post('/api/students/register')
      .set('Authorization', `Bearer ${parent1Token}`)
      .send({
        full_name: 'Siswa Approved Satu',
        gender: 'L',
        birth_date: '2020-02-10',
      });
    approvedStudent1Id = s1.body.data.id;

    await request(app)
      .patch(`/api/students/${approvedStudent1Id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });

    const s2 = await request(app)
      .post('/api/students/register')
      .set('Authorization', `Bearer ${parent2Token}`)
      .send({
        full_name: 'Siswa Approved Dua',
        gender: 'P',
        birth_date: '2020-03-10',
      });
    approvedStudent2Id = s2.body.data.id;

    await request(app)
      .patch(`/api/students/${approvedStudent2Id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
  });

  afterAll(async () => {
    const bookingIds = [bookingByParent1Id, bookingByParent2Id, ...extraBookingIds].filter(Boolean);
    if (bookingIds.length > 0) {
      await pool.query('DELETE FROM bookings WHERE id = ANY($1::uuid[])', [bookingIds]);
    }
    const slotIds = [slot1Id, slot2Id, slot3Id, slot4Id, overlapSlotAId, overlapSlotBId, ...extraSlotIds].filter(Boolean);
    if (slotIds.length > 0) {
      await pool.query('DELETE FROM therapist_slots WHERE id = ANY($1::uuid[])', [slotIds]);
    }
    const therapistIds = [therapistId, therapist2Id, ...extraTherapistIds].filter(Boolean);
    if (therapistIds.length > 0) {
      await pool.query('DELETE FROM therapists WHERE id = ANY($1::uuid[])', [therapistIds]);
    }
    const studentIds = [pendingStudentId, approvedStudent1Id, approvedStudent2Id].filter(Boolean);
    if (studentIds.length > 0) {
      await pool.query('DELETE FROM students WHERE id = ANY($1::text[])', [studentIds]);
    }
    await pool.query('DELETE FROM users WHERE email = ANY($1::text[])', [createdUserEmails]);
    await pool.end();
  });

  describe('POST /api/bookings', () => {
    test('[-] Gagal tanpa token (401)', async () => {
      const res = await request(app).post('/api/bookings').send({
        student_id: approvedStudent1Id,
        slot_id: slot1Id,
        service_type: 'Terapi Wicara',
      });
      expect(res.statusCode).toBe(401);
    });

    test('[-] Therapist dilarang membuat booking (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${therapist1Token}`)
        .send({
          student_id: approvedStudent1Id,
          slot_id: slot1Id,
          service_type: 'Terapi Wicara',
        });
      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    test('[-] Parent dilarang membuat booking untuk siswa milik parent lain (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${parent1Token}`)
        .send({
          student_id: approvedStudent2Id,
          slot_id: slot1Id,
          service_type: 'Terapi Wicara',
        });
      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    test('[-] Gagal membuat booking jika siswa masih pending_verification (400 STUDENT_NOT_APPROVED)', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${parent1Token}`)
        .send({
          student_id: pendingStudentId,
          slot_id: slot1Id,
          service_type: 'Terapi Wicara',
        });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('STUDENT_NOT_APPROVED');
    });

    test('[+] Parent berhasil membuat booking untuk siswanya sendiri yang sudah approved (201)', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${parent1Token}`)
        .send({
          student_id: approvedStudent1Id,
          slot_id: slot1Id,
          service_type: 'Terapi Wicara',
        });
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      bookingByParent1Id = res.body.data.id;
    });

    test('[+] Admin berhasil membuat booking untuk siswa approved (201)', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          student_id: approvedStudent2Id,
          slot_id: slot2Id,
          service_type: 'Terapi Wicara',
        });
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      bookingByParent2Id = res.body.data.id;
    });
  });

  describe('GET /api/bookings', () => {
    test('[+] Parent hanya melihat booking untuk siswanya sendiri', async () => {
      const res = await request(app)
        .get('/api/bookings')
        .set('Authorization', `Bearer ${parent1Token}`);

      expect(res.statusCode).toBe(200);
      const ids = res.body.data.map((b) => b.id);
      expect(ids).toContain(bookingByParent1Id);
      expect(ids).not.toContain(bookingByParent2Id);
    });

    test('[+] Parent tidak bisa mengintip booking parent lain dengan filter student_id', async () => {
      const res = await request(app)
        .get(`/api/bookings?student_id=${approvedStudent2Id}`)
        .set('Authorization', `Bearer ${parent1Token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data).toHaveLength(0);
    });

    test('[+] Admin dan Therapist dapat melihat daftar booking (200)', async () => {
      const adminRes = await request(app)
        .get('/api/bookings')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.statusCode).toBe(200);

      const therapistRes = await request(app)
        .get('/api/bookings')
        .set('Authorization', `Bearer ${therapist1Token}`);
      expect(therapistRes.statusCode).toBe(200);
    });
  });

  describe('PATCH /api/bookings/:id/status', () => {
    test('[-] Parent dilarang mengubah status booking milik parent lain (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${bookingByParent2Id}/status`)
        .set('Authorization', `Bearer ${parent1Token}`)
        .send({ status: 'cancelled' });

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    test('[-] Parent dilarang menandai booking miliknya sendiri sebagai completed (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${bookingByParent1Id}/status`)
        .set('Authorization', `Bearer ${parent1Token}`)
        .send({ status: 'completed' });

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    test('[-] Therapist lain yang bukan pemilik jadwal terapis dilarang mengubah status (403 FORBIDDEN)', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${bookingByParent1Id}/status`)
        .set('Authorization', `Bearer ${therapist2Token}`)
        .send({ status: 'completed' });

      expect(res.statusCode).toBe(403);
      expect(res.body.error).toBe('FORBIDDEN');
    });

    test('[-] Therapist dilarang mengubah status booking untuk terapis yang user_id-nya belum tertaut (NULL) (403 FORBIDDEN)', async () => {
      const unlinkedTherapistRes = await request(app)
        .post('/api/therapists')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          user_id: null,
          name: `Terapis Unlinked ${uniqueSuffix}`,
          specialty: 'Sensori Integrasi',
          room: 'Ruang Sensori Test',
          schedule_days: 'Senin - Jumat, 08:00 - 15:00',
          default_max_slots: 5,
        });
      expect(unlinkedTherapistRes.statusCode).toBe(201);
      const unlinkedTherapistId = unlinkedTherapistRes.body.data.id;
      extraTherapistIds.push(unlinkedTherapistId);

      const unlinkedSlotRes = await request(app)
        .post('/api/therapists/slots')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          therapist_id: unlinkedTherapistId,
          slot_date: '2027-06-17',
          start_time: '09:00',
          end_time: '10:00',
          max_quota: 5,
        });
      expect(unlinkedSlotRes.statusCode).toBe(201);
      const unlinkedSlotId = unlinkedSlotRes.body.data.id;
      extraSlotIds.push(unlinkedSlotId);

      const unlinkedBookingRes = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          student_id: approvedStudent1Id,
          slot_id: unlinkedSlotId,
          service_type: 'Sensori Integrasi',
        });
      expect(unlinkedBookingRes.statusCode).toBe(201);
      const unlinkedBookingId = unlinkedBookingRes.body.data.id;
      extraBookingIds.push(unlinkedBookingId);

      const patchRes = await request(app)
        .patch(`/api/bookings/${unlinkedBookingId}/status`)
        .set('Authorization', `Bearer ${therapist1Token}`)
        .send({ status: 'completed' });

      expect(patchRes.statusCode).toBe(403);
      expect(patchRes.body.error).toBe('FORBIDDEN');
    });

    test('[+] Parent berhasil membatalkan (cancelled) booking miliknya sendiri (200)', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${bookingByParent1Id}/status`)
        .set('Authorization', `Bearer ${parent1Token}`)
        .send({ status: 'cancelled' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('cancelled');
    });

    test('[+] Therapist pemilik jadwal berhasil menandai booking sebagai completed (200)', async () => {
      const res = await request(app)
        .patch(`/api/bookings/${bookingByParent2Id}/status`)
        .set('Authorization', `Bearer ${therapist1Token}`)
        .send({ status: 'completed' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('completed');
    });
  });

  describe('Booking Status State Machine & Quota Restoration', () => {
    test('[-] Booking yang sudah completed tidak dapat diubah menjadi cancelled atau completed ulang (400 INVALID_STATUS_TRANSITION)', async () => {
      const toCancelled = await request(app)
        .patch(`/api/bookings/${bookingByParent2Id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'cancelled' });

      expect(toCancelled.statusCode).toBe(400);
      expect(toCancelled.body.error).toBe('INVALID_STATUS_TRANSITION');

      const toCompleted = await request(app)
        .patch(`/api/bookings/${bookingByParent2Id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'completed' });

      expect(toCompleted.statusCode).toBe(400);
      expect(toCompleted.body.error).toBe('INVALID_STATUS_TRANSITION');

      const slot2Check = await pool.query('SELECT booked_count FROM therapist_slots WHERE id = $1', [slot2Id]);
      expect(slot2Check.rows[0].booked_count).toBe(1);
    });

    test('[-] Booking yang sudah cancelled tidak dapat diubah ulang dan tidak mengurangi kuota dua kali', async () => {
      const reCancel = await request(app)
        .patch(`/api/bookings/${bookingByParent1Id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'cancelled' });

      expect(reCancel.statusCode).toBe(400);
      expect(reCancel.body.error).toBe('BOOKING_ALREADY_CANCELLED');

      const toCompleted = await request(app)
        .patch(`/api/bookings/${bookingByParent1Id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'completed' });

      expect(toCompleted.statusCode).toBe(400);
      expect(toCompleted.body.error).toBe('BOOKING_ALREADY_CANCELLED');

      const slot1Check = await pool.query('SELECT booked_count, status FROM therapist_slots WHERE id = $1', [slot1Id]);
      expect(slot1Check.rows[0].booked_count).toBe(0);
      expect(slot1Check.rows[0].status).toBe('available');
    });

    test('[-] Transisi confirmed -> confirmed ditolak (400 INVALID_STATUS_TRANSITION) dan kuota dipulihkan tepat satu kali pada confirmed -> cancelled', async () => {
      const created = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${parent1Token}`)
        .send({
          student_id: approvedStudent1Id,
          slot_id: slot3Id,
          service_type: 'Terapi Wicara',
        });
      expect(created.statusCode).toBe(201);
      const bookingId = created.body.data.id;
      extraBookingIds.push(bookingId);

      const slotFull = await pool.query('SELECT booked_count, status FROM therapist_slots WHERE id = $1', [slot3Id]);
      expect(slotFull.rows[0].booked_count).toBe(1);
      expect(slotFull.rows[0].status).toBe('full');

      const sameStatus = await request(app)
        .patch(`/api/bookings/${bookingId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'confirmed' });
      expect(sameStatus.statusCode).toBe(400);
      expect(sameStatus.body.error).toBe('INVALID_STATUS_TRANSITION');

      const [resA, resB] = await Promise.all([
        request(app)
          .patch(`/api/bookings/${bookingId}/status`)
          .set('Authorization', `Bearer ${parent1Token}`)
          .send({ status: 'cancelled' }),
        request(app)
          .patch(`/api/bookings/${bookingId}/status`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ status: 'cancelled' }),
      ]);

      const statuses = [resA.statusCode, resB.statusCode].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 400]);

      const slotAfter = await pool.query('SELECT booked_count, status FROM therapist_slots WHERE id = $1', [slot3Id]);
      expect(slotAfter.rows[0].booked_count).toBe(0);
      expect(slotAfter.rows[0].status).toBe('available');
    });

    test('[-] Request bersamaan completed dan cancelled pada booking confirmed tetap menjaga konsistensi kuota', async () => {
      const created = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          student_id: approvedStudent2Id,
          slot_id: slot4Id,
          service_type: 'Terapi Wicara',
        });
      expect(created.statusCode).toBe(201);
      const bookingId = created.body.data.id;
      extraBookingIds.push(bookingId);

      const [resComplete, resCancel] = await Promise.all([
        request(app)
          .patch(`/api/bookings/${bookingId}/status`)
          .set('Authorization', `Bearer ${therapist1Token}`)
          .send({ status: 'completed' }),
        request(app)
          .patch(`/api/bookings/${bookingId}/status`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ status: 'cancelled' }),
      ]);

      const codes = [resComplete.statusCode, resCancel.statusCode].sort((a, b) => a - b);
      expect(codes).toEqual([200, 400]);

      const finalBooking = await pool.query('SELECT status FROM bookings WHERE id = $1', [bookingId]);
      const slot4Check = await pool.query('SELECT booked_count FROM therapist_slots WHERE id = $1', [slot4Id]);

      if (finalBooking.rows[0].status === 'completed') {
        expect(slot4Check.rows[0].booked_count).toBe(1);
      } else {
        expect(finalBooking.rows[0].status).toBe('cancelled');
        expect(slot4Check.rows[0].booked_count).toBe(0);
      }
    });
  });

  describe('Concurrent Student Schedule Overlap Protection', () => {
    test('[-] Dua booking bersamaan untuk siswa yang sama pada 2 slot terapis berbeda yang beririsan hanya meloloskan tepat 1 booking (409 STUDENT_SCHEDULE_CONFLICT)', async () => {
      const [resA, resB] = await Promise.all([
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${parent1Token}`)
          .send({
            student_id: approvedStudent1Id,
            slot_id: overlapSlotAId,
            service_type: 'Terapi Wicara',
          }),
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            student_id: approvedStudent1Id,
            slot_id: overlapSlotBId,
            service_type: 'Okupasi',
          }),
      ]);

      const winner = resA.statusCode === 201 ? resA : resB;
      const loser = resA.statusCode === 201 ? resB : resA;

      if (winner.body?.data?.id) {
        extraBookingIds.push(winner.body.data.id);
      }
      if (loser.body?.data?.id) {
        extraBookingIds.push(loser.body.data.id);
      }

      expect([resA.statusCode, resB.statusCode].sort((a, b) => a - b)).toEqual([201, 409]);
      expect(loser.body.error).toBe('STUDENT_SCHEDULE_CONFLICT');

      const activeBookings = await pool.query(
        `SELECT b.id FROM bookings b
         WHERE b.student_id = $1
           AND b.slot_id = ANY($2::uuid[])
           AND b.status != 'cancelled'`,
        [approvedStudent1Id, [overlapSlotAId, overlapSlotBId]]
      );
      expect(activeBookings.rows).toHaveLength(1);
    });
  });
});
