# Langkah Naira — Backend API

Core REST API server (Node.js, Express.js, PostgreSQL Neon DB) untuk sistem pendaftaran siswa ABK & manajemen jadwal terapi anti double-booking.

---

## Quick Start

### Prerequisites
- Node.js ≥ 18
- PostgreSQL (Neon DB recommended) — `DATABASE_URL` ready
- npm

### Install & Run

```bash
cd backend
npm install
cp .env.example .env
# edit .env dengan kredensial Neon DB, JWT_SECRET, dll
npm run dev          # development dengan nodemon
npm start            # production
```

Server jalan di `http://localhost:5001` (default). Health check: `GET /api/health`. Swagger UI: `GET /api/docs`.

---

## Scripts

| Script | Deskripsi |
|--------|-----------|
| `npm run dev` | Dev server dengan auto-reload (nodemon) |
| `npm start` | Production server |
| `npm run db:reset` | Drop & recreate semua tabel via `scripts/reset_db.js` (hanya dev!) |
| `npm run db:import-ds-employees` | Dry-run import karyawan dari CSV Data Science |
| `npm run db:import-ds-employees -- --apply` | Apply import karyawan ke DB |
| `npm test` | Jalankan Jest test suite |

---

## Database & Migrations

### Neon DB Setup
1. Buat project di [Neon Console](https://console.neon.tech)
2. Copy `DATABASE_URL` (pooled) & `DATABASE_URL_UNPOOLED` ke `.env`
3. Jalankan migrasi:

```bash
# Opsi A: Via psql (manual)
psql "$DATABASE_URL" -f migrations/001_init.sql
psql "$DATABASE_URL" -f migrations/002_add_student_soft_delete.sql
# ... dst sampai 010

# Opsi B: Reset script (dev only — HAPUS SEMUA DATA)
npm run db:reset
```

### Migration Files (urutan wajib)

| File | Deskripsi |
|------|-----------|
| `001_init.sql` | `users`, `students` — tabel inti |
| `002_add_student_soft_delete.sql` | Kolom `deleted_at` + index |
| `003_therapists_and_slots.sql` | `therapists`, `therapist_slots` |
| `004_bookings.sql` | `bookings` + unique constraint anti double-booking |
| `005_therapist_additional_roles.sql` | `additional_roles` array |
| `006_therapist_service_schedules.sql` | `therapist_service_schedules` (jadwal layanan per hari) |
| `007_employee_role.sql` | Update `users.role` CHECK constraint → tambah `employee` |
| `008_slot_switch_policy_and_session_rules.sql` | Switch policy, `switched_from_student_id`, status `no_show`/`switched` |
| `009_performance_indexes.sql` | Composite indexes untuk query analytics & portal |
| `010_add_booking_code.sql` | Human-readable `booking_code` (LN-YYYYMMDD-XXXXXX) |

> **ERD lengkap**: [`docs/ERD.md`](../docs/ERD.md) (Mermaid)

---

## Autentikasi & RBAC

### JWT
- Header: `Authorization: Bearer <token>`
- Secret: `JWT_SECRET` di `.env`
- Expiry: `JWT_EXPIRES_IN` (default `7d`)
- Payload: `{ id, email, role }`

### Roles
| Role | Deskripsi |
|------|-----------|
| `admin` | Full access: verifikasi siswa, CRUD terapis/slot, analytics, reset password, create staff/parent |
| `parent` | Register anak sendiri, lihat/edit/hapus formulir sendiri (sebelum approved), booking untuk anak sendiri, lihat jadwal terapis |
| `therapist` | Lihat jadwal & booking sendiri, update status booking jadi `completed`/`no_show`, lihat daftar siswa |
| `employee` | (Baru, migration 007) Staf internal non-terapis — akses mirip therapist tapi tanpa jadwal terapi |

### Rate Limiting
- `/api/auth/register`: 10 req / 15 menit per IP
- `/api/auth/login`: 15 req / 15 menit per IP
- Dibuat dengan `express-rate-limit`, keyed by IP (trust proxy enabled untuk Vercel)

---

## API Modules

Base path: `/api`

| Module | Prefix | Endpoints Utama |
|--------|--------|-----------------|
| Auth | `/auth` | `POST /register`, `POST /login`, `GET /me`, `PUT /me`, `POST /users`, `PATCH /users/:id/password`, `POST /staff`, `POST /parents` |
| Students | `/students` | `POST /register`, `POST /:id/photo`, `GET /my-students`, `GET /`, `GET /unlinked`, `GET /:id`, `PUT /:id`, `PATCH /:id/verify`, `DELETE /:id` |
| Therapists | `/therapists` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id`, `POST /:id/ensure-week-slots`, `GET /slots`, `POST /slots`, `PATCH /slots/:slotId`, `DELETE /slots/:slotId` |
| Bookings | `/bookings` | `POST /`, `GET /`, `PATCH /:id/status`, `POST /:id/switch`, `PATCH /:id/detail` |
| AI | `/ai` | `POST /extract-registration`, `POST /suggest-followup` |
| Analytics | `/analytics` | `GET /overview` (admin only) |

> **Kontrak lengkap**: [`docs/api-contract.md`](../docs/api-contract.md)  
> **Swagger UI**: `/api/docs` (local) atau [production](https://langkah-naira-backend.vercel.app/api/docs)  
> **OpenAPI JSON**: `/api/docs.json`

---

## Testing

```bash
npm test
```

- Framework: Jest + Supertest
- Config: `package.json` → `jest` (testEnvironment: node, timeout 30s)
- Coverage: belum dikonfigurasi (tambah `--coverage` kalau perlu)

---

## Project Structure

```
backend/
├── src/
│   ├── app.js                 # Entry point, middleware, route mounting
│   ├── config/
│   │   ├── db.js              # Neon PG pool
│   │   ├── swagger.js         # OpenAPI 3.0 spec
│   │   └── swaggerHtml.js     # Swagger UI HTML render
│   ├── middleware/
│   │   ├── auth.js            # verifyToken, authorize(role...)
│   │   ├── validate.js        # Joi validation wrapper
│   │   ├── rateLimiter.js     # loginLimiter, registerLimiter
│   │   ├── upload.js          # Multer config (S3/Neon Object Storage)
│   │   └── errorHandler.js    # Global error handler
│   ├── modules/
│   │   ├── auth/              # routes, controller, schema
│   │   ├── students/          # routes, controller, schema
│   │   ├── therapists/        # routes, controller, schema
│   │   ├── bookings/          # routes, controller, schema
│   │   ├── ai/                # routes, controller, schema, service
│   │   └── analytics/         # routes, controller, schema
│   └── utils/
│       └── response.js        # successResponse, errorResponse helpers
├── migrations/                # 001–010 SQL files
├── scripts/
│   ├── reset_db.js            # Drop & recreate tables (dev only)
│   ├── import_ds_employees.js # Sync karyawan dari CSV Data Science
│   ├── reimport_ds_employee.js
│   └── clear_unbooked_slots.js
├── tests/                     # Jest test files
├── .env.example
├── package.json
└── vercel.json                # Vercel deployment config
```

---

## Environment Variables

| Var | Required | Default | Deskripsi |
|-----|----------|---------|-----------|
| `PORT` | No  | `5001` | Port server |
| `NODE_ENV` | No  | `development` | `development` \| `production` \| `test` |
| `CLIENT_ORIGIN` | No  | `http://localhost:5173` | CORS allowlist (comma-separated) |
| `JWT_SECRET` | Yes | — | Secret key JWT (min 32 char) |
| `JWT_EXPIRES_IN` | No  | `7d` | Token expiry (ms/string) |
| `DATABASE_URL` | Yes | — | Neon pooled connection string |
| `DATABASE_URL_UNPOOLED` | Yes | — | Neon unpooled (untuk migrasi DDL) |
| `NEON_BRANCH` | No  | `production` | Branch name Neon |
| `NEON_BRANCH_ID` | No  | — | Branch ID Neon |
| `S3_BUCKET_NAME` | Yes | — | Neon Object Storage bucket |
| `AWS_ACCESS_KEY_ID` | Yes | — | S3 access key |
| `AWS_SECRET_ACCESS_KEY` | Yes | — | S3 secret key |
| `AWS_ENDPOINT_URL_S3` | Yes | — | Neon S3 endpoint |
| `AWS_REGION` | No  | `us-east-2` | Region S3 |
| `AI_SERVICE_URL` | Yes | `http://localhost:8000` | AI Microservice base URL |
| `AI_SERVICE_TIMEOUT_MS` | No  | `8000` | Timeout panggil AI service |

> Copy `.env.example` → `.env` dan isi semua required.

---

## Deployment (Vercel)

### Otomatis via GitHub
1. Connect repo ke Vercel
2. Root Directory: `backend`
3. Environment Variables: isi dari `.env.example` di Vercel Dashboard
4. Deploy — Vercel detect `vercel.json` & `package.json` scripts

### `vercel.json` Highlights
```json
{
  "buildCommand": "npm install",
  "outputDirectory": ".",
  "devCommand": "npm run dev",
  "installCommand": "npm install",
  "framework": null,
  "rewrites": [{ "source": "/(.*)", "destination": "/src/app.js" }],
  "functions": { "src/app.js": { "maxDuration": 30 } }
}
```

### Health Check Production
```
GET https://langkah-naira-backend.vercel.app/api/health
```
Response: `{ "success": true, "data": { "database": "connected", "neon_db_time": "..." } }`

---

## Data Science Sync

Import roster karyawan dari CSV Data Science ke tabel `users` + `therapists`:

```bash
# Dry-run (lihat summary tanpa ubah DB)
npm run db:import-ds-employees

# Apply ke database
npm run db:import-ds-employees -- --apply
```

Source CSV: `../data-science/data/processed/CSV_Dataset_Karyawan_Update.csv`  
Logic: `scripts/import_ds_employees.js` (upsert by email/NIP, hash password default, link `users` ↔ `therapists` via `user_id`)

---

## Common Issues

| Masalah | Solusi |
|---------|--------|
| `ECONNREFUSED` database | Cek `DATABASE_URL`, pastikan Neon branch active, IP allowlist `0.0.0.0/0` |
| `JWT_SECRET` error | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| CORS blocked | Tambah origin ke `CLIENT_ORIGIN` (comma-separated, no trailing slash) |
| File upload gagal | Cek Neon Object Storage credentials, bucket exists, region match |
| AI service timeout | Tingkatkan `AI_SERVICE_TIMEOUT_MS`, cek `/health` AI service |
| Migration error | Jalankan pakai `DATABASE_URL_UNPOOLED`, cek urutan 001–010 |

---

## Referensi

- [`docs/api-contract.md`](../docs/api-contract.md) — Kontrak REST API resmi
- [`docs/ERD.md`](../docs/ERD.md) — Diagram ERD (Mermaid)
- [`docs/postman_collection.json`](../docs/postman_collection.json) — 100 request test suite
- `ai-service/README.md` — AI Microservice docs
- `data-science/README.md` — Data Science & ML pipeline docs