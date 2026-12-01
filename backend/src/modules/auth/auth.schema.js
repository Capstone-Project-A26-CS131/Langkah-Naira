const Joi = require('joi');

// Synchronized with AuthPage.jsx password rules (min 6, max 50, upper + lower + number)
const passwordSchema = Joi.string()
  .min(6)
  .max(50)
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
  .required()
  .messages({
    'string.min': 'Password minimal 6 karakter.',
    'string.max': 'Password maksimal 50 karakter.',
    'string.pattern.base': 'Password harus mengandung huruf besar, huruf kecil, dan angka.',
    'string.empty': 'Password tidak boleh kosong.',
    'any.required': 'Password wajib diisi.',
  });

const baseAccountFields = {
  name: Joi.string().trim().min(3).max(150).required().messages({
    'string.base': 'Nama harus berupa teks.',
    'string.empty': 'Nama tidak boleh kosong.',
    'string.min': 'Nama minimal 3 karakter.',
    'string.max': 'Nama maksimal 150 karakter.',
    'any.required': 'Nama wajib diisi.',
  }),
  email: Joi.string().email().trim().lowercase().max(150).required().messages({
    'string.email': 'Format email tidak valid.',
    'string.empty': 'Email tidak boleh kosong.',
    'any.required': 'Email wajib diisi.',
  }),
  password: passwordSchema,
  phone: Joi.string()
    .trim()
    .pattern(/^[0-9+() -]{9,20}$/)
    .allow(null, '')
    .messages({
      'string.pattern.base': 'Format nomor telepon tidak valid.',
    }),
};

const registerSchema = Joi.object({
  ...baseAccountFields,
  role: Joi.string().valid('parent').default('parent').messages({
    'any.only': 'Registrasi publik hanya diizinkan untuk role parent.',
  }),
});

const createUserByAdminSchema = Joi.object({
  ...baseAccountFields,
  role: Joi.string().valid('therapist', 'admin').default('therapist').messages({
    'any.only': 'Role akun yang dibuat admin harus therapist atau admin.',
  }),
});

const loginSchema = Joi.object({
  email: Joi.string().email().trim().lowercase().required().messages({
    'string.email': 'Format email tidak valid.',
    'string.empty': 'Email tidak boleh kosong.',
    'any.required': 'Email wajib diisi.',
  }),
  password: Joi.string().required().messages({
    'string.empty': 'Password tidak boleh kosong.',
    'any.required': 'Password wajib diisi.',
  }),
});

module.exports = {
  registerSchema,
  createUserByAdminSchema,
  loginSchema,
};
