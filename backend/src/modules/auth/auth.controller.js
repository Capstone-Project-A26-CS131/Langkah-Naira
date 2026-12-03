const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const queryWithRetry = require('../../utils/queryWithRetry');
const { successResponse, errorResponse } = require('../../utils/response');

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
  createUserByAdmin,
  login,
  getMe,
  updateMe,
};
