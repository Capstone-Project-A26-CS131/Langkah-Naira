const pool = require('../../config/db');
const { successResponse, errorResponse } = require('../../utils/response');

// 1. Ambil daftar terapis beserta ringkasan kuota (untuk TherapistsQuotaSection.jsx)
const getAllTherapists = async (req, res, next) => {
  try {
    const { search } = req.query;
    const params = [];
    let whereClause = 'WHERE t.is_active = TRUE';

    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (t.name ILIKE $1 OR t.specialty ILIKE $1 OR t.room ILIKE $1)`;
    }

    const query = `
      SELECT 
        t.id,
        t.name,
        t.specialty,
        t.room,
        t.schedule_days AS "scheduleDays",
        t.is_active,
        COALESCE(SUM(s.booked_count), 0)::INT AS "usedSlots",
        COALESCE(NULLIF(SUM(s.max_quota), 0), t.default_max_slots)::INT AS "maxSlots",
        t.created_at
      FROM therapists t
      LEFT JOIN therapist_slots s 
        ON t.id = s.therapist_id AND s.status != 'closed'
      ${whereClause}
      GROUP BY t.id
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
    const { user_id, name, specialty, room, schedule_days, default_max_slots } = req.body;

    const query = `
      INSERT INTO therapists (user_id, name, specialty, room, schedule_days, default_max_slots)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, user_id, name, specialty, room, schedule_days AS "scheduleDays", default_max_slots AS "maxSlots", is_active, created_at;
    `;
    const values = [
      user_id || null,
      name,
      specialty,
      room,
      schedule_days,
      default_max_slots || 10,
    ];

    const result = await pool.query(query, values);
    return successResponse(res, 'Data terapis baru berhasil ditambahkan.', result.rows[0], 201);
  } catch (err) {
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

    const allowedFields = ['name', 'specialty', 'room', 'schedule_days', 'default_max_slots'];
    const updates = [];
    const values = [];
    let paramIndex = 1;

    for (const key of allowedFields) {
      if (data[key] !== undefined) {
        updates.push(`${key} = $${paramIndex}`);
        values.push(data[key]);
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
      RETURNING id, name, specialty, room, schedule_days AS "scheduleDays", default_max_slots AS "maxSlots", updated_at;
    `;

    const result = await pool.query(query, values);
    return successResponse(res, 'Data terapis berhasil diperbarui.', result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// 4. Buat slot jam praktik & kuota harian terapis (Fitur Wajib Admin)
const createTherapistSlot = async (req, res, next) => {
  try {
    const { therapist_id, slot_date, start_time, end_time, max_quota } = req.body;

    // Validasi logika jam selesai harus lebih besar dari jam mulai
    if (start_time >= end_time) {
      return errorResponse(
        res,
        'Jam selesai harus lebih akhir daripada jam mulai.',
        'INVALID_TIME_RANGE',
        400
      );
    }

    // Pastikan terapis aktif dan tersedia
    const therapistCheck = await pool.query(
      'SELECT id, name, room FROM therapists WHERE id = $1 AND is_active = TRUE',
      [therapist_id]
    );
    if (therapistCheck.rows.length === 0) {
      return errorResponse(res, 'Data terapis tidak ditemukan atau tidak aktif.', 'THERAPIST_NOT_FOUND', 404);
    }

    // Cek apakah rentang jam beririsan (overlap) dengan slot yang sudah ada di tanggal yang sama
    const overlapCheck = await pool.query(
      `SELECT id, start_time, end_time
       FROM therapist_slots
       WHERE therapist_id = $1
         AND slot_date = $2
         AND start_time < $4::time
         AND end_time > $3::time`,
      [therapist_id, slot_date, start_time, end_time]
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
      INSERT INTO therapist_slots (therapist_id, slot_date, start_time, end_time, max_quota)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const result = await pool.query(query, [
      therapist_id,
      slot_date,
      start_time,
      end_time,
      max_quota || 1,
    ]);

    return successResponse(
      res,
      'Slot jadwal dan kuota terapis berhasil dibuat.',
      result.rows[0],
      201
    );
  } catch (err) {
    // Error code 23505 = melanggar constraint UNIQUE (jadwal kembar)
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

// 5. Ambil daftar slot jadwal & sisa kuota (untuk Admin & Orang Tua saat memilih jadwal)
const getTherapistSlots = async (req, res, next) => {
  try {
    const { therapist_id, date, status } = req.query;

    let query = `
      SELECT 
        s.id,
        s.therapist_id,
        t.name AS therapist_name,
        t.specialty,
        t.room,
        s.slot_date,
        s.start_time,
        s.end_time,
        s.max_quota,
        s.booked_count,
        (s.max_quota - s.booked_count) AS remaining_quota,
        s.status
      FROM therapist_slots s
      JOIN therapists t ON s.therapist_id = t.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (therapist_id) {
      query += ` AND s.therapist_id = $${paramIndex}`;
      params.push(therapist_id);
      paramIndex++;
    }

    if (date) {
      query += ` AND s.slot_date = $${paramIndex}`;
      params.push(date);
      paramIndex++;
    }

    if (status) {
      query += ` AND s.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    query += ' ORDER BY s.slot_date ASC, s.start_time ASC;';

    const result = await pool.query(query, params);
    return successResponse(res, 'Daftar slot jadwal terapis berhasil diambil.', result.rows);
  } catch (err) {
    next(err);
  }
};

// 6. Ubah kuota atau tutup slot jadwal (Khusus Admin)
const updateTherapistSlot = async (req, res, next) => {
  try {
    const { slotId } = req.params;
    const { max_quota, status } = req.body;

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

    // Otomatis sesuaikan status jika kuota diubah
    if (!status && newStatus !== 'closed') {
      newStatus = existingSlot.booked_count >= newMaxQuota ? 'full' : 'available';
    }

    const query = `
      UPDATE therapist_slots
      SET max_quota = $1, status = $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *;
    `;
    const result = await pool.query(query, [newMaxQuota, newStatus, slotId]);

    return successResponse(res, 'Pengaturan slot jadwal berhasil diperbarui.', result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// 7. Hapus slot jadwal yang belum dipesan (Khusus Admin)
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
  createTherapistSlot,
  getTherapistSlots,
  updateTherapistSlot,
  deleteTherapistSlot,
};