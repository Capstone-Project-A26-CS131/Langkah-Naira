const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../../config/db');
const queryWithRetry = require('../../utils/queryWithRetry');
const { successResponse, errorResponse } = require('../../utils/response');

const EMPLOYEE_PROFILE_DEFAULTS = {
  Guru: {
    specialty: 'Terapi ABA',
    room: 'Ruang Terapi ABA 1',
    schedule_days: 'Belum ditentukan',
    default_max_slots: 15,
  },
  Prompter: {
    specialty: 'Pendamping / Prompter Terapi',
    room: 'Ruang Terapi & Kelas Pendamping',
    schedule_days: 'Belum ditentukan',
    default_max_slots: 1,
  },
  Konsultan: {
    specialty: 'Konsultan Psikologi & Asesmen',
    room: 'Belum ditentukan',
    schedule_days: 'Belum ditentukan',
    default_max_slots: 1,
  },
  Wakasek: {
    specialty: 'Belum ditentukan',
    room: 'Belum ditentukan',
    schedule_days: 'Belum ditentukan',
    default_max_slots: 1,
  },
  Kepsek: {
    specialty: 'Belum ditentukan',
    room: 'Belum ditentukan',
    schedule_days: 'Belum ditentukan',
    default_max_slots: 1,
  },
  'Ketua Yayasan': {
    specialty: 'Belum ditentukan',
    room: 'Belum ditentukan',
    schedule_days: 'Belum ditentukan',
    default_max_slots: 1,
  },
};

const signToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    const role = 'parent';

    const existing = await queryWithRetry('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return errorResponse(res, 'Email sudah terdaftar. Silakan gunakan email lain atau login.', 'EMAIL_ALREADY_EXISTS', 409);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const insertQuery = `
      INSERT INTO users (name, email, password, role, phone)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, name, email, role, phone, is_active, created_at
    `;
    const result = await queryWithRetry(insertQuery, [name, email, hashedPassword, role, phone || null]);
    const newUser = result.rows[0];

    const token = signToken(newUser);

    return successResponse(
      res,
      'Registrasi berhasil.',
      {
        user: newUser,
        token,
      },
      201
    );
  } catch (err) {
    next(err);
  }
};

const listAccountsByAdmin = async (req, res, next) => {
  try {
    const result = await queryWithRetry(`
      SELECT id, name, email, role, phone, is_active, created_at
      FROM users
      WHERE role IN ('parent', 'employee', 'therapist')
      ORDER BY created_at DESC
    `);

    return successResponse(res, 'Daftar akun berhasil diambil.', {
      users: result.rows,
    });
  } catch (err) {
    next(err);
  }
};

const resetAccountPasswordByAdmin = async (req, res, next) => {
  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(req.body.new_password, salt);
    const result = await queryWithRetry(
      `
        UPDATE users
        SET password = $1, updated_at = NOW()
        WHERE id = $2 AND role IN ('parent', 'employee', 'therapist')
        RETURNING id, name, email, role
      `,
      [hashedPassword, req.params.id],
    );

    if (result.rows.length === 0) {
      return errorResponse(res, 'Akun parent atau karyawan tidak ditemukan.', 'ACCOUNT_NOT_FOUND', 404);
    }

    return successResponse(res, 'Password akun berhasil direset.', {
      user: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
};

const createUserByAdmin = async (req, res, next) => {
  try {
    const { name, email, password, phone, role = 'therapist' } = req.body;

    const existing = await queryWithRetry('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return errorResponse(res, 'Email sudah terdaftar di sistem.', 'EMAIL_ALREADY_EXISTS', 409);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const insertQuery = `
      INSERT INTO users (name, email, password, role, phone)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, name, email, role, phone, is_active, created_at
    `;
    const result = await queryWithRetry(insertQuery, [name, email, hashedPassword, role, phone || null]);

    return successResponse(
      res,
      `Akun ${role} berhasil dibuat.`,
      { user: result.rows[0] },
      201
    );
  } catch (err) {
    next(err);
  }
};

const createStaffWithAccountByAdmin = async (req, res, next) => {
  let client;
  let transactionStarted = false;
  try {
    const {
      name,
      email,
      password,
      phone,
      role = 'employee',
      nip,
      jabatan,
      education,
    } = req.body;
    const passwordHash = await bcrypt.hash(password, await bcrypt.genSalt(10));

    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;

    // 1. Cek apakah terapis dengan NIP tersebut sudah ada di database
    let existingTherapist = null;
    const cleanNip = nip ? String(nip).trim() : '';
    if (cleanNip) {
      const tRes = await client.query('SELECT id, user_id, nip, name FROM therapists WHERE nip = $1', [cleanNip]);
      if (tRes.rows.length > 0) {
        existingTherapist = tRes.rows[0];
      }
    }

    // 2. Buat akun login baru di tabel users
    const userResult = await client.query(
      `INSERT INTO users (name, email, password, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, name, email, role, phone, is_active, created_at`,
      [name, email, passwordHash, role, phone || null],
    );
    if (userResult.rowCount === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return errorResponse(res, 'Email sudah terdaftar di sistem.', 'EMAIL_ALREADY_EXISTS', 409);
    }

    const newUserId = userResult.rows[0].id;
    let employeeResult;

    if (existingTherapist) {
      // 3A. Jika terapis sudah ada (misal hasil import data science), tautkan user_id ke terapis tersebut
      const updateTRes = await client.query(
        `UPDATE therapists
         SET user_id = $1, name = COALESCE($2, name), jabatan = COALESCE($3, jabatan),
             phone = COALESCE($4, phone), email = COALESCE($5, email), updated_at = NOW()
         WHERE id = $6
         RETURNING id, user_id, nip, name, jabatan, education, specialty, phone, email,
                   room, schedule_days AS "scheduleDays", default_max_slots AS "maxSlots",
                   is_active, created_at`,
        [newUserId, name || null, jabatan || null, phone || null, email || null, existingTherapist.id]
      );
      employeeResult = updateTRes;
    } else {
      // 3B. Jika belum ada, buat record baru di therapists
      const employeeDefaults = EMPLOYEE_PROFILE_DEFAULTS[jabatan] || {
        specialty: 'Layanan Terapi',
        room: 'Ruang Terapi',
        schedule_days: 'Belum ditentukan',
        default_max_slots: 10,
      };

      const insertTRes = await client.query(
        `INSERT INTO therapists (
          user_id, nip, name, jabatan, education, specialty, phone, email,
          room, schedule_days, default_max_slots, is_active
        )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE)
         ON CONFLICT (nip) WHERE nip IS NOT NULL DO NOTHING
         RETURNING id, user_id, nip, name, jabatan, education, specialty, phone, email,
                   room, schedule_days AS "scheduleDays", default_max_slots AS "maxSlots",
                   is_active, created_at`,
        [
          newUserId,
          cleanNip || null,
          name,
          jabatan,
          education || null,
          employeeDefaults.specialty,
          phone || null,
          email,
          employeeDefaults.room,
          employeeDefaults.schedule_days,
          employeeDefaults.default_max_slots,
        ],
      );
      if (insertTRes.rowCount === 0) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return errorResponse(res, 'NIP karyawan sudah terdaftar.', 'DUPLICATE_NIP', 409);
      }
      employeeResult = insertTRes;
    }

    await client.query('COMMIT');
    transactionStarted = false;
    return successResponse(
      res,
      'Akun dan profil karyawan berhasil dibuat dan ditautkan.',
      { user: userResult.rows[0], employee: employeeResult.rows[0] },
      201,
    );
  } catch (err) {
    if (client && transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        err.rollbackError = rollbackError.message;
      }
    }
    next(err);
  } finally {
    if (client) client.release();
  }
};

const createParentByAdmin = async (req, res, next) => {
  let client;
  let transactionStarted = false;
  try {
    const { name, email, password, phone, student_ids: studentIds = [] } = req.body;
    const passwordHash = await bcrypt.hash(password, await bcrypt.genSalt(10));

    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;

    const userResult = await client.query(
      `INSERT INTO users (name, email, password, role, phone)
       VALUES ($1, $2, $3, 'parent', $4)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, name, email, role, phone, is_active, created_at`,
      [name, email, passwordHash, phone || null],
    );
    if (userResult.rowCount === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return errorResponse(res, 'Email sudah terdaftar di sistem.', 'EMAIL_ALREADY_EXISTS', 409);
    }

    let linkedStudents = [];
    if (studentIds.length > 0) {
      const availableStudents = await client.query(
        `SELECT id
         FROM students
         WHERE id = ANY($1::varchar[])
           AND parent_id IS NULL
           AND deleted_at IS NULL
         FOR UPDATE`,
        [studentIds],
      );
      if (availableStudents.rowCount !== studentIds.length) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return errorResponse(
          res,
          'Satu atau beberapa siswa sudah tertaut ke akun lain atau tidak tersedia.',
          'STUDENT_NOT_AVAILABLE',
          409,
        );
      }

      const linkResult = await client.query(
        `UPDATE students
         SET parent_id = $1
         WHERE id = ANY($2::varchar[])
           AND parent_id IS NULL
           AND deleted_at IS NULL
         RETURNING id, full_name`,
        [userResult.rows[0].id, studentIds],
      );
      if (linkResult.rowCount !== studentIds.length) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return errorResponse(
          res,
          'Siswa tidak dapat ditautkan ke akun parent.',
          'STUDENT_NOT_AVAILABLE',
          409,
        );
      }
      linkedStudents = linkResult.rows;
    }

    await client.query('COMMIT');
    transactionStarted = false;
    return successResponse(
      res,
      'Akun parent berhasil dibuat.',
      { user: userResult.rows[0], students: linkedStudents },
      201,
    );
  } catch (err) {
    if (client && transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        err.rollbackError = rollbackError.message;
      }
    }
    next(err);
  } finally {
    if (client) client.release();
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const query = 'SELECT id, name, email, password, role, phone, is_active FROM users WHERE email = $1';
    const result = await queryWithRetry(query, [email]);

    if (result.rows.length === 0) {
      return errorResponse(res, 'Email atau password salah.', 'INVALID_CREDENTIALS', 401);
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return errorResponse(res, 'Akun Anda dinonaktifkan. Silakan hubungi admin.', 'ACCOUNT_INACTIVE', 403);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return errorResponse(res, 'Email atau password salah.', 'INVALID_CREDENTIALS', 401);
    }

    const token = signToken(user);
    const { password: _, ...userData } = user;

    return successResponse(res, 'Login berhasil.', {
      user: userData,
      token,
    });
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    return successResponse(res, 'Profil pengguna berhasil diambil.', {
      user: req.user,
    });
  } catch (err) {
    next(err);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { name, phone, current_password, new_password } = req.body;

    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramIndex}`);
      values.push(name);
      paramIndex++;
    }

    if (phone !== undefined) {
      updates.push(`phone = $${paramIndex}`);
      values.push(phone || null);
      paramIndex++;
    }

    if (typeof new_password === 'string' && new_password.length > 0) {
      const userResult = await queryWithRetry('SELECT password FROM users WHERE id = $1', [userId]);
      if (userResult.rows.length === 0) {
        return errorResponse(res, 'User tidak ditemukan.', 'USER_NOT_FOUND', 404);
      }

      const isCurrentValid = await bcrypt.compare(current_password || '', userResult.rows[0].password);
      if (!isCurrentValid) {
        return errorResponse(res, 'Password saat ini tidak sesuai.', 'INVALID_CURRENT_PASSWORD', 400);
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(new_password, salt);
      updates.push(`password = $${paramIndex}`);
      values.push(hashedPassword);
      paramIndex++;
    }

    if (updates.length === 0) {
      return errorResponse(res, 'Tidak ada data profil yang dikirim untuk diperbarui.', 'NO_DATA_TO_UPDATE', 400);
    }

    updates.push('updated_at = NOW()');
    values.push(userId);

    const updateQuery = `
      UPDATE users
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, name, email, role, phone, is_active
    `;
    const result = await queryWithRetry(updateQuery, values);

    return successResponse(res, 'Profil pengguna berhasil diperbarui.', {
      user: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  listAccountsByAdmin,
  resetAccountPasswordByAdmin,
  createUserByAdmin,
  createStaffWithAccountByAdmin,
  createParentByAdmin,
  login,
  getMe,
  updateMe,
};
