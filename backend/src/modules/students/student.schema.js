const Joi = require('joi');

// Coerces empty strings to null so optional enum/nullable fields do not violate Postgres CHECK constraints
const customJoi = Joi.extend((joi) => ({
  type: 'nullableString',
  base: joi.string().trim().allow(null),
  coerce: {
    from: 'string',
    method(value) {
      if (value.trim() === '') {
        return { value: null };
      }
      return { value };
    },
  },
}));

const requiredText = (max, messages) => {
  let schema = Joi.string().trim().min(1);
  if (max) schema = schema.max(max);
  return schema.required().messages(messages);
};

const emergencyPhoneSchema = customJoi.nullableString().pattern(/^[0-9+() -]{9,20}$/).messages({
  'string.pattern.base': 'Format nomor telepon kontak darurat tidak valid.',
});

const stringArraySchema = Joi.array().items(Joi.string().trim().min(1));

const buildStudentFields = ({ withDefaults }) => {
  const arr = (base = stringArraySchema) => (withDefaults ? base.default([]) : base);
  const bool = () => (withDefaults ? Joi.boolean().default(false) : Joi.boolean());
  const siblingCount = () =>
    (withDefaults
      ? Joi.number().integer().min(0).max(20).default(0)
      : Joi.number().integer().min(0).max(20)
    ).messages({
      'number.min': 'Jumlah saudara tidak boleh kurang dari 0.',
      'number.max': 'Jumlah saudara maksimal 20.',
      'number.integer': 'Jumlah saudara harus berupa bilangan bulat.',
    });

  return {
    photo_url: customJoi.nullableString().uri().max(255).messages({
      'string.uri': 'Format photo_url harus berupa URL valid.',
    }),

    full_name: Joi.string().trim().min(1).max(150).messages({
      'string.empty': 'Nama lengkap anak tidak boleh kosong.',
      'any.required': 'Nama lengkap anak wajib diisi.',
    }),
    nickname: customJoi.nullableString().max(80),
    gender: Joi.string().valid('L', 'P').messages({
      'any.only': 'Jenis kelamin harus L (Laki-laki) atau P (Perempuan).',
      'any.required': 'Jenis kelamin wajib dipilih.',
    }),
    religion: customJoi
      .nullableString()
      .valid('Islam', 'Katolik', 'Protestan', 'Budha', 'Hindu', 'Lainnya')
      .messages({
        'any.only': 'Agama harus salah satu dari: Islam, Katolik, Protestan, Budha, Hindu, Lainnya.',
      }),
    religion_other: customJoi.when('religion', {
      is: 'Lainnya',
      then: requiredText(100, {
        'string.base': 'Keterangan agama lainnya wajib diisi.',
        'string.empty': 'Keterangan agama lainnya tidak boleh kosong.',
        'any.required': 'Keterangan agama lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(100),
    }),

    birth_place: Joi.string().trim().min(1).max(100).required().messages({
      'string.empty': 'Tempat lahir wajib diisi.',
      'any.required': 'Tempat lahir wajib diisi.',
    }),
    birth_date: Joi.date().iso().max('now').messages({
      'date.base': 'Tanggal lahir harus berformat YYYY-MM-DD.',
      'date.max': 'Tanggal lahir tidak boleh di masa depan.',
      'any.required': 'Tanggal lahir wajib diisi.',
    }),

    living_with: Joi.string()
      .valid(
        'Kedua orang tua',
        'Ayah',
        'Ibu',
        'Paman',
        'Bibi',
        'Kakek',
        'Nenek',
        'Saudara kandung',
        'Kerabat jauh',
        'Orang tua angkat',
        'Lainnya'
      )
      .required()
      .messages({
        'any.only': 'Pilihan tinggal bersama tidak valid.',
        'any.required': 'Tinggal bersama wajib dipilih.',
      }),
    living_with_other: customJoi.when('living_with', {
      is: 'Lainnya',
      then: requiredText(100, {
        'string.base': 'Keterangan tinggal bersama lainnya wajib diisi.',
        'string.empty': 'Keterangan tinggal bersama lainnya tidak boleh kosong.',
        'any.required': 'Keterangan tinggal bersama lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(100),
    }),

    hobbies: arr(),
    hobbies_other: customJoi.when('hobbies', {
      is: Joi.array().has('Lainnya').required(),
      then: requiredText(200, {
        'string.base': 'Keterangan hobi lainnya wajib diisi.',
        'string.empty': 'Keterangan hobi lainnya tidak boleh kosong.',
        'any.required': 'Keterangan hobi lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(200),
    }),

    sibling_older: siblingCount(),
    sibling_younger: siblingCount(),

    blood_type: customJoi.nullableString().valid('A', 'B', 'AB', 'O').messages({
      'any.only': 'Golongan darah harus salah satu dari: A, B, AB, O.',
    }),

    health_aids: arr(),
    health_aids_other: customJoi.when('health_aids', {
      is: Joi.array().has('Lainnya').required(),
      then: requiredText(200, {
        'string.base': 'Keterangan alat bantu lainnya wajib diisi.',
        'string.empty': 'Keterangan alat bantu lainnya tidak boleh kosong.',
        'any.required': 'Keterangan alat bantu lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(200),
    }),

    health_notes: arr(),
    health_notes_other: customJoi.when('health_notes', {
      is: Joi.array().has('Lainnya').required(),
      then: requiredText(200, {
        'string.base': 'Keterangan catatan kesehatan lainnya wajib diisi.',
        'string.empty': 'Keterangan catatan kesehatan lainnya tidak boleh kosong.',
        'any.required': 'Keterangan catatan kesehatan lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(200),
    }),

    is_allergic: bool(),
    allergy_detail: customJoi.when('is_allergic', {
      is: true,
      then: requiredText(null, {
        'string.base': 'Detail alergi wajib diisi jika anak memiliki alergi.',
        'string.empty': 'Detail alergi tidak boleh kosong.',
        'any.required': 'Detail alergi wajib diisi jika anak memiliki alergi.',
      }),
      otherwise: customJoi.nullableString(),
    }),

    ever_hospitalized: bool(),
    hospitalized_detail: customJoi.when('ever_hospitalized', {
      is: true,
      then: requiredText(null, {
        'string.base': 'Detail riwayat rawat inap wajib diisi jika pernah dirawat.',
        'string.empty': 'Detail riwayat rawat inap tidak boleh kosong.',
        'any.required': 'Detail riwayat rawat inap wajib diisi jika pernah dirawat.',
      }),
      otherwise: customJoi.nullableString(),
    }),

    is_special_needs: bool(),
    special_needs_diagnosis: Joi.string().trim().min(1).max(500).required().messages({
      'string.empty': 'Diagnosa kebutuhan khusus wajib diisi.',
      'any.required': 'Diagnosa kebutuhan khusus wajib diisi.',
    }),

    birth_history: customJoi.nullableString().valid('Normal', 'Cesar', 'Vakum', 'Lainnya').messages({
      'any.only': 'Riwayat kelahiran harus salah satu dari: Normal, Cesar, Vakum, Lainnya.',
    }),
    birth_history_other: customJoi.when('birth_history', {
      is: 'Lainnya',
      then: requiredText(100, {
        'string.base': 'Keterangan riwayat kelahiran lainnya wajib diisi.',
        'string.empty': 'Keterangan riwayat kelahiran lainnya tidak boleh kosong.',
        'any.required': 'Keterangan riwayat kelahiran lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(100),
    }),

    height_cm: Joi.number().min(30).max(250).precision(1).allow(null).messages({
      'number.min': 'Tinggi badan minimal 30 cm.',
      'number.max': 'Tinggi badan maksimal 250 cm.',
    }),
    weight_kg: Joi.number().min(2).max(200).precision(2).allow(null).messages({
      'number.min': 'Berat badan minimal 2 kg.',
      'number.max': 'Berat badan maksimal 200 kg.',
    }),

    emergency_contact_1_phone: Joi.string().trim().pattern(/^[0-9+() -]{9,20}$/).required().messages({
      'string.empty': 'Nomor kontak darurat 1 wajib diisi.',
      'any.required': 'Nomor kontak darurat 1 wajib diisi.',
      'string.pattern.base': 'Format nomor telepon kontak darurat tidak valid.',
    }),
    emergency_contact_1_relation: customJoi.nullableString().max(50),
    emergency_contact_2_phone: emergencyPhoneSchema,
    emergency_contact_2_relation: customJoi.nullableString().max(50),
    emergency_contact_3_phone: emergencyPhoneSchema,
    emergency_contact_3_relation: customJoi.nullableString().max(50),

    personality_traits: arr(),
    personality_other: customJoi.when('personality_traits', {
      is: Joi.array().has('Lainnya').required(),
      then: requiredText(200, {
        'string.base': 'Keterangan sikap lainnya wajib diisi.',
        'string.empty': 'Keterangan sikap lainnya tidak boleh kosong.',
        'any.required': 'Keterangan sikap lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(200),
    }),

    emotional_expressions: arr(),
    emotional_other: customJoi.when('emotional_expressions', {
      is: Joi.array().has('Lainnya').required(),
      then: requiredText(200, {
        'string.base': 'Keterangan ekspresi emosi lainnya wajib diisi.',
        'string.empty': 'Keterangan ekspresi emosi lainnya tidak boleh kosong.',
        'any.required': 'Keterangan ekspresi emosi lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(200),
    }),

    social_frequency: customJoi.nullableString().valid('Sering', 'Jarang', 'Tidak pernah').messages({
      'any.only': 'Frekuensi sosial harus salah satu dari: Sering, Jarang, Tidak pernah.',
    }),
    tv_hours_per_day: customJoi.nullableString().valid('0 jam', '<1 jam', '1-2 jam', '2-3 jam', '>3 jam').messages({
      'any.only': 'Durasi menonton TV tidak valid.',
    }),
    gadget_hours_per_day: customJoi.nullableString().valid('0 jam', '<1 jam', '1-2 jam', '2-3 jam', '>3 jam').messages({
      'any.only': 'Durasi penggunaan gadget tidak valid.',
    }),
    other_habits: customJoi.nullableString(),

    // Kemandirian: A = dibantu, B = sendiri.
    independence_eating: customJoi.nullableString().valid('A', 'B'),
    independence_toilet: customJoi.nullableString().valid('A', 'B'),
    independence_wakeup: customJoi.nullableString().valid('A', 'B'),
    independence_dressing: customJoi.nullableString().valid('A', 'B'),
    independence_school_prep: customJoi.nullableString().valid('A', 'B'),
    independence_belongings: customJoi.nullableString().valid('A', 'B'),

    family_activities: arr(),
    family_activities_other: customJoi.when('family_activities', {
      is: Joi.array().has('Lainnya').required(),
      then: requiredText(200, {
        'string.base': 'Keterangan kegiatan bersama orang tua lainnya wajib diisi.',
        'string.empty': 'Keterangan kegiatan bersama orang tua lainnya tidak boleh kosong.',
        'any.required': 'Keterangan kegiatan bersama orang tua lainnya wajib diisi.',
      }),
      otherwise: customJoi.nullableString().max(200),
    }),

    preferred_schedule: customJoi.nullableString().valid('Pagi', 'Siang', 'Sore').messages({
      'any.only': 'Preferensi jadwal harus salah satu dari: Pagi, Siang, Sore.',
    }),
  };
};

const registerFields = buildStudentFields({ withDefaults: true });
const registerStudentSchema = Joi.object({
  ...registerFields,
  full_name: registerFields.full_name.required(),
  gender: registerFields.gender.required(),
  birth_date: registerFields.birth_date.required(),
});

// Separate schema without defaults prevents partial updates from overwriting omitted fields
const updateStudentSchema = Joi.object(buildStudentFields({ withDefaults: false }))
  .min(1)
  .messages({
    'object.min': 'Minimal satu field harus dikirim untuk diperbarui.',
  });

const verifyStudentSchema = Joi.object({
  status: Joi.string().valid('approved', 'rejected').required().messages({
    'any.only': 'Status verifikasi harus approved atau rejected.',
    'any.required': 'Status verifikasi wajib diisi.',
  }),
  rejection_note: Joi.when('status', {
    is: 'rejected',
    then: Joi.string().trim().min(5).required().messages({
      'any.required': 'Alasan penolakan wajib disertakan jika status rejected.',
      'string.empty': 'Alasan penolakan tidak boleh kosong.',
      'string.min': 'Alasan penolakan minimal 5 karakter.',
    }),
    otherwise: customJoi.nullableString(),
  }),
});

const studentIdParamSchema = Joi.object({
  id: Joi.string()
    .trim()
    .pattern(/^STU-\d{4}-\d{3,}$/)
    .required()
    .messages({
      'string.pattern.base': 'Format ID siswa tidak valid (contoh: STU-2026-001).',
      'any.required': 'ID siswa wajib diisi.',
    }),
});

const getAllStudentsQuerySchema = Joi.object({
  status: Joi.string()
    .valid('pending_verification', 'approved', 'rejected', 'active')
    .empty('')
    .messages({
      'any.only': 'Filter status harus salah satu dari: pending_verification, approved, rejected, active.',
    }),
  search: Joi.string().trim().max(150).allow('').optional(),
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'Parameter page harus berupa angka.',
    'number.integer': 'Parameter page harus berupa bilangan bulat.',
    'number.min': 'Parameter page minimal 1.',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'Parameter limit harus berupa angka.',
    'number.integer': 'Parameter limit harus berupa bilangan bulat.',
    'number.min': 'Parameter limit minimal 1.',
    'number.max': 'Parameter limit maksimal 100.',
  }),
});

module.exports = {
  registerStudentSchema,
  updateStudentSchema,
  verifyStudentSchema,
  studentIdParamSchema,
  getAllStudentsQuerySchema,
};
