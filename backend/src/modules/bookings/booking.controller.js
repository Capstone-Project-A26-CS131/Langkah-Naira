const pool = require('../../config/db');
const { successResponse, errorResponse } = require('../../utils/response');

// 1. Pemesanan & Penguncian Slot Jadwal Otomatis (Zero Double-Booking Engine)
const createBooking = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { student_id, slot_id, service_type, notes } = req.body;
    const bookedBy = req.user?.id || req.user?.userId || null;

    await client.query('BEGIN');

    // Kunci baris slot agar tidak bisa direbut oleh transaksi lain di detik yang sama
    const slotResult = await client.query(
      `SELECT s.*, t.name AS therapist_name, t.room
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

    // Pastikan data siswa ada dan belum dihapus
    const studentResult = await client.query('SELECT * FROM students WHERE id = $1', [student_id]);
    if (studentResult.rows.length === 0 || studentResult.rows[0].deleted_at) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Data siswa tidak ditemukan atau tidak aktif.', 'STUDENT_NOT_FOUND', 404);
    }

    // Cegah siswa yang sama terdaftar di 2 sesi berbeda pada jam yang beririsan
    const studentConflict = await client.query(
      `SELECT b.id, s.start_time, s.end_time
       FROM bookings b
       JOIN therapist_slots s ON b.slot_id = s.id
       WHERE b.student_id = $1
         AND b.status != 'cancelled'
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

    // Simpan data pemesanan jadwal
    const insertBooking = await client.query(
      `INSERT INTO bookings (student_id, slot_id, therapist_id, service_type, notes, booked_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [student_id, slot_id, slot.therapist_id, service_type, notes || null, bookedBy]
    );

    // Tambah jumlah terisi (booked_count) dan ubah status menjadi 'full' jika kuota penuh
    const newBookedCount = slot.booked_count + 1;
    const newSlotStatus = newBookedCount >= slot.max_quota ? 'full' : 'available';

    await client.query(
      `UPDATE therapist_slots
       SET booked_count = $1, status = $2, updated_at = NOW()
       WHERE id = $3`,
      [newBookedCount, newSlotStatus, slot_id]
    );

    await client.query('COMMIT');

    const student = studentResult.rows[0];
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
    const { date, therapist_id, student_id, status } = req.query;

    let query = `
      SELECT 
        b.id,
        b.student_id,
        COALESCE(to_jsonb(st)->>'full_name', to_jsonb(st)->>'name', 'Siswa') AS student_name,
        b.therapist_id,
        t.name AS therapist_name,
        t.specialty,
        t.room,
        b.slot_id,
        s.slot_date,
        s.start_time,
        s.end_time,
        b.service_type,
        b.notes,
        b.status,
        b.created_at
      FROM bookings b
      JOIN students st ON b.student_id = st.id
      JOIN therapists t ON b.therapist_id = t.id
      JOIN therapist_slots s ON b.slot_id = s.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (date) {
      query += ` AND s.slot_date = $${paramIndex}`;
      params.push(date);
      paramIndex++;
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

    query += ' ORDER BY s.slot_date DESC, s.start_time ASC;';

    const result = await pool.query(query, params);
    return successResponse(res, 'Daftar pemesanan jadwal terapi berhasil diambil.', result.rows);
  } catch (err) {
    next(err);
  }
};

// 3. Ubah status sesi (completed / cancelled) & kembalikan kuota jika dibatalkan
const updateBookingStatus = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    await client.query('BEGIN');

    const bookingResult = await client.query(
      'SELECT * FROM bookings WHERE id = $1 FOR UPDATE',
      [id]
    );

    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return errorResponse(res, 'Data pemesanan jadwal tidak ditemukan.', 'BOOKING_NOT_FOUND', 404);
    }

    const existing = bookingResult.rows[0];

    if (existing.status === 'cancelled') {
      await client.query('ROLLBACK');
      return errorResponse(
        res,
        'Pemesanan yang sudah dibatalkan tidak dapat diubah kembali.',
        'BOOKING_ALREADY_CANCELLED',
        400
      );
    }

    const updatedBooking = await client.query(
      `UPDATE bookings
       SET status = $1, notes = COALESCE($2, notes), updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, notes || null, id]
    );

    // Jika dibatalkan, kembalikan 1 kuota slot
    if (status === 'cancelled') {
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

module.exports = {
  createBooking,
  getAllBookings,
  updateBookingStatus,
};