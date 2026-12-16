const pool = require('../../config/db');
const { successResponse, errorResponse } = require('../../utils/response');

const DEFAULT_SWITCH_POLICY =
  'Apabila siswa di jam tersebut tidak hadir maka langsung di-switch dengan siswa lain.';

const normalizeNullable = (val) => {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed === '' ? null : trimmed;
};

// Pola durasi sesi riil berdasarkan CSV_Dataset_Master_Data_Jadwal_Terapi.csv
const SERVICE_DURATION_SEQUENCES = {
  'terapi aba': [45, 45, 45, 75],
  'sensory integration (si)': [45, 45, 45, 75],
  'sensory integration': [45, 45, 45, 75],
  'terapi wicara': [40, 40, 40, 40],
};

const buildSessionWindows = (startMinute, endMinute, serviceType, fallbackDuration, weekday) => {
  const normalizedService = String(serviceType || '').trim().toLowerCase();

  // LOGIKA KHUSUS: Hari Selasa(2) & Rabu(3) HANYA untuk Sensory Integration
  if ((weekday === 2 || weekday === 3) && normalizedService !== 'sensory integration' && normalizedService !== 'sensory integration (si)') {
    return [];
  }

  const sequence = SERVICE_DURATION_SEQUENCES[normalizedService];
  const windows = [];

  if (sequence && sequence.length > 0) {
    let cursor = startMinute;
    let idx = 0;
    while (cursor < endMinute) {
      const duration = sequence[idx] !== undefined
        ? sequence[idx]
        : sequence[sequence.length - 1];
      if (cursor + duration > endMinute) break;
      windows.push({
        start: cursor,
        end: cursor + duration,
        duration,
      });
      cursor += duration;
      idx += 1;
    }
    if (windows.length > 0) return windows;
  }

  const safeDuration = Math.max(Number(fallbackDuration) || 45, 15);
  for (let cursor = startMinute; cursor + safeDuration <= endMinute; cursor += safeDuration) {
    windows.push({
      start: cursor,
      end: cursor + safeDuration,
      duration: safeDuration,
    });
  }
  return windows;
};

// 1. Ambil daftar terapis beserta ringkasan kuota (untuk TherapistsQuotaSection.jsx)
const getAllTherapists = async (req, res, next) => {
  try {
    const { search } = req.query;
    const params = [];
    let whereClause = 'WHERE t.is_active = TRUE';

    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (
        t.name ILIKE $1 OR t.specialty ILIKE $1 OR t.room ILIKE $1
        OR t.nip ILIKE $1 OR t.jabatan ILIKE $1
        OR EXISTS (
          SELECT 1 FROM therapist_service_schedules search_schedule
          WHERE search_schedule.therapist_id = t.id
            AND search_schedule.service_type ILIKE $1
        )
      )`;
    }

    const query = `
      WITH schedule_agg AS (
        SELECT
          schedule.therapist_id,
          TRUE AS has_schedules,
          json_agg(
            json_build_object(
              'service_type', schedule.service_type,
              'day_of_week', schedule.day_of_week,
              'start_time', TO_CHAR(schedule.start_time, 'HH24:MI'),
              'end_time', TO_CHAR(schedule.end_time, 'HH24:MI'),
              'room', schedule.room,
              'session_duration_minutes', schedule.session_duration_minutes
            )
            ORDER BY schedule.day_of_week, schedule.start_time
          ) AS service_schedules
        FROM therapist_service_schedules schedule
        GROUP BY schedule.therapist_id
      ),
      weekly_booking_counts AS (
        SELECT
          weekly_booking.therapist_id,
          COUNT(*)::INT AS total
        FROM bookings weekly_booking
        JOIN therapist_slots weekly_slot ON weekly_slot.id = weekly_booking.slot_id
        WHERE weekly_booking.status IN ('confirmed', 'completed')
          AND weekly_slot.slot_date >= date_trunc('week', NOW() AT TIME ZONE 'Asia/Jakarta')::date
          AND weekly_slot.slot_date < (date_trunc('week', NOW() AT TIME ZONE 'Asia/Jakarta')::date + 7)
        GROUP BY weekly_booking.therapist_id
      ),
      future_slot_totals AS (
        SELECT
          s.therapist_id,
          COALESCE(SUM(s.booked_count), 0)::INT AS booked_sum,
          COALESCE(SUM(s.max_quota), 0)::INT AS quota_sum
        FROM therapist_slots s
        WHERE s.status != 'closed'
          AND s.slot_date >= (NOW() AT TIME ZONE 'Asia/Jakarta')::date
        GROUP BY s.therapist_id
      )
      SELECT 
        t.id,
        t.user_id,
        t.nip,
        t.name,
        t.jabatan,
        t.additional_roles,
        COALESCE(sa.service_schedules, '[]'::json) AS service_schedules,
        t.education,
        t.specialty,
        t.phone,
        t.email,
        t.room,
        t.schedule_days AS "scheduleDays",
        t.is_active,
        CASE
          WHEN COALESCE(sa.has_schedules, FALSE) THEN COALESCE(wb.total, 0)
          ELSE COALESCE(fs.booked_sum, 0)
        END AS "usedSlots",
        CASE
          WHEN COALESCE(sa.has_schedules, FALSE) THEN t.default_max_slots
          ELSE COALESCE(NULLIF(fs.quota_sum, 0), t.default_max_slots)::INT
        END AS "maxSlots",
        t.created_at
      FROM therapists t
      LEFT JOIN schedule_agg sa ON sa.therapist_id = t.id
      LEFT JOIN weekly_booking_counts wb ON wb.therapist_id = t.id
      LEFT JOIN future_slot_totals fs ON fs.therapist_id = t.id
      ${whereClause}
      ORDER BY t.name ASC;
    `;

    const result = await pool.query(query, params);
    return successResponse(res, 'Data terapis dan kuota berhasil diambil.', result.rows);
  } catch (err) {
    next(err);
  }
};

// 2. Tambah data terapis baru (Khusus Admin)
const createTherapist = async (req, res, next) => {
  try {
    const {
      user_id,
      nip,
      name,
      jabatan,
      education,
      specialty,
      phone,
      email,
      room,
      schedule_days,
      default_max_slots,
    } = req.body;

    const query = `
      INSERT INTO therapists (user_id, nip, name, jabatan, education, specialty, phone, email, room, schedule_days, default_max_slots)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING id, user_id, nip, name, jabatan, education, specialty, phone, email, room,
                schedule_days AS "scheduleDays", default_max_slots AS "maxSlots", is_active, created_at;
    `;
    const values = [
      normalizeNullable(user_id),
      normalizeNullable(nip),
      name,
      normalizeNullable(jabatan),
      normalizeNullable(education),
      specialty,
      normalizeNullable(phone),
      normalizeNullable(email),
      room,
      schedule_days,
      default_max_slots || 5,
    ];

    const result = await pool.query(query, values);
    return successResponse(res, 'Data terapis baru berhasil ditambahkan.', result.rows[0], 201);
  } catch (err) {
    if (err.code === '23505') {
      return errorResponse(res, 'NIP terapis sudah terdaftar di sistem.', 'DUPLICATE_NIP', 409);
    }
    next(err);
  }
};

// 3. Perbarui profil/ruangan/jadwal umum terapis (Khusus Admin)
const updateTherapist = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = req.body;

    const checkResult = await pool.query('SELECT id FROM therapists WHERE id = $1', [id]);
    if (checkResult.rows.length === 0) {
      return errorResponse(res, 'Data terapis tidak ditemukan.', 'THERAPIST_NOT_FOUND', 404);
    }

    const nullableStringFields = new Set(['user_id', 'nip', 'jabatan', 'education', 'phone', 'email']);
    const allowedFields = [
      'user_id',
      'nip',
      'name',
      'jabatan',
      'education',
      'specialty',
      'phone',
      'email',
      'room',
      'schedule_days',
      'default_max_slots',
      'is_active',
    ];
    const updates = [];
    const values = [];
    let paramIndex = 1;

    for (const key of allowedFields) {
      if (data[key] !== undefined) {
        updates.push(`${key} = $${paramIndex}`);
        values.push(nullableStringFields.has(key) ? normalizeNullable(data[key]) : data[key]);
        paramIndex++;
      }
    }

    if (updates.length === 0) {
      return errorResponse(res, 'Tidak ada data yang dikirim untuk diperbarui.', 'NO_DATA_TO_UPDATE', 400);
    }

    updates.push('updated_at = NOW()');
    values.push(id);

    const query = `
      UPDATE therapists
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, user_id, nip, name, jabatan, additional_roles, education, specialty, phone, email, room,
                schedule_days AS "scheduleDays", default_max_slots AS "maxSlots", is_active, updated_at;
    `;

    const result = await pool.query(query, values);
    return successResponse(res, 'Data terapis berhasil diperbarui.', result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return errorResponse(res, 'NIP terapis sudah terdaftar di sistem.', 'DUPLICATE_NIP', 409);
    }
    next(err);
  }
};

// 4. Hapus atau nonaktifkan data terapis (Khusus Admin) - lindungi jika masih punya booking aktif
const deleteTherapist = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    await client.query('BEGIN');

    const therapistResult = await client.query(
      'SELECT id, name, is_active FROM therapists WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (therapistResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Data terapis tidak ditemukan.', 'THERAPIST_NOT_FOUND', 404);
    }

    const activeBookingCheck = await client.query(
      `SELECT 1 FROM bookings WHERE therapist_id = $1 AND status = 'confirmed' LIMIT 1`,
      [id]
    );
    if (activeBookingCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Terapis tidak dapat dihapus karena masih memiliki pemesanan jadwal aktif (confirmed).',
        'THERAPIST_HAS_ACTIVE_BOOKINGS',
        400
      );
    }

    const historyBookingCheck = await client.query(
      `SELECT 1 FROM bookings WHERE therapist_id = $1 LIMIT 1`,
      [id]
    );
    if (historyBookingCheck.rows.length > 0) {
      await client.query(
        `UPDATE therapists SET is_active = FALSE, updated_at = NOW() WHERE id = $1`,
        [id]
      );
      await client.query(
        `UPDATE therapist_slots SET status = 'closed', updated_at = NOW() WHERE therapist_id = $1 AND booked_count = 0`,
        [id]
      );
      await client.query('COMMIT');
      return successResponse(
        res,
        'Data terapis dinonaktifkan karena masih memiliki riwayat pemesanan terdahulu.',
        { id, is_active: false, deactivated: true }
      );
    }

    await client.query('DELETE FROM therapists WHERE id = $1', [id]);
    await client.query('COMMIT');
    return successResponse(res, 'Data terapis berhasil dihapus.', { id, deleted: true });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// 5. Buat slot jam praktik & kuota harian terapis (Fitur Wajib Admin)
const createTherapistSlot = async (req, res, next) => {
  try {
    const { therapist_id, slot_date, start_time, end_time, max_quota, is_switchable, switch_policy } = req.body;

    if (start_time >= end_time) {
      return errorResponse(
        res,
        'Jam selesai harus lebih akhir daripada jam mulai.',
        'INVALID_TIME_RANGE',
        400
      );
    }

    const slotDateStr =
      slot_date instanceof Date ? slot_date.toISOString().slice(0, 10) : String(slot_date).slice(0, 10);

    const pastCheck = await pool.query(
      `SELECT (($1::date + $2::time) <= (NOW() AT TIME ZONE 'Asia/Jakarta')) AS is_past`,
      [slotDateStr, start_time]
    );
    if (pastCheck.rows[0].is_past) {
      return errorResponse(
        res,
        'Tanggal atau jam mulai slot jadwal tidak boleh berada di waktu yang sudah lewat.',
        'PAST_SLOT_NOT_ALLOWED',
        400
      );
    }

    const therapistCheck = await pool.query(
      'SELECT id, name, room FROM therapists WHERE id = $1 AND is_active = TRUE',
      [therapist_id]
    );
    if (therapistCheck.rows.length === 0) {
      return errorResponse(res, 'Data terapis tidak ditemukan atau tidak aktif.', 'THERAPIST_NOT_FOUND', 404);
    }

    const configuredSchedule = await pool.query(
      'SELECT 1 FROM therapist_service_schedules WHERE therapist_id = $1 LIMIT 1',
      [therapist_id]
    );
    if (configuredSchedule.rows.length > 0) {
      const matchingSchedule = await pool.query(
        `SELECT 1
         FROM therapist_service_schedules
         WHERE therapist_id = $1
           AND day_of_week = EXTRACT(DOW FROM $2::date)::SMALLINT
           AND $3::time >= start_time
           AND $4::time <= end_time
         LIMIT 1`,
        [therapist_id, slotDateStr, start_time, end_time]
      );
      if (matchingSchedule.rows.length === 0) {
        return errorResponse(
          res,
          'Slot berada di luar jadwal layanan terapis.',
          'THERAPIST_SLOT_OUTSIDE_SCHEDULE',
          400
        );
      }
    }

    const overlapCheck = await pool.query(
      `SELECT id, start_time, end_time
       FROM therapist_slots
       WHERE therapist_id = $1
         AND slot_date = $2::date
         AND start_time < $4::time
         AND end_time > $3::time`,
      [therapist_id, slotDateStr, start_time, end_time]
    );

    if (overlapCheck.rows.length > 0) {
      const bentrok = overlapCheck.rows[0];
      const existingStart = String(bentrok.start_time).slice(0, 5);
      const existingEnd = String(bentrok.end_time).slice(0, 5);
      return errorResponse(
        res,
        `Jadwal bentrok! Terapis ini sudah memiliki slot pada pukul ${existingStart} - ${existingEnd} di tanggal tersebut.`,
        'OVERLAPPING_SLOT',
        409
      );
    }

    const query = `
      INSERT INTO therapist_slots (
        therapist_id, slot_date, start_time, end_time, max_quota, is_switchable, switch_policy
      )
      VALUES ($1, $2::date, $3, $4, $5, $6, $7)
      RETURNING *;
    `;
    const result = await pool.query(query, [
      therapist_id,
      slotDateStr,
      start_time,
      end_time,
      max_quota || 1,
      is_switchable !== undefined ? Boolean(is_switchable) : true,
      normalizeNullable(switch_policy) || DEFAULT_SWITCH_POLICY,
    ]);

    return successResponse(
      res,
      'Slot jadwal dan kuota terapis berhasil dibuat.',
      result.rows[0],
      201
    );
  } catch (err) {
    if (err.code === '23505') {
      return errorResponse(
        res,
        'Jadwal bentrok! Terapis ini sudah memiliki slot pada tanggal dan jam mulai tersebut.',
        'DUPLICATE_SLOT',
        409
      );
    }
    next(err);
  }
};

const timeToMinutes = (time) => {
  const [hours, minutes] = String(time).split(':').map(Number);
  return hours * 60 + minutes;
};

const formatTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// Generate slot mingguan mengikuti aturan durasi riil dataset (ABA/SI 45/75 mnt, Wicara 40/60 mnt)
const ensureWeekSlots = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { start_date, end_date } = req.body;
    const startDate = new Date(`${start_date}T00:00:00.000Z`);
    const endDate = new Date(`${end_date}T00:00:00.000Z`);
    const spanDays = (endDate.getTime() - startDate.getTime()) / 86400000;

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      spanDays < 0 ||
      spanDays > 6
    ) {
      return errorResponse(
        res,
        'Rentang tanggal harus valid dan maksimal tujuh hari.',
        'INVALID_DATE_RANGE',
        400
      );
    }

    const therapist = await pool.query(
      'SELECT id, specialty FROM therapists WHERE id = $1 AND is_active = TRUE',
      [id]
    );
    if (therapist.rows.length === 0) {
      return errorResponse(res, 'Data terapis tidak ditemukan atau tidak aktif.', 'THERAPIST_NOT_FOUND', 404);
    }

    const schedules = await pool.query(
      `SELECT service_type, day_of_week, start_time, end_time, session_duration_minutes
       FROM therapist_service_schedules
       WHERE therapist_id = $1
       ORDER BY day_of_week, start_time`,
      [id]
    );

    let targetSchedules = [...schedules.rows];
    if (targetSchedules.length === 0) {
      const defaultService = therapist.rows[0].specialty || 'Terapi';
      const peerSchedules = await pool.query(
        `SELECT DISTINCT day_of_week, start_time::text, end_time::text, session_duration_minutes
         FROM therapist_service_schedules
         WHERE service_type = $1
         ORDER BY day_of_week, start_time`,
        [defaultService]
      );

      if (peerSchedules.rows.length > 0) {
        targetSchedules = peerSchedules.rows.map((row) => ({
          service_type: defaultService,
          day_of_week: Number(row.day_of_week),
          start_time: String(row.start_time).slice(0, 5),
          end_time: String(row.end_time).slice(0, 5),
          session_duration_minutes: Number(row.session_duration_minutes) || 60,
        }));
      } else {
        const activeDaysResult = await pool.query(
          `SELECT DISTINCT day_of_week
           FROM therapist_service_schedules
           ORDER BY day_of_week`
        );
        const operatingDays = activeDaysResult.rows.length > 0
          ? activeDaysResult.rows.map((row) => Number(row.day_of_week))
          : [1, 2, 3];
        targetSchedules = operatingDays.map((day_of_week) => ({
          service_type: defaultService,
          day_of_week,
          start_time: '08:00',
          end_time: '11:30',
          session_duration_minutes: 60,
        }));
      }
    }

    const slotDates = [];
    const startTimes = [];
    const endTimes = [];
    const seenSlots = new Set();

    for (let timestamp = startDate.getTime(); timestamp <= endDate.getTime(); timestamp += 86400000) {
      const date = new Date(timestamp);
      const weekday = date.getUTCDay();
      const slotDate = date.toISOString().slice(0, 10);
      const daySchedules = targetSchedules.filter((schedule) => schedule.day_of_week === weekday);

      for (const schedule of daySchedules) {
        const serviceType = String(schedule.service_type || therapist.rows[0].specialty || '').trim().toLowerCase();
        // Aturan ketat lapangan:
        // - Terapi ABA & Terapi Wicara HANYA Hari Senin (1)
        // - Sensory Integration / SI Hari Senin (1), Selasa (2), Rabu (3)
        if (serviceType.includes('aba') || serviceType.includes('wicara')) {
          if (weekday !== 1) continue;
        } else if (serviceType.includes('sensory') || serviceType.includes('si')) {
          if (weekday < 1 || weekday > 3) continue;
        } else {
          if (weekday !== 1) continue;
        }

        const startMinute = timeToMinutes(schedule.start_time);
        const endMinute = timeToMinutes(schedule.end_time);
        const windows = buildSessionWindows(
          startMinute,
          endMinute,
          schedule.service_type || therapist.rows[0].specialty,
          schedule.session_duration_minutes,
          weekday
        );

        for (const window of windows) {
          const slotStart = formatTime(window.start);
          const slotEnd = formatTime(window.end);
          const key = `${slotDate}|${slotStart}`;
          if (seenSlots.has(key)) continue;
          seenSlots.add(key);
          slotDates.push(slotDate);
          startTimes.push(slotStart);
          endTimes.push(slotEnd);
        }
      }
    }

    let generatedSlots = 0;
    if (slotDates.length > 0) {
      const inserted = await pool.query(
        `INSERT INTO therapist_slots (
          therapist_id, slot_date, start_time, end_time, max_quota, booked_count, status,
          is_switchable, switch_policy
        )
        SELECT
          $1,
          d.slot_date,
          d.start_time,
          d.end_time,
          1,
          0,
          'available',
          TRUE,
          $5
        FROM unnest($2::date[], $3::time[], $4::time[]) AS d(slot_date, start_time, end_time)
        ON CONFLICT (therapist_id, slot_date, start_time) DO NOTHING`,
        [id, slotDates, startTimes, endTimes, DEFAULT_SWITCH_POLICY]
      );
      generatedSlots = inserted.rowCount;
    }

    return successResponse(
      res,
      'Slot berdasarkan jadwal layanan berhasil disiapkan.',
      { therapist_id: id, generated_slots: generatedSlots }
    );
  } catch (err) {
    next(err);
  }
};

// 6. Ambil daftar slot jadwal & sisa kuota (untuk Admin, Terapis & Orang Tua)
const getTherapistSlots = async (req, res, next) => {
  try {
    const { therapist_id, date, start_date, end_date, status, service_type } = req.query;

    let query = `
      SELECT 
        s.id,
        s.therapist_id,
        t.nip AS therapist_nip,
        t.name AS therapist_name,
        t.specialty,
        COALESCE(service_schedule.room, t.room) AS room,
        COALESCE(service_schedule.service_type, t.specialty) AS service_type,
        s.slot_date,
        s.start_time,
        s.end_time,
        (EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 60)::INT AS duration_minutes,
        s.max_quota,
        s.booked_count,
        GREATEST(s.max_quota - s.booked_count, 0)::INT AS remaining_quota,
        s.status,
        s.is_switchable,
        s.switch_policy,
        active_booking.id AS active_booking_id,
        active_booking.student_id AS active_student_id,
        active_booking.student_name AS active_student_name
      FROM therapist_slots s
      JOIN therapists t ON s.therapist_id = t.id
      LEFT JOIN therapist_service_schedules service_schedule
        ON service_schedule.therapist_id = t.id
       AND service_schedule.day_of_week = EXTRACT(DOW FROM s.slot_date)::INT
       AND s.start_time >= service_schedule.start_time
       AND s.end_time <= service_schedule.end_time
      LEFT JOIN LATERAL (
        SELECT
          b.id,
          b.student_id,
          COALESCE(NULLIF(st.full_name, ''), 'Siswa') AS student_name
        FROM bookings b
        JOIN students st ON st.id = b.student_id
        WHERE b.slot_id = s.id
          AND b.status = 'confirmed'
        ORDER BY b.created_at DESC
        LIMIT 1
      ) active_booking ON TRUE
      WHERE t.is_active = TRUE
    `;
    const params = [];
    let paramIndex = 1;

    if (therapist_id) {
      query += ` AND s.therapist_id = $${paramIndex}`;
      params.push(therapist_id);
      paramIndex++;
    }

    if (date) {
      query += ` AND s.slot_date = $${paramIndex}::date`;
      params.push(date);
      paramIndex++;
    } else {
      if (start_date) {
        query += ` AND s.slot_date >= $${paramIndex}::date`;
        params.push(start_date);
        paramIndex++;
      }
      if (end_date) {
        query += ` AND s.slot_date <= $${paramIndex}::date`;
        params.push(end_date);
        paramIndex++;
      }
    }

    if (status) {
      query += ` AND s.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (service_type) {
      query += ` AND COALESCE(service_schedule.service_type, t.specialty) ILIKE $${paramIndex}`;
      params.push(`%${service_type}%`);
      paramIndex++;
    }

    query += ' ORDER BY s.slot_date ASC, s.start_time ASC, t.name ASC;';

    const result = await pool.query(query, params);
    return successResponse(res, 'Daftar slot jadwal terapis berhasil diambil.', result.rows);
  } catch (err) {
    next(err);
  }
};

// 7. Ubah kuota atau tutup slot jadwal (Khusus Admin)
const updateTherapistSlot = async (req, res, next) => {
  try {
    const { slotId } = req.params;
    const { max_quota, status, is_switchable, switch_policy } = req.body;

    const checkResult = await pool.query('SELECT * FROM therapist_slots WHERE id = $1', [slotId]);
    if (checkResult.rows.length === 0) {
      return errorResponse(res, 'Slot jadwal tidak ditemukan.', 'SLOT_NOT_FOUND', 404);
    }

    const existingSlot = checkResult.rows[0];

    if (max_quota !== undefined && max_quota < existingSlot.booked_count) {
      return errorResponse(
        res,
        `Kuota baru (${max_quota}) tidak boleh lebih kecil dari jumlah sesi yang sudah terisi (${existingSlot.booked_count}).`,
        'QUOTA_BELOW_BOOKED',
        400
      );
    }

    const newMaxQuota = max_quota !== undefined ? max_quota : existingSlot.max_quota;
    let newStatus = status !== undefined ? status : existingSlot.status;
    const newIsSwitchable =
      is_switchable !== undefined ? Boolean(is_switchable) : existingSlot.is_switchable;
    const newSwitchPolicy =
      switch_policy !== undefined
        ? normalizeNullable(switch_policy) || DEFAULT_SWITCH_POLICY
        : existingSlot.switch_policy;

    if (!status && newStatus !== 'closed') {
      newStatus = existingSlot.booked_count >= newMaxQuota ? 'full' : 'available';
    }

    const query = `
      UPDATE therapist_slots
      SET max_quota = $1, status = $2, is_switchable = $3, switch_policy = $4, updated_at = NOW()
      WHERE id = $5
      RETURNING *, GREATEST(max_quota - booked_count, 0)::INT AS remaining_quota;
    `;
    const result = await pool.query(query, [
      newMaxQuota,
      newStatus,
      newIsSwitchable,
      newSwitchPolicy,
      slotId,
    ]);

    return successResponse(res, 'Pengaturan slot jadwal berhasil diperbarui.', result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// 8. Hapus slot jadwal yang belum dipesan (Khusus Admin)
const deleteTherapistSlot = async (req, res, next) => {
  try {
    const { slotId } = req.params;

    const checkResult = await pool.query(
      'SELECT id, booked_count FROM therapist_slots WHERE id = $1',
      [slotId]
    );
    if (checkResult.rows.length === 0) {
      return errorResponse(res, 'Slot jadwal tidak ditemukan.', 'SLOT_NOT_FOUND', 404);
    }

    if (checkResult.rows[0].booked_count > 0) {
      return errorResponse(
        res,
        'Slot tidak dapat dihapus karena sudah dipesan oleh siswa. Ubah status menjadi closed jika ingin menutup pendaftaran.',
        'SLOT_HAS_BOOKINGS',
        400
      );
    }

    await pool.query('DELETE FROM therapist_slots WHERE id = $1', [slotId]);
    return successResponse(res, 'Slot jadwal berhasil dihapus.', { id: slotId });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllTherapists,
  createTherapist,
  updateTherapist,
  deleteTherapist,
  createTherapistSlot,
  ensureWeekSlots,
  getTherapistSlots,
  updateTherapistSlot,
  deleteTherapistSlot,
};