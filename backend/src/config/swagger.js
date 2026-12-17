const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Langkah Naira REST API',
    version: '1.0.0',
    description:
      'Dokumentasi interaktif REST API untuk Sistem Informasi Manajemen, Pendaftaran Siswa ABK, Penjadwalan Terapi (Zero Double-Booking), Analitik Operasional, dan Ekstraksi AI LK Naira Kencana.',
  },
  servers: [
    {
      url: '/',
      description: 'Server Aktif (Otomatis sesuai host)',
    },
    {
      url: 'http://localhost:5001',
      description: 'Local Development Server',
    },
    {
      url: 'https://langkah-naira-backend.vercel.app',
      description: 'Production Server (Vercel)',
    },
  ],
  tags: [
    { name: 'System', description: 'Status API & pemeriksaan koneksi database' },
    { name: 'Auth', description: 'Autentikasi JWT, registrasi akun, dan manajemen profil' },
    { name: 'Students', description: 'Formulir pendaftaran siswa ABK, upload foto, dan verifikasi admin' },
    { name: 'Therapists & Slots', description: 'Master data terapis dan pengelolaan slot/kuota harian' },
    { name: 'Bookings', description: 'Pemesanan jadwal terapi (Zero Double-Booking) dan perubahan status sesi' },
    { name: 'Analytics', description: 'Ringkasan metrik operasional berbasis periode' },
    { name: 'AI', description: 'Wrapper ekstraksi teks pendaftaran ke AI Microservice' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Masukkan JWT token dari endpoint POST /api/auth/login atau POST /api/auth/register.',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: { type: 'string', example: 'BAD_REQUEST' },
          message: { type: 'string', example: 'Pesan kesalahan.' },
        },
      },
      ValidationErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: { type: 'string', example: 'VALIDATION_ERROR' },
          message: { type: 'string', example: 'Data yang dikirim tidak valid.' },
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'email' },
                message: { type: 'string', example: 'Format email tidak valid.' },
              },
            },
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Budi Santoso' },
          email: { type: 'string', format: 'email', example: 'parent@example.com' },
          role: { type: 'string', enum: ['admin', 'parent', 'employee', 'therapist'] },
          phone: { type: 'string', nullable: true, example: '081234567890' },
          is_active: { type: 'boolean', example: true },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      StudentRegistrationInput: {
        type: 'object',
        required: ['full_name', 'gender', 'birth_date'],
        properties: {
          photo_url: { type: 'string', format: 'uri', nullable: true },
          full_name: { type: 'string', example: 'Rizky Pratama' },
          nickname: { type: 'string', nullable: true, example: 'Rizky' },
          gender: { type: 'string', enum: ['L', 'P'], example: 'L' },
          religion: {
            type: 'string',
            nullable: true,
            enum: ['Islam', 'Katolik', 'Protestan', 'Budha', 'Hindu', 'Lainnya'],
          },
          religion_other: { type: 'string', nullable: true },
          birth_place: { type: 'string', nullable: true, example: 'Bekasi' },
          birth_date: { type: 'string', format: 'date', example: '2019-03-10' },
          living_with: {
            type: 'string',
            nullable: true,
            enum: [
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
              'Lainnya',
            ],
          },
          living_with_other: { type: 'string', nullable: true },
          hobbies: { type: 'array', items: { type: 'string' } },
          hobbies_other: { type: 'string', nullable: true },
          sibling_older: { type: 'integer', minimum: 0, maximum: 20, default: 0 },
          sibling_younger: { type: 'integer', minimum: 0, maximum: 20, default: 0 },
          blood_type: { type: 'string', nullable: true, enum: ['A', 'B', 'AB', 'O'] },
          health_aids: { type: 'array', items: { type: 'string' } },
          health_aids_other: { type: 'string', nullable: true },
          health_notes: { type: 'array', items: { type: 'string' } },
          health_notes_other: { type: 'string', nullable: true },
          is_allergic: { type: 'boolean', default: false },
          allergy_detail: { type: 'string', nullable: true },
          ever_hospitalized: { type: 'boolean', default: false },
          hospitalized_detail: { type: 'string', nullable: true },
          is_special_needs: { type: 'boolean', default: false },
          special_needs_diagnosis: { type: 'string', nullable: true, example: 'Speech Delay' },
          birth_history: { type: 'string', nullable: true, enum: ['Normal', 'Cesar', 'Vakum', 'Lainnya'] },
          birth_history_other: { type: 'string', nullable: true },
          height_cm: { type: 'number', minimum: 30, maximum: 250, nullable: true },
          weight_kg: { type: 'number', minimum: 2, maximum: 200, nullable: true },
          emergency_contact_1_phone: { type: 'string', nullable: true, example: '081234567890' },
          emergency_contact_1_relation: { type: 'string', nullable: true, example: 'Ibu' },
          emergency_contact_2_phone: { type: 'string', nullable: true },
          emergency_contact_2_relation: { type: 'string', nullable: true },
          emergency_contact_3_phone: { type: 'string', nullable: true },
          emergency_contact_3_relation: { type: 'string', nullable: true },
          personality_traits: { type: 'array', items: { type: 'string' } },
          personality_other: { type: 'string', nullable: true },
          emotional_expressions: { type: 'array', items: { type: 'string' } },
          emotional_other: { type: 'string', nullable: true },
          social_frequency: { type: 'string', nullable: true, enum: ['Sering', 'Jarang', 'Tidak pernah'] },
          tv_hours_per_day: { type: 'string', nullable: true, enum: ['0 jam', '<1 jam', '1-2 jam', '2-3 jam', '>3 jam'] },
          gadget_hours_per_day: { type: 'string', nullable: true, enum: ['0 jam', '<1 jam', '1-2 jam', '2-3 jam', '>3 jam'] },
          other_habits: { type: 'string', nullable: true },
          independence_eating: { type: 'string', nullable: true, enum: ['A', 'B'] },
          independence_toilet: { type: 'string', nullable: true, enum: ['A', 'B'] },
          independence_wakeup: { type: 'string', nullable: true, enum: ['A', 'B'] },
          independence_dressing: { type: 'string', nullable: true, enum: ['A', 'B'] },
          independence_school_prep: { type: 'string', nullable: true, enum: ['A', 'B'] },
          independence_belongings: { type: 'string', nullable: true, enum: ['A', 'B'] },
          family_activities: { type: 'array', items: { type: 'string' } },
          family_activities_other: { type: 'string', nullable: true },
          preferred_schedule: { type: 'string', nullable: true, enum: ['Pagi', 'Siang', 'Sore'] },
        },
      },
      TherapistInput: {
        type: 'object',
        required: ['name', 'specialty', 'room', 'schedule_days'],
        properties: {
          user_id: { type: 'string', format: 'uuid', nullable: true },
          nip: { type: 'string', nullable: true, example: 'TRP-006' },
          name: { type: 'string', example: 'Rani Kusuma' },
          jabatan: { type: 'string', nullable: true, example: 'Guru Terapis' },
          education: { type: 'string', nullable: true, example: 'S1 Terapi Wicara' },
          specialty: { type: 'string', example: 'Terapi Wicara' },
          phone: { type: 'string', nullable: true, example: '081234567890' },
          email: { type: 'string', format: 'email', nullable: true },
          room: { type: 'string', example: 'Ruang Terapi Wicara 1' },
          schedule_days: { type: 'string', example: 'Senin - Jumat, 08:00 - 15:00' },
          default_max_slots: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
        },
      },
    },
  },
  paths: {
    '/': {
      get: {
        tags: ['System'],
        summary: 'Informasi root API',
        responses: {
          200: { description: 'Server online' },
        },
      },
    },
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'Cek kesehatan sistem & koneksi database PostgreSQL (Neon)',
        responses: {
          200: { description: 'Sistem dan database terhubung' },
          500: { description: 'Gangguan koneksi database' },
        },
      },
    },

    // ==================== AUTH ====================
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registrasi akun orang tua (parent) baru',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', minLength: 3, maxLength: 150, example: 'Budi Santoso' },
                  email: { type: 'string', format: 'email', example: 'parent@example.com' },
                  password: { type: 'string', minLength: 6, maxLength: 50, example: 'Rahasia123' },
                  phone: { type: 'string', nullable: true, example: '081234567890' },
                  role: { type: 'string', enum: ['parent'], default: 'parent' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Registrasi berhasil dan mengembalikan JWT token' },
          400: { description: 'Validasi input gagal', content: { 'application/json': { schema: { $ref: '#/components/schemas/ValidationErrorResponse' } } } },
          409: { description: 'Email sudah terdaftar', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          429: { description: 'Rate limit registrasi terlampaui' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login akun admin, parent, atau karyawan',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'admin@example.com' },
                  password: { type: 'string', example: 'Admin123' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Login berhasil dan mengembalikan user + JWT token' },
          400: { description: 'Validasi gagal' },
          401: { description: 'Email atau password salah' },
          403: { description: 'Akun dinonaktifkan' },
          429: { description: 'Rate limit login terlampaui' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Ambil profil user yang sedang login',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Profil pengguna saat ini' },
          401: { description: 'Tidak terautentikasi' },
        },
      },
      put: {
        tags: ['Auth'],
        summary: 'Perbarui profil atau password user yang sedang login',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', minLength: 3, maxLength: 150 },
                  phone: { type: 'string', nullable: true },
                  current_password: { type: 'string', nullable: true },
                  new_password: { type: 'string', minLength: 6, maxLength: 50, nullable: true },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Profil berhasil diperbarui' },
          400: { description: 'Validasi gagal' },
          401: { description: 'Token tidak valid atau current_password salah' },
        },
      },
    },
    '/api/auth/users': {
      get: {
        tags: ['Auth'],
        summary: 'Daftar akun Parent dan Karyawan untuk Admin',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Daftar akun tanpa data password' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role admin yang diizinkan' },
        },
      },
      post: {
        tags: ['Auth'],
        summary: 'Buat akun therapist legacy — khusus Admin',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Terapis Contoh' },
                  email: { type: 'string', format: 'email', example: 'therapist@example.com' },
                  password: { type: 'string', example: 'Terapis123' },
                  phone: { type: 'string', nullable: true, example: '081234567890' },
                  role: { type: 'string', enum: ['therapist'], default: 'therapist' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Akun staf berhasil dibuat' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role admin yang diizinkan' },
          409: { description: 'Email sudah terdaftar' },
        },
      },
    },
    '/api/auth/users/{id}/password': {
      patch: {
        tags: ['Auth'],
        summary: 'Reset password akun Parent atau Karyawan — khusus Admin',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['new_password'],
                properties: {
                  new_password: { type: 'string', minLength: 6, maxLength: 50 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Password berhasil direset' },
          400: { description: 'Validasi gagal' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role admin yang diizinkan' },
          404: { description: 'Akun Parent atau Karyawan tidak ditemukan' },
        },
      },
    },
    '/api/auth/staff': {
      post: {
        tags: ['Auth'],
        summary: 'Buat akun login dan profil karyawan secara atomik — khusus Admin',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password', 'jabatan'],
                properties: {
                  name: { type: 'string', example: 'Karyawan Contoh' },
                  email: { type: 'string', format: 'email', example: 'staf@example.com' },
                  password: { type: 'string', example: 'Karyawan123' },
                  phone: { type: 'string', nullable: true },
                  role: { type: 'string', enum: ['employee'], default: 'employee' },
                  nip: { type: 'string', nullable: true },
                  jabatan: {
                    type: 'string',
                    enum: ['Guru', 'Prompter', 'Konsultan', 'Wakasek', 'Kepsek', 'Ketua Yayasan'],
                  },
                  education: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Akun dan profil karyawan berhasil dibuat' },
          400: { description: 'Validasi gagal' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role admin yang diizinkan' },
          409: { description: 'Email atau NIP sudah terdaftar' },
        },
      },
    },
    '/api/auth/parents': {
      post: {
        tags: ['Auth'],
        summary: 'Buat akun parent dan tautkan ke siswa yang belum memiliki parent — khusus Admin',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', minLength: 3, maxLength: 150 },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 6, maxLength: 50 },
                  phone: { type: 'string', nullable: true },
                  student_ids: {
                    type: 'array',
                    maxItems: 20,
                    uniqueItems: true,
                    items: { type: 'string', maxLength: 20 },
                    description: 'Opsional; hanya siswa yang belum tertaut ke akun parent.',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Akun parent berhasil dibuat dan siswa terpilih ditautkan' },
          400: { description: 'Validasi gagal' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role admin yang diizinkan' },
          409: { description: 'Email sudah terdaftar atau siswa tidak tersedia' },
        },
      },
    },

    // ==================== STUDENTS ====================
    '/api/students/register': {
      post: {
        tags: ['Students'],
        summary: 'Ajukan formulir pendaftaran siswa baru (role: parent)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/StudentRegistrationInput' },
            },
          },
        },
        responses: {
          201: { description: 'Pendaftaran siswa berhasil disimpan (status: pending_verification)' },
          400: { description: 'Validasi gagal' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role parent yang diizinkan' },
        },
      },
    },
    '/api/students/my-students': {
      get: {
        tags: ['Students'],
        summary: 'Daftar anak milik orang tua yang sedang login (role: parent)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Daftar siswa milik parent' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Forbidden' },
        },
      },
    },
    '/api/students/unlinked': {
      get: {
        tags: ['Students'],
        summary: 'Daftar siswa yang belum tertaut ke akun parent — khusus Admin',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Daftar siswa tersedia untuk ditautkan' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role admin yang diizinkan' },
        },
      },
    },
    '/api/students': {
      get: {
        tags: ['Students'],
        summary: 'Daftar seluruh siswa dengan filter & paginasi (admin atau karyawan)',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['pending_verification', 'approved', 'rejected', 'active'] },
          },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Cari berdasarkan nama lengkap siswa' },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } },
        ],
        responses: {
          200: { description: 'Data siswa beserta metadata paginasi' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Forbidden' },
        },
      },
    },
    '/api/students/{id}': {
      get: {
        tags: ['Students'],
        summary: 'Detail formulir siswa berdasarkan ID (admin, therapist, atau parent pemilik)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'STU-2026-001' } },
        ],
        responses: {
          200: { description: 'Detail formulir siswa' },
          403: { description: 'Parent mengakses siswa milik akun lain' },
          404: { description: 'Siswa tidak ditemukan' },
        },
      },
      put: {
        tags: ['Students'],
        summary: 'Perbarui formulir siswa (admin atau parent pemilik sebelum approved/active)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'STU-2026-001' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/StudentRegistrationInput' },
            },
          },
        },
        responses: {
          200: { description: 'Data formulir siswa diperbarui' },
          400: { description: 'Validasi gagal' },
          403: { description: 'Formulir terkunci (STUDENT_LOCKED) atau bukan pemilik' },
          404: { description: 'Siswa tidak ditemukan' },
        },
      },
      delete: {
        tags: ['Students'],
        summary: 'Soft-delete pengajuan siswa (admin atau parent pemilik sebelum approved/active)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'STU-2026-001' } },
        ],
        responses: {
          200: { description: 'Formulir siswa berhasil dihapus' },
          403: { description: 'Formulir terkunci atau bukan pemilik' },
          404: { description: 'Siswa tidak ditemukan' },
        },
      },
    },
    '/api/students/{id}/photo': {
      post: {
        tags: ['Students'],
        summary: 'Unggah foto siswa (JPG/JPEG/PNG/WEBP, maks. 2 MB)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'STU-2026-001' } },
        ],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['photo'],
                properties: {
                  photo: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Foto siswa berhasil diunggah' },
          400: { description: 'File tidak ditemukan, format salah, atau melebihi 2 MB' },
          403: { description: 'Formulir terkunci atau bukan pemilik' },
          404: { description: 'Siswa tidak ditemukan' },
        },
      },
    },
    '/api/students/{id}/verify': {
      patch: {
        tags: ['Students'],
        summary: 'Verifikasi pendaftaran siswa (approved / rejected) — khusus Admin',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'STU-2026-001' } },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['approved', 'rejected'] },
                  rejection_note: { type: 'string', nullable: true, description: 'Wajib minimal 5 karakter jika status rejected' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Status verifikasi siswa diperbarui' },
          400: { description: 'Validasi gagal' },
          403: { description: 'Hanya role admin' },
          404: { description: 'Siswa tidak ditemukan' },
        },
      },
    },

    // ==================== THERAPISTS & SLOTS ====================
    '/api/therapists': {
      get: {
        tags: ['Therapists & Slots'],
        summary: 'Daftar terapis aktif beserta ringkasan kuota slot',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Cari nama, spesialisasi, ruangan, NIP, atau jabatan' },
        ],
        responses: {
          200: { description: 'Daftar terapis dan kuota' },
        },
      },
      post: {
        tags: ['Therapists & Slots'],
        summary: 'Tambah data terapis baru (role: admin)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/TherapistInput' } },
          },
        },
        responses: {
          201: { description: 'Terapis baru ditambahkan' },
          400: { description: 'Validasi gagal' },
          409: { description: 'NIP sudah terdaftar' },
        },
      },
    },
    '/api/therapists/{id}': {
      put: {
        tags: ['Therapists & Slots'],
        summary: 'Perbarui profil/ruangan/status terapis (role: admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/TherapistInput' } },
          },
        },
        responses: {
          200: { description: 'Data terapis diperbarui' },
          404: { description: 'Terapis tidak ditemukan' },
        },
      },
      delete: {
        tags: ['Therapists & Slots'],
        summary: 'Hapus atau nonaktifkan terapis (role: admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Terapis dihapus atau dinonaktifkan jika memiliki riwayat booking' },
          400: { description: 'Terapis masih memiliki booking aktif (confirmed)' },
          404: { description: 'Terapis tidak ditemukan' },
        },
      },
    },
    '/api/therapists/slots': {
      get: {
        tags: ['Therapists & Slots'],
        summary: 'Daftar slot jadwal & sisa kuota terapis',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'therapist_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'date', in: 'query', schema: { type: 'string', format: 'date', example: '2026-12-10' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['available', 'full', 'closed'] } },
        ],
        responses: {
          200: { description: 'Daftar slot jadwal terapis' },
        },
      },
      post: {
        tags: ['Therapists & Slots'],
        summary: 'Buat slot jadwal & kuota baru untuk terapis (role: admin)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['therapist_id', 'slot_date', 'start_time', 'end_time'],
                properties: {
                  therapist_id: { type: 'string', format: 'uuid' },
                  slot_date: { type: 'string', format: 'date', example: '2026-12-15' },
                  start_time: { type: 'string', example: '09:00' },
                  end_time: { type: 'string', example: '09:45' },
                  max_quota: { type: 'integer', minimum: 1, maximum: 20, default: 1 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Slot jadwal berhasil dibuat' },
          400: { description: 'Rentang jam tidak valid atau slot berada di waktu lampau' },
          409: { description: 'Slot jadwal bentrok / duplikat' },
        },
      },
    },
    '/api/therapists/slots/{slotId}': {
      patch: {
        tags: ['Therapists & Slots'],
        summary: 'Ubah kuota atau tutup slot jadwal (role: admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'slotId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  max_quota: { type: 'integer', minimum: 1, maximum: 20 },
                  status: { type: 'string', enum: ['available', 'full', 'closed'] },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Slot jadwal berhasil diperbarui' },
          400: { description: 'Kuota baru di bawah jumlah yang sudah terpesan' },
          404: { description: 'Slot tidak ditemukan' },
        },
      },
      delete: {
        tags: ['Therapists & Slots'],
        summary: 'Hapus slot jadwal yang belum dipesan (role: admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'slotId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Slot jadwal berhasil dihapus' },
          400: { description: 'Slot sudah memiliki booking (SLOT_HAS_BOOKINGS)' },
          404: { description: 'Slot tidak ditemukan' },
        },
      },
    },

    // ==================== BOOKINGS ====================
    '/api/bookings': {
      get: {
        tags: ['Bookings'],
        summary: 'Ambil daftar pemesanan jadwal terapi (parent hanya melihat booking anaknya)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'date', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'therapist_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'student_id', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['confirmed', 'completed', 'cancelled'] } },
        ],
        responses: {
          200: { description: 'Daftar booking terapi' },
        },
      },
      post: {
        tags: ['Bookings'],
        summary: 'Buat pemesanan jadwal terapi & kunci kuota slot (Zero Double-Booking)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['student_id', 'slot_id', 'service_type'],
                properties: {
                  student_id: { type: 'string', example: 'STU-2026-001' },
                  slot_id: { type: 'string', format: 'uuid' },
                  service_type: { type: 'string', example: 'Terapi Wicara Individual' },
                  notes: { type: 'string', nullable: true, maxLength: 500 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Jadwal terapi berhasil dikunci' },
          400: { description: 'Siswa belum disetujui, slot ditutup, atau slot waktu lampau' },
          409: { description: 'Kuota slot penuh, siswa bentrok jadwal, atau duplikat booking' },
        },
      },
    },
    '/api/bookings/{id}/status': {
      patch: {
        tags: ['Bookings'],
        summary: 'Ubah status pemesanan (confirmed -> completed/cancelled)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['confirmed', 'completed', 'cancelled'] },
                  notes: { type: 'string', nullable: true, maxLength: 500 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Status pemesanan berhasil diperbarui (kuota slot kembali jika confirmed -> cancelled)' },
          400: { description: 'Transisi status tidak diizinkan' },
          403: { description: 'Akses terlarang untuk role/kepemilikan ini' },
          404: { description: 'Booking tidak ditemukan' },
        },
      },
    },
    '/api/bookings/{id}/detail': {
      patch: {
        tags: ['Bookings'],
        summary: 'Ubah detail pemesanan (terapis, layanan, catatan) — khusus Admin',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  therapist_id: { type: 'string', format: 'uuid' },
                  service_type: { type: 'string' },
                  notes: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Detail booking berhasil diperbarui' },
          400: { description: 'Validasi gagal' },
          403: { description: 'Hanya role admin' },
          404: { description: 'Booking tidak ditemukan' },
          409: { description: 'Bentrok jadwal' },
        },
      },
    },

    // ==================== ANALYTICS ====================
    '/api/analytics/overview': {
      get: {
        tags: ['Analytics'],
        summary: 'Ringkasan analitik booking, slot, terapis, dan ruangan (khusus Admin)',
        description:
          'Endpoint baca-saja untuk agregasi operasional dalam rentang tanggal maksimal 366 hari. Catatan: completed_bookings bukan bukti kehadiran siswa.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'start_date', in: 'query', required: true, schema: { type: 'string', format: 'date', example: '2026-12-01' } },
          { name: 'end_date', in: 'query', required: true, schema: { type: 'string', format: 'date', example: '2026-12-31' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['confirmed', 'completed', 'cancelled'] } },
          { name: 'service_type', in: 'query', schema: { type: 'string', maxLength: 100 } },
          { name: 'therapist_id', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'room', in: 'query', schema: { type: 'string', maxLength: 100 } },
        ],
        responses: {
          200: { description: 'Ringkasan analytics berhasil diambil' },
          400: { description: 'Validasi query gagal (tanggal tidak valid atau rentang > 366 hari)' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role admin yang diizinkan' },
        },
      },
    },

    // ==================== AI ====================
    '/api/ai/extract-registration': {
      post: {
        tags: ['AI'],
        summary: 'Ekstrak data pendaftaran dari teks bebas menggunakan AI Microservice',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['raw_text'],
                properties: {
                  raw_text: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 5000,
                    example:
                      'Halo admin LK Naira, saya ingin mendaftarkan anak saya Rizky, lahir 10 Maret 2019 di Bekasi, tinggal bersama kedua orang tua.',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Ekstraksi data pendaftaran berhasil diproses' },
          400: { description: 'Validasi gagal' },
          401: { description: 'Tidak terautentikasi' },
          403: { description: 'Hanya role parent atau admin yang diizinkan' },
          422: { description: 'Teks di luar konteks pendaftaran (OUT_OF_CONTEXT)' },
          503: { description: 'Layanan AI tidak tersedia (SERVICE_UNAVAILABLE)' },
          504: { description: 'Timeout menghubungi layanan AI (GATEWAY_TIMEOUT)' },
        },
      },
    },
  },
};

module.exports = swaggerSpec;
