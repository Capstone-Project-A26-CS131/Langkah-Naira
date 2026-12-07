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

module.exports = {
  extractRegistrationSchema,
};