const Joi = require('joi');

const createBookingSchema = Joi.object({
  student_id: Joi.alternatives()
    .try(Joi.string().trim().min(1), Joi.number().integer().positive())
    .required()
    .messages({
      'any.required': 'ID siswa (student_id) wajib diisi.',
    }),
  slot_id: Joi.string().uuid().required().messages({
    'string.guid': 'Format slot_id harus berupa UUID yang valid.',
    'any.required': 'ID slot jadwal (slot_id) wajib diisi.',
  }),
  service_type: Joi.string().trim().min(3).max(100).required().messages({
    'string.empty': 'Jenis layanan terapi wajib diisi.',
    'any.required': 'Jenis layanan terapi (service_type) wajib diisi.',
  }),
  notes: Joi.string().trim().max(500).allow('', null).optional(),
});

const updateBookingStatusSchema = Joi.object({
  status: Joi.string().valid('confirmed', 'completed', 'cancelled', 'no_show').required().messages({
    'any.only': 'Status hanya boleh bernilai confirmed, completed, cancelled, atau no_show.',
    'any.required': 'Status baru wajib diisi.',
  }),
  notes: Joi.string().trim().max(500).allow('', null).optional(),
});

const switchBookingSchema = Joi.object({
  replacement_student_id: Joi.alternatives()
    .try(Joi.string().trim().min(1), Joi.number().integer().positive())
    .required()
    .messages({
      'any.required': 'ID siswa pengganti (replacement_student_id) wajib diisi.',
    }),
  reason: Joi.string().trim().max(500).allow('', null).optional(),
  notes: Joi.string().trim().max(500).allow('', null).optional(),
});

const updateBookingDetailSchema = Joi.object({
  therapist_id: Joi.string().uuid().optional().messages({
    'string.guid': 'Format therapist_id harus UUID valid.',
  }),
  service_type: Joi.string().trim().min(3).max(100).optional(),
  notes: Joi.string().trim().max(500).allow('', null).optional(),
}).min(1).messages({
  'object.min': 'Minimal satu field harus diisi untuk update.',
});

module.exports = {
  createBookingSchema,
  updateBookingStatusSchema,
  switchBookingSchema,
  updateBookingDetailSchema,
};