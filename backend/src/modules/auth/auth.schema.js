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
  role: Joi.string().valid('therapist').default('therapist').messages({
    'any.only': 'Role akun staf legacy hanya boleh therapist.',
  }),
});

const userIdParamSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    'string.guid': 'ID akun tidak valid.',
    'any.required': 'ID akun wajib diisi.',
  }),
});

const adminPasswordResetSchema = Joi.object({
  new_password: passwordSchema,
});

const createStaffByAdminSchema = Joi.object({
  ...baseAccountFields,
  role: Joi.string().valid('employee').default('employee').messages({
    'any.only': 'Role akun staf harus employee.',
  }),
  nip: Joi.string().trim().max(50).allow(null, '').default(null).messages({
    'string.max': 'NIP maksimal 50 karakter.',
  }),
  jabatan: Joi.string()
    .valid('Guru', 'Prompter', 'Konsultan', 'Wakasek', 'Kepsek', 'Ketua Yayasan')
    .required()
    .messages({
      'any.only': 'Jabatan karyawan tidak valid.',
      'any.required': 'Jabatan karyawan wajib dipilih.',
    }),
  education: Joi.string().trim().max(100).allow(null, '').default(null).messages({
    'string.max': 'Pendidikan maksimal 100 karakter.',
  }),
});

const createParentByAdminSchema = Joi.object({
  ...baseAccountFields,
  student_ids: Joi.array()
    .items(Joi.string().trim().min(1).max(20))
    .unique()
    .max(20)
    .default([]),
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

const updateMeSchema = Joi.object({
  name: Joi.string().trim().min(3).max(150).messages({
    'string.base': 'Nama harus berupa teks.',
    'string.empty': 'Nama tidak boleh kosong.',
    'string.min': 'Nama minimal 3 karakter.',
    'string.max': 'Nama maksimal 150 karakter.',
  }),
  phone: Joi.string()
    .trim()
    .pattern(/^[0-9+() -]{9,20}$/)
    .allow(null, '')
    .messages({
      'string.pattern.base': 'Format nomor telepon tidak valid.',
    }),
  current_password: Joi.string().allow(null, '').when('new_password', {
    is: Joi.string().min(1).required(),
    then: Joi.string().min(1).required().messages({
      'any.required': 'Password saat ini wajib diisi untuk mengganti password.',
      'string.empty': 'Password saat ini wajib diisi untuk mengganti password.',
    }),
  }),
  new_password: Joi.string()
    .min(6)
    .max(50)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
    .allow(null, '')
    .messages({
      'string.min': 'Password baru minimal 6 karakter.',
      'string.max': 'Password baru maksimal 50 karakter.',
      'string.pattern.base': 'Password baru harus mengandung huruf besar, huruf kecil, dan angka.',
    }),
}).custom((value, helpers) => {
  const hasCurrent = typeof value.current_password === 'string' && value.current_password.length > 0;
  const hasNew = typeof value.new_password === 'string' && value.new_password.length > 0;

  if (hasCurrent && !hasNew) {
    return helpers.message({ custom: 'Password baru wajib diisi.' });
  }
  if (value.name === undefined && value.phone === undefined && !hasNew) {
    return helpers.message({ custom: 'Minimal satu data profil (nama, nomor telepon, atau password baru) harus diisi.' });
  }
  return value;
});

module.exports = {
  registerSchema,
  createUserByAdminSchema,
  userIdParamSchema,
  adminPasswordResetSchema,
  createStaffByAdminSchema,
  createParentByAdminSchema,
  loginSchema,
  updateMeSchema,
};
