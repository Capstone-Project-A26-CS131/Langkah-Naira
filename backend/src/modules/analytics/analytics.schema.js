const Joi = require('joi');

const dateOnly = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((value, helpers) => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return helpers.error('date.invalid');
    }
    return value;
  })
  .messages({
    'string.pattern.base': 'Tanggal harus berformat YYYY-MM-DD.',
    'date.invalid': 'Tanggal harus berupa tanggal kalender yang valid.',
  });

const analyticsOverviewQuerySchema = Joi.object({
  start_date: dateOnly.required().messages({
    'any.required': 'start_date wajib diisi.',
  }),
  end_date: dateOnly.required().messages({
    'any.required': 'end_date wajib diisi.',
  }),
  status: Joi.string().valid('confirmed', 'completed', 'cancelled'),
  service_type: Joi.string().trim().min(1).max(100),
  therapist_id: Joi.string().uuid(),
  room: Joi.string().trim().min(1).max(100),
})
  .custom((value, helpers) => {
    const start = Date.parse(`${value.start_date}T00:00:00Z`);
    const end = Date.parse(`${value.end_date}T00:00:00Z`);
    if (start > end) {
      return helpers.error('analytics.dateOrder');
    }
    if ((end - start) / 86400000 > 365) {
      return helpers.error('analytics.dateRange');
    }
    return value;
  })
  .messages({
    'analytics.dateOrder': 'start_date tidak boleh setelah end_date.',
    'analytics.dateRange': 'Periode maksimal yang dapat diminta adalah 366 hari.',
  });

module.exports = {
  analyticsOverviewQuerySchema,
};
