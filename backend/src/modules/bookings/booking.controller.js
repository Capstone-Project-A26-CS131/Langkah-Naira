const pool = require('../../config/db');
const { successResponse, paginatedResponse, errorResponse } = require('../../utils/response');

const ALLOWED_STATUS_TRANSITIONS = {
  confirmed: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: [],
  no_show: [],
  switched: [],
};

// 1. Pemesanan & Penguncian Slot Jadwal Otomatis (Zero Double-Booking Engine)
const createBooking = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { student_id, slot_id, service_type, notes } = req.body;
    const bookedBy = req.user?.id || req.user?.userId || null;

    await client.query('BEGIN');

    const studentResult = await client.query(
      'SELECT id, parent_id, status, deleted_at, full_name FROM students WHERE id = $1 FOR UPDATE',
      [student_id]
    );
    if (studentResult.rows.length === 0 || studentResult.rows[0].deleted_at) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Data siswa tidak ditemukan atau tidak aktif.', 'STUDENT_NOT_FOUND', 404);
    }

    const student = studentResult.rows[0];

    if (req.user.role === 'parent' && student.parent_id !== req.user.id) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Akses terlarang. Anda hanya dapat membuat pemesanan jadwal untuk siswa milik Anda sendiri.',
        'FORBIDDEN',
        403
      );
    }

    if (!['approved', 'active'].includes(student.status)) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Siswa belum disetujui atau belum berstatus aktif untuk melakukan pemesanan jadwal.',
        'STUDENT_NOT_APPROVED',
        400
      );
    }

    const slotResult = await client.query(
      `SELECT s.*, t.name AS therapist_name, t.room, t.is_active AS therapist_is_active,
              ((s.slot_date + s.start_time) <= (NOW() AT TIME ZONE 'Asia/Jakarta')) AS is_past_slot
       FROM therapist_slots s
       JOIN therapists t ON s.therapist_id = t.id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [slot_id]
    );

    if (slotResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Slot jadwal terapis tidak ditemukan.', 'SLOT_NOT_FOUND', 404);
    }

    const slot = slotResult.rows[0];

    if (!slot.therapist_is_active) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Terapis untuk slot jadwal ini sedang tidak aktif.',
        'THERAPIST_INACTIVE',
        400
      );
    }

    if (slot.is_past_slot) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Slot jadwal ini sudah melewati waktu pelaksanaan dan tidak dapat dipesan.',
        'PAST_SLOT_BOOKING_NOT_ALLOWED',
        400
      );
    }

    if (slot.status === 'closed') {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Slot jadwal ini sudah ditutup oleh Admin.', 'SLOT_CLOSED', 400);
    }

    if (slot.booked_count >= slot.max_quota || slot.status === 'full') {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Kuota slot jadwal ini sudah penuh. Silakan pilih jadwal atau terapis lain.',
        'SLOT_FULL',
        409
      );
    }

    const scheduleCheck = await client.query(
      `SELECT
         EXISTS(
           SELECT 1 FROM therapist_service_schedules WHERE therapist_id = $1
         ) AS has_schedules,
         EXISTS(
           SELECT 1
           FROM therapist_service_schedules
           WHERE therapist_id = $1
             AND service_type = $2
             AND day_of_week = EXTRACT(DOW FROM $3::date)::SMALLINT
             AND $4::time >= start_time
             AND $5::time <= end_time
         ) AS matches_schedule`,
      [slot.therapist_id, service_type, slot.slot_date, slot.start_time, slot.end_time]
    );

    if (scheduleCheck.rows[0].has_schedules) {
      if (!scheduleCheck.rows[0].matches_schedule) {
        await client.query('ROLLBACK');
        return errorResponse(
          res,
          'Layanan atau waktu slot tidak sesuai dengan jadwal terapis.',
          'THERAPIST_SERVICE_SCHEDULE_MISMATCH',
          400
        );
      }

      const therapistLock = await client.query(
        'SELECT default_max_slots FROM therapists WHERE id = $1 FOR UPDATE',
        [slot.therapist_id]
      );
      const weeklyLimit = Number(therapistLock.rows[0]?.default_max_slots) || 0;
      const weeklyBookings = await client.query(
        `SELECT COUNT(*)::INT AS total
         FROM bookings b
         JOIN therapist_slots booked_slot ON booked_slot.id = b.slot_id
         WHERE b.therapist_id = $1
           AND b.status IN ('confirmed', 'completed')
           AND booked_slot.slot_date >= date_trunc(
             'week',
             $2::date::timestamp
           )::date
           AND booked_slot.slot_date < (
             date_trunc('week', $2::date::timestamp)::date + 7
           )`,
        [slot.therapist_id, slot.slot_date]
      );

      if (weeklyBookings.rows[0].total >= weeklyLimit) {
        await client.query('ROLLBACK');
        return errorResponse(
          res,
          `Kuota mingguan terapis (${weeklyLimit} sesi) sudah tercapai.`,
          'THERAPIST_WEEKLY_LIMIT_REACHED',
          409
        );
      }
    }

    const studentConflict = await client.query(
      `SELECT b.id, s.start_time, s.end_time
       FROM bookings b
       JOIN therapist_slots s ON b.slot_id = s.id
       WHERE b.student_id = $1
         AND b.status IN ('confirmed', 'completed')
         AND s.slot_date = $2
         AND s.start_time < $4::time
         AND s.end_time > $3::time`,
      [student_id, slot.slot_date, slot.start_time, slot.end_time]
    );

    if (studentConflict.rows.length > 0) {
      await client.query('ROLLBACK');
      const bentrok = studentConflict.rows[0];
      return errorResponse(
        res,
        `Siswa sudah memiliki jadwal terapi lain pada pukul ${String(bentrok.start_time).slice(0, 5)} - ${String(bentrok.end_time).slice(0, 5)}.`,
        'STUDENT_SCHEDULE_CONFLICT',
        409
      );
    }

    const insertBooking = await client.query(
      `INSERT INTO bookings (student_id, slot_id, therapist_id, service_type, notes, booked_by, booking_code)
       VALUES ($1, $2, $3, $4, $5, $6, 'LN-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT || CLOCK_TIMESTAMP()::TEXT) FROM 1 FOR 6)))
       RETURNING *`,
      [student_id, slot_id, slot.therapist_id, service_type, notes || null, bookedBy]
    );

    const newBookedCount = slot.booked_count + 1;
    const newSlotStatus = newBookedCount >= slot.max_quota ? 'full' : 'available';

    await client.query(
      `UPDATE therapist_slots
       SET booked_count = $1, status = $2, updated_at = NOW()
       WHERE id = $3`,
      [newBookedCount, newSlotStatus, slot_id]
    );

    await client.query('COMMIT');

    return successResponse(
      res,
      'Jadwal terapi berhasil dikunci (Zero Double-Booking).',
      {
        ...insertBooking.rows[0],
        student_name: student.full_name || student.name || 'Siswa',
        therapist_name: slot.therapist_name,
        room: slot.room,
        slot_date: slot.slot_date,
        start_time: slot.start_time,
        end_time: slot.end_time,
        remaining_quota: slot.max_quota - newBookedCount,
      },
      201
    );
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return errorResponse(
        res,
        'Siswa ini sudah terdaftar pada slot jadwal tersebut.',
        'DUPLICATE_BOOKING',
        409
      );
    }
    next(err);
  } finally {
    client.release();
  }
};

// 2. Ambil daftar seluruh jadwal terapi yang sudah dipesan
const getAllBookings = async (req, res, next) => {
  try {
    const {
      date,
      start_date,
      end_date,
      therapist_id,
      student_id,
      status,
      search,
      page,
      limit,
    } = req.query;

    const shouldPaginate = page !== undefined || limit !== undefined;
    const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 200);
    const offset = (parsedPage - 1) * parsedLimit;

    let query = `
      SELECT
        b.id,
        b.booking_code,
        b.student_id,
        COALESCE(NULLIF(st.full_name, ''), 'Siswa') AS student_name,
        b.switched_from_student_id,
        b.switch_reason,
        b.switched_at,
        b.therapist_id,
        t.name AS therapist_name,
        t.specialty,
        t.room,
        b.slot_id,
        s.slot_date,
        s.start_time,
        s.end_time,
        s.is_switchable,
        s.switch_policy,
        b.service_type,
        b.notes,
        b.status,
        b.created_at${shouldPaginate ? ',\n        COUNT(*) OVER()::INT AS total_count' : ''}
      FROM bookings b
      JOIN students st ON b.student_id = st.id
      JOIN therapists t ON b.therapist_id = t.id
      JOIN therapist_slots s ON b.slot_id = s.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (req.user.role === 'parent') {
      query += ` AND st.parent_id = $${paramIndex} AND st.deleted_at IS NULL`;
      params.push(req.user.id);
      paramIndex++;
    } else if (['employee', 'therapist'].includes(req.user.role)) {
      query += ` AND t.user_id = $${paramIndex}`;
      params.push(req.user.id);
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

    if (therapist_id) {
      query += ` AND b.therapist_id = $${paramIndex}`;
      params.push(therapist_id);
      paramIndex++;
    }
    if (student_id) {
      query += ` AND b.student_id = $${paramIndex}`;
      params.push(student_id);
      paramIndex++;
    }
    if (status) {
      query += ` AND b.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }
    if (search && String(search).trim()) {
      query += ` AND (
        b.id::text ILIKE $${paramIndex}
        OR st.full_name ILIKE $${paramIndex}
        OR b.student_id ILIKE $${paramIndex}
        OR t.name ILIKE $${paramIndex}
        OR b.service_type ILIKE $${paramIndex}
      )`;
      params.push(`%${String(search).trim()}%`);
      paramIndex++;
    }

    query += ' ORDER BY s.slot_date DESC, s.start_time ASC';

    if (shouldPaginate) {
      query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
      params.push(parsedLimit, offset);
    }

    query += ';';

    const result = await pool.query(query, params);

    if (shouldPaginate) {
      const total = result.rows.length > 0 ? result.rows[0].total_count : 0;
      const rows = result.rows.map(({ total_count, ...row }) => row);
      return paginatedResponse(
        res,
        'Daftar pemesanan jadwal terapi berhasil diambil.',
        rows,
        {
          page: parsedPage,
          limit: parsedLimit,
          total,
          totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
        }
      );
    }

    return successResponse(res, 'Daftar pemesanan jadwal terapi berhasil diambil.', result.rows);
  } catch (err) {
    next(err);
  }
};

// 3. Ubah status sesi (completed / cancelled / no_show) & pulihkan kuota jika siswa batal/tidak hadir
const updateBookingStatus = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    await client.query('BEGIN');

    const bookingResult = await client.query(
      `SELECT b.*, st.parent_id AS student_parent_id, t.user_id AS therapist_user_id
       FROM bookings b
       JOIN students st ON b.student_id = st.id
       JOIN therapists t ON b.therapist_id = t.id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [id]
    );

    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Data pemesanan jadwal tidak ditemukan.', 'BOOKING_NOT_FOUND', 404);
    }

    const existing = bookingResult.rows[0];

    if (req.user.role === 'parent') {
      if (existing.student_parent_id !== req.user.id) {
        await client.query('ROLLBACK');
        return errorResponse(
          res,
          'Akses terlarang. Anda tidak memiliki izin untuk mengubah pemesanan jadwal ini.',
          'FORBIDDEN',
          403
        );
      }

      if (status !== 'cancelled') {
        await client.query('ROLLBACK');
        return errorResponse(
          res,
          'Orang tua hanya diizinkan untuk membatalkan pemesanan jadwal.',
          'FORBIDDEN',
          403
        );
      }
    }

    if (
      ['employee', 'therapist'].includes(req.user.role) &&
      (!existing.therapist_user_id || existing.therapist_user_id !== req.user.id)
    ) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Akses terlarang. Anda hanya dapat mengubah status pemesanan untuk jadwal terapis Anda sendiri.',
        'FORBIDDEN',
        403
      );
    }

    if (existing.status === 'cancelled') {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Pemesanan yang sudah dibatalkan tidak dapat diubah kembali.',
        'BOOKING_ALREADY_CANCELLED',
        400
      );
    }

    if (['completed', 'no_show', 'switched'].includes(existing.status)) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        `Pemesanan dengan status '${existing.status}' tidak dapat diubah kembali.`,
        'INVALID_STATUS_TRANSITION',
        400
      );
    }

    const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[existing.status] || [];
    if (!allowedNextStatuses.includes(status)) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        `Transisi status dari '${existing.status}' ke '${status}' tidak diizinkan.`,
        'INVALID_STATUS_TRANSITION',
        400
      );
    }

    const updatedBooking = await client.query(
      `UPDATE bookings
       SET status = $1, notes = COALESCE($2, notes), updated_at = NOW()
       WHERE id = $3 AND status = $4
       RETURNING *`,
      [status, notes || null, id, existing.status]
    );

    if (updatedBooking.rows.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Status pemesanan berubah secara bersamaan. Silakan muat ulang dan coba lagi.',
        'INVALID_STATUS_TRANSITION',
        409
      );
    }

    // Pulihkan 1 kuota slot pada transisi valid confirmed -> cancelled atau confirmed -> no_show (agar slot bisa diisi/di-switch siswa lain)
    if (existing.status === 'confirmed' && ['cancelled', 'no_show'].includes(status)) {
      const slotResult = await client.query(
        'SELECT * FROM therapist_slots WHERE id = $1 FOR UPDATE',
        [existing.slot_id]
      );
      if (slotResult.rows.length > 0) {
        const slot = slotResult.rows[0];
        const restoredCount = Math.max(slot.booked_count - 1, 0);
        const restoredStatus =
          slot.status === 'closed'
            ? 'closed'
            : restoredCount >= slot.max_quota
              ? 'full'
              : 'available';

        await client.query(
          `UPDATE therapist_slots
           SET booked_count = $1, status = $2, updated_at = NOW()
           WHERE id = $3`,
          [restoredCount, restoredStatus, slot.id]
        );
      }
    }

    await client.query('COMMIT');
    return successResponse(
      res,
      `Status pemesanan jadwal berhasil diubah menjadi ${status}.`,
      updatedBooking.rows[0]
    );
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// 4. Kebijakan Switch Jadwal: Alihkan slot siswa yang tidak hadir langsung ke siswa pengganti
const switchBookingStudent = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { replacement_student_id, reason, notes } = req.body;
    const switchedBy = req.user?.id || req.user?.userId || null;

    await client.query('BEGIN');

    const bookingResult = await client.query(
      `SELECT b.*, t.user_id AS therapist_user_id, t.name AS therapist_name, t.room
       FROM bookings b
       JOIN therapists t ON b.therapist_id = t.id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [id]
    );

    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Data pemesanan jadwal tidak ditemukan.', 'BOOKING_NOT_FOUND', 404);
    }

    const existingBooking = bookingResult.rows[0];

    if (
      ['employee', 'therapist'].includes(req.user.role) &&
      (!existingBooking.therapist_user_id || existingBooking.therapist_user_id !== req.user.id)
    ) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Akses terlarang. Anda hanya dapat melakukan switch untuk jadwal terapis Anda sendiri.',
        'FORBIDDEN',
        403
      );
    }

    if (existingBooking.status !== 'confirmed') {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        `Hanya pemesanan berstatus 'confirmed' yang dapat di-switch (status saat ini: '${existingBooking.status}').`,
        'BOOKING_NOT_SWITCHABLE',
        400
      );
    }

    if (String(existingBooking.student_id) === String(replacement_student_id)) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Siswa pengganti tidak boleh sama dengan siswa yang sedang terjadwal.',
        'SAME_STUDENT_SWITCH',
        400
      );
    }

    const slotResult = await client.query(
      'SELECT * FROM therapist_slots WHERE id = $1 FOR UPDATE',
      [existingBooking.slot_id]
    );
    const slot = slotResult.rows[0];

    if (!slot || slot.status === 'closed') {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Slot jadwal sudah ditutup atau tidak ditemukan.', 'SLOT_CLOSED', 400);
    }

    if (slot.is_switchable === false) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Slot jadwal ini tidak mengizinkan pengalihan (switch) siswa.',
        'SLOT_NOT_SWITCHABLE',
        400
      );
    }

    const replacementResult = await client.query(
      'SELECT id, status, deleted_at, full_name FROM students WHERE id = $1 FOR UPDATE',
      [replacement_student_id]
    );
    if (replacementResult.rows.length === 0 || replacementResult.rows[0].deleted_at) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Data siswa pengganti tidak ditemukan atau tidak aktif.', 'STUDENT_NOT_FOUND', 404);
    }

    const replacementStudent = replacementResult.rows[0];
    if (!['approved', 'active'].includes(replacementStudent.status)) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Siswa pengganti belum berstatus disetujui/aktif.',
        'STUDENT_NOT_APPROVED',
        400
      );
    }

    const conflictCheck = await client.query(
      `SELECT b.id, s.start_time, s.end_time
       FROM bookings b
       JOIN therapist_slots s ON b.slot_id = s.id
       WHERE b.student_id = $1
         AND b.status IN ('confirmed', 'completed')
         AND s.slot_date = $2
         AND s.start_time < $4::time
         AND s.end_time > $3::time`,
      [replacement_student_id, slot.slot_date, slot.start_time, slot.end_time]
    );

    if (conflictCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      const bentrok = conflictCheck.rows[0];
      return errorResponse(
        res,
        `Siswa pengganti sudah memiliki jadwal terapi lain pada pukul ${String(bentrok.start_time).slice(0, 5)} - ${String(bentrok.end_time).slice(0, 5)}.`,
        'STUDENT_SCHEDULE_CONFLICT',
        409
      );
    }

    const switchReason =
      reason || 'Siswa terjadwal tidak hadir sehingga slot langsung di-switch ke siswa pengganti.';

    await client.query(
      `UPDATE bookings
       SET status = 'switched',
           switch_reason = $1,
           switched_at = NOW(),
           updated_at = NOW()
       WHERE id = $2`,
      [switchReason, existingBooking.id]
    );

    const newBookingResult = await client.query(
      `INSERT INTO bookings (
        student_id, slot_id, therapist_id, service_type, notes, booked_by,
        switched_from_student_id, switch_reason, switched_at, booking_code
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), 'LN-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT || CLOCK_TIMESTAMP()::TEXT) FROM 1 FOR 6)))
      RETURNING *`,
      [
        replacement_student_id,
        existingBooking.slot_id,
        existingBooking.therapist_id,
        existingBooking.service_type,
        notes || existingBooking.notes || null,
        switchedBy,
        existingBooking.student_id,
        switchReason,
      ]
    );

    await client.query('COMMIT');

    return successResponse(
      res,
      'Jadwal berhasil di-switch kepada siswa pengganti.',
      {
        previous_booking_id: existingBooking.id,
        previous_student_id: existingBooking.student_id,
        booking: {
          ...newBookingResult.rows[0],
          student_name: replacementStudent.full_name || 'Siswa',
          therapist_name: existingBooking.therapist_name,
          room: existingBooking.room,
          slot_date: slot.slot_date,
          start_time: slot.start_time,
          end_time: slot.end_time,
          remaining_quota: Math.max(slot.max_quota - slot.booked_count, 0),
        },
      },
      201
    );
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return errorResponse(
        res,
        'Siswa pengganti sudah terdaftar pada slot jadwal tersebut.',
        'DUPLICATE_BOOKING',
        409
      );
    }
    next(err);
  } finally {
    client.release();
  }
};

// 5. Update booking detail (therapist, service_type, notes) - Admin only
const updateBookingDetail = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { therapist_id, service_type, notes } = req.body;

    if (req.user.role !== 'admin') {
      return errorResponse(
        res,
        'Hanya admin yang dapat mengubah detail booking.',
        'FORBIDDEN',
        403
      );
    }

    await client.query('BEGIN');

    // Ambil booking beserta info slotnya
    const bookingResult = await client.query(
      `SELECT b.*, s.slot_date, s.start_time, s.end_time
       FROM bookings b
       JOIN therapist_slots s ON b.slot_id = s.id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [id]
    );

    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Booking tidak ditemukan.', 'BOOKING_NOT_FOUND', 404);
    }

    const existing = bookingResult.rows[0];

    // Validasi: hanya booking yang masih aktif (confirmed) yang boleh diubah
    if (existing.status !== 'confirmed') {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        `Booking dengan status '${existing.status}' tidak dapat diubah lagi.`,
        'BOOKING_NOT_EDITABLE',
        400
      );
    }

    const targetTherapistId = therapist_id || existing.therapist_id;
    const targetServiceType = service_type || existing.service_type;

    // Validasi terapis aktif
    const therapistCheck = await client.query(
      'SELECT id, name, room FROM therapists WHERE id = $1 AND is_active = TRUE',
      [targetTherapistId]
    );
    if (therapistCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Terapis tidak ditemukan atau tidak aktif.',
        'THERAPIST_NOT_FOUND',
        404
      );
    }
    const targetTherapist = therapistCheck.rows[0];

    // Validasi bentrok jadwal terapis pengganti pada tanggal & jam yang sama
    if (therapist_id && therapist_id !== existing.therapist_id) {
      const therapistConflict = await client.query(
        `SELECT b.id, s.start_time, s.end_time
         FROM bookings b
         JOIN therapist_slots s ON b.slot_id = s.id
         WHERE b.therapist_id = $1
           AND b.id <> $2
           AND b.status = 'confirmed'
           AND s.slot_date = $3
           AND s.start_time < $5::time
           AND s.end_time > $4::time`,
        [
          targetTherapistId,
          existing.id,
          existing.slot_date,
          existing.start_time,
          existing.end_time,
        ]
      );

      if (therapistConflict.rows.length > 0) {
        await client.query('ROLLBACK');
        const bentrok = therapistConflict.rows[0];
        return errorResponse(
          res,
          `Terapis ${targetTherapist.name} sudah memiliki jadwal lain pada pukul ${String(bentrok.start_time).slice(0, 5)} - ${String(bentrok.end_time).slice(0, 5)}.`,
          'THERAPIST_SCHEDULE_CONFLICT',
          409
        );
      }
    }

    // Validasi kesesuaian jadwal layanan terapis (jika terapis memiliki service schedule)
    const scheduleCheck = await client.query(
      `SELECT
         EXISTS(
           SELECT 1 FROM therapist_service_schedules WHERE therapist_id = $1
         ) AS has_schedules,
         EXISTS(
           SELECT 1
           FROM therapist_service_schedules
           WHERE therapist_id = $1
             AND service_type = $2
             AND day_of_week = EXTRACT(DOW FROM $3::date)::SMALLINT
             AND $4::time >= start_time
             AND $5::time <= end_time
         ) AS matches_schedule`,
      [
        targetTherapistId,
        targetServiceType,
        existing.slot_date,
        existing.start_time,
        existing.end_time,
      ]
    );

    if (scheduleCheck.rows[0].has_schedules && !scheduleCheck.rows[0].matches_schedule) {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        `Terapis ${targetTherapist.name} tidak memiliki jadwal untuk layanan "${targetServiceType}" pada waktu tersebut.`,
        'SERVICE_TYPE_MISMATCH',
        400
      );
    }

    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (therapist_id !== undefined) {
      updates.push(`therapist_id = $${paramIndex}`);
      values.push(therapist_id);
      paramIndex++;
    }
    if (service_type !== undefined) {
      updates.push(`service_type = $${paramIndex}`);
      values.push(service_type);
      paramIndex++;
    }
    if (notes !== undefined) {
      updates.push(`notes = $${paramIndex}`);
      values.push(notes);
      paramIndex++;
    }

    if (updates.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Tidak ada data yang diubah.', 'NO_DATA_TO_UPDATE', 400);
    }

    updates.push('updated_at = NOW()');
    values.push(id);

    const result = await client.query(
      `UPDATE bookings
       SET ${updates.join(', ')}
       WHERE id = $${paramIndex}
       RETURNING *`,
      values
    );

    await client.query('COMMIT');

    return successResponse(res, 'Detail booking berhasil diperbarui.', {
      ...result.rows[0],
      therapist_name: targetTherapist.name,
      room: targetTherapist.room,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

module.exports = {
  createBooking,
  getAllBookings,
  updateBookingStatus,
  switchBookingStudent,
  updateBookingDetail,
};