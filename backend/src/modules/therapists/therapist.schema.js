const Joi = require('joi');

const createTherapistSchema = Joi.object({
  user_id: Joi.string().uuid().allow(null, ''),
  nip: Joi.string().trim().max(50).allow(null, '').messages({
    'string.max': 'NIP maksimal 50 karakter.',
  }),
  name: Joi.string().trim().min(3).max(150).required().messages({
    'string.empty': 'Nama terapis tidak boleh kosong.',
    'any.required': 'Nama terapis wajib diisi.',
  }),
  jabatan: Joi.string().trim().max(100).allow(null, '').messages({
    'string.max': 'Jabatan maksimal 100 karakter.',
  }),
  education: Joi.string().trim().max(100).allow(null, '').messages({
    'string.max': 'Pendidikan maksimal 100 karakter.',
  }),
  specialty: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'Spesialisasi terapis tidak boleh kosong.',
    'any.required': 'Spesialisasi terapis wajib diisi.',
  }),
  phone: Joi.string()
    .trim()
    .pattern(/^[0-9+() -]{9,20}$/)
    .allow(null, '')
    .messages({
      'string.pattern.base': 'Format nomor telepon terapis tidak valid.',
    }),
  email: Joi.string().email().trim().lowercase().max(150).allow(null, '').messages({
    'string.email': 'Format email terapis tidak valid.',
    'string.max': 'Email terapis maksimal 150 karakter.',
  }),
  room: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'Nama ruangan tidak boleh kosong.',
    'any.required': 'Ruangan terapi wajib diisi.',
  }),
  schedule_days: Joi.string().trim().min(3).max(150).required().messages({
    'string.empty': 'Hari dan jam kerja wajib diisi.',
    'any.required': 'Jadwal hari kerja terapis wajib diisi.',
  }),
  default_max_slots: Joi.number().integer().min(1).max(50).default(5),
});

const updateTherapistSchema = createTherapistSchema
  .fork(['name', 'specialty', 'room', 'schedule_days'], (schema) => schema.optional())
  .keys({
    is_active: Joi.boolean().optional(),
  });

const createSlotSchema = Joi.object({
  therapist_id: Joi.string().uuid().required().messages({
    'string.guid': 'Format ID terapis tidak valid (harus UUID).',
    'any.required': 'Terapis wajib dipilih.',
  }),
  slot_date: Joi.date().iso().required().messages({
    'date.base': 'Tanggal slot harus berformat YYYY-MM-DD (contoh: 2026-12-05).',
    'any.required': 'Tanggal jadwal wajib diisi.',
  }),
  start_time: Joi.string()
    .pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/)
    .required()
    .messages({
      'string.pattern.base': 'Format jam mulai harus HH:MM (contoh: 09:00).',
      'any.required': 'Jam mulai wajib diisi.',
    }),
  end_time: Joi.string()
    .pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/)
    .required()
    .messages({
      'string.pattern.base': 'Format jam selesai harus HH:MM (contoh: 10:00).',
      'any.required': 'Jam selesai wajib diisi.',
    }),
  max_quota: Joi.number().integer().min(1).max(20).default(1).messages({
    'number.min': 'Kuota maksimal minimal 1 sesi.',
  }),
  is_switchable: Joi.boolean().optional(),
  switch_policy: Joi.string().trim().max(500).allow('', null).optional(),
});

const updateSlotSchema = Joi.object({
  max_quota: Joi.number().integer().min(1).max(20),
  status: Joi.string().valid('available', 'full', 'closed'),
  is_switchable: Joi.boolean(),
  switch_policy: Joi.string().trim().max(500).allow('', null),
}).min(1);

const ensureWeekSlotsSchema = Joi.object({
  start_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  end_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
});

module.exports = {
  createTherapistSchema,
  updateTherapistSchema,
  createSlotSchema,
  updateSlotSchema,
  ensureWeekSlotsSchema,
};