const Joi = require('joi');

const extractRegistrationSchema = Joi.object({
  raw_text: Joi.string()
    .trim()
    .min(1)
    .max(5000)
    .required()
    .messages({
      'string.base': 'Teks pendaftaran (raw_text) harus berupa string.',
      'string.empty': 'Teks pendaftaran (raw_text) tidak boleh kosong.',
      'string.min': 'Teks pendaftaran (raw_text) tidak boleh kosong.',
      'string.max': 'Teks pendaftaran (raw_text) maksimal 5.000 karakter.',
      'any.required': 'Teks pendaftaran (raw_text) wajib diisi.',
    }),
});

const VALID_FIELDS = [
  'child_name',
  'birth_place',
  'birth_date',
  'special_needs_diagnosis',
  'living_with',
  'parent_phone',
];

const suggestFollowupSchema = Joi.object({
  missing_fields: Joi.array()
    .items(Joi.string().valid(...VALID_FIELDS))
    .min(1)
    .max(6)
    .required()
    .messages({
      'array.base': 'missing_fields harus berupa array.',
      'array.min': 'missing_fields minimal 1 item.',
      'array.max': 'missing_fields maksimal 6 item.',
      'any.required': 'missing_fields wajib diisi.',
      'array.includes': 'missing_fields berisi nama field yang tidak valid.',
    }),
});

module.exports = {
  extractRegistrationSchema,
  suggestFollowupSchema,
};