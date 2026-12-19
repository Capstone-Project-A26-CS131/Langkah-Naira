# Kontrak REST API — Langkah Naira

Dokumen ini merupakan acuan resmi integrasi antarmuka antara **Frontend (React)**, **Backend (Express.js)**, dan **AI Microservice (FastAPI)**.

---

## Ketentuan Umum & Format Respons

### Base URL
- Production: `https://langkah-naira-backend.vercel.app`
- Local: `http://localhost:5001`

### Headers Standar
- `Content-Type: application/json`
- `Authorization: Bearer <JWT_TOKEN>` *(untuk endpoint protected)*

> Nilai email, password, token, dan nomor telepon pada contoh adalah placeholder. Jangan masukkan kredensial atau data kontak produksi ke dokumentasi atau Git.

### CORS untuk Integrasi Frontend
- Backend mengizinkan origin `https://langkah-naira.vercel.app` dan `http://localhost:5173`.
- Origin tambahan dapat diatur melalui `CLIENT_ORIGIN`. Jika lebih dari satu, pisahkan dengan koma tanpa trailing slash.
- Request dengan credentials diizinkan. Origin harus cocok dengan allowlist; wildcard `*` tidak digunakan.

### Format Respons Sukses
```json
{
  "success": true,
  "message": "Pesan deskripsi keberhasilan operasi.",
  "data": { ... }
}
```

### Format Respons Error
```json
{
  "success": false,
  "error": "ERROR_CODE",
  "message": "Pesan penjelasan kesalahan yang ramah pengguna."
}
```

### Format Respons Validasi (400)
```json
{
  "success": false,
  "error": "VALIDATION_ERROR",
  "message": "Data yang dikirim tidak valid.",
  "details": [
    {
      "field": "full_name",
      "message": "Nama lengkap anak wajib diisi."
    }
  ]
}
```

### Error Code Standar Tambahan
- `400 FILE_TOO_LARGE` / `INVALID_FILE_TYPE` / `INVALID_FILE_FIELD` — Error validasi upload file Multer (maksimal 2 MB; JPG/JPEG/PNG/WEBP; field `photo`).
- `400 CHECK_CONSTRAINT_VIOLATION` / `INVALID_DATA_FORMAT` / `NULL_VALUE_VIOLATION` / `DATA_TOO_LONG` — Error batasan/format data database.
- `403 STUDENT_LOCKED` — Orang tua mencoba mengubah, mengunggah foto, atau menghapus formulir yang sudah `approved`/`active`.
- `429 TOO_MANY_REQUESTS` — Rate limiter pada endpoint autentikasi terlampaui.
- `422 OUT_OF_CONTEXT` — AI Service tidak mengenali data pendaftaran pada teks.
- `503 SERVICE_UNAVAILABLE` — AI Service atau model tidak tersedia.

---

## 1. Modul Autentikasi (`/api/auth`)

### `POST /api/auth/register`
Mendaftarkan akun orang tua (wali murid) baru secara publik.  
**Rate Limit:** Maksimal 10 request / 15 menit per IP.  
**Aturan Validasi:**
- `role`: hanya menerima `'parent'` (default `'parent'`). Pendaftaran `therapist`/`admin` melalui endpoint `POST /api/auth/users`.
- `password`: 6–50 karakter, wajib mengandung huruf besar, huruf kecil, dan angka.

**Request Body:**
```json
{
  "name": "Budi Santoso",
  "email": "parent@example.com",
  "password": "<PARENT_PASSWORD>",
  "phone": "08XXXXXXXXXX",
  "role": "parent"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Registrasi berhasil.",
  "data": {
    "user": {
      "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "name": "Budi Santoso",
      "email": "parent@example.com",
      "role": "parent",
      "phone": "08XXXXXXXXXX",
      "is_active": true,
      "created_at": "2026-11-16T08:00:00.000Z"
    },
    "token": "<JWT_TOKEN>"
  }
}
```

---

### `POST /api/auth/login`
Autentikasi untuk semua role (`admin`, `parent`, `therapist`).  
**Rate Limit:** Maksimal 15 request / 15 menit per IP.

**Request Body:**
```json
{
  "email": "admin@example.com",
  "password": "<ADMIN_PASSWORD>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Login berhasil.",
  "data": {
    "user": {
      "id": "7ccd382b-c844-49cb-83f9-b6ae37f3c68f",
      "name": "Admin LK Naira",
      "email": "admin@example.com",
      "role": "admin",
      "phone": "08XXXXXXXXXX",
      "is_active": true
    },
    "token": "<JWT_TOKEN>"
  }
}
```

---

### `POST /api/auth/users`
Membuat akun staf internal (`therapist` atau `admin`).  
**Otorisasi:** `admin`

**Headers:**
- `Authorization: Bearer <ADMIN_TOKEN>`

**Request Body:**
```json
{
  "name": "Terapis Contoh",
  "email": "therapist@example.com",
  "password": "<TEMPORARY_PASSWORD>",
  "phone": "08XXXXXXXXXX",
  "role": "therapist"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Akun therapist berhasil dibuat.",
  "data": {
    "user": {
      "id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      "name": "Terapis Contoh",
      "email": "therapist@example.com",
      "role": "therapist",
      "phone": "08XXXXXXXXXX",
      "is_active": true,
      "created_at": "2026-12-01T08:00:00.000Z"
    }
  }
}
```

---

### `GET /api/auth/me`
Mendapatkan profil pengguna yang sedang login berdasarkan token Bearer.

**Headers:**
- `Authorization: Bearer <TOKEN>`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Profil pengguna berhasil diambil.",
  "data": {
    "user": {
      "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "name": "Budi Santoso",
      "email": "parent@example.com",
      "role": "parent",
      "phone": "08XXXXXXXXXX",
      "is_active": true
    }
  }
}
```

---

### `PUT /api/auth/me`
Memperbarui profil akun pengguna yang sedang login (nama, nomor telepon, serta ganti password opsional). Perubahan `name` & `phone` pada akun orang tua otomatis tercermin di `parent_name` & `parent_phone` pada endpoint daftar siswa admin.

**Headers:**
- `Authorization: Bearer <TOKEN>`

**Request Body:**
```json
{
  "name": "Budi Santoso",
  "phone": "08XXXXXXXXXX",
  "current_password": "<CURRENT_PASSWORD>",
  "new_password": "<NEW_PASSWORD>"
}
```
*(Field `current_password` dan `new_password` bersifat opsional dan hanya wajib jika ingin mengganti password).*

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Profil pengguna berhasil diperbarui.",
  "data": {
    "user": {
      "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "name": "Budi Santoso",
      "email": "parent@example.com",
      "role": "parent",
      "phone": "08XXXXXXXXXX",
      "is_active": true
    }
  }
}
```

---

### `PATCH /api/auth/users/:id/password`
Mengatur ulang password pengguna oleh admin.
**Otorisasi:** `admin`

**Headers:**
- `Authorization: Bearer <ADMIN_TOKEN>`

**Request Body:**
```json
{
  "new_password": "<NEW_PASSWORD>",
  "confirm_password": "<NEW_PASSWORD>"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Password pengguna berhasil direset.",
  "data": {
    "user": {
      "id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      "name": "Terapis Contoh",
      "email": "therapist@example.com",
      "role": "therapist",
      "phone": "08XXXXXXXXXX",
      "is_active": true
    }
  }
}
```

**Error:**
- `400 VALIDATION_ERROR` — Password tidak cocok (`confirm_password` berbeda)
- `404 USER_NOT_FOUND` — User tidak ditemukan

---

### `POST /api/auth/staff`
Membuat akun staf (employee) beserta profil karyawan oleh admin.
**Otorisasi:** `admin`

**Headers:**
- `Authorization: Bearer <ADMIN_TOKEN>`

**Request Body:**
```json
{
  "name": "Staff Baru",
  "email": "staff@lknaira.id",
  "password": "<TEMPORARY_PASSWORD>",
  "phone": "08XXXXXXXXXX",
  "nip": "STF-2026-001",
  "role": "admin"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Akun staff berhasil dibuat.",
  "data": {
    "user": {
      "id": "c3d4e5f6-a7b8-9012-cdef-123456789012",
      "name": "Staff Baru",
      "email": "staff@lknaira.id",
      "role": "admin",
      "phone": "08XXXXXXXXXX",
      "is_active": true,
      "created_at": "2026-12-01T08:00:00.000Z"
    }
  }
}
```

---

### `POST /api/auth/parents`
Membuat akun orang tua (parent) oleh admin.
**Otorisasi:** `admin`

**Headers:**
- `Authorization: Bearer <ADMIN_TOKEN>`

**Request Body:**
```json
{
  "name": "Parent Admin Created",
  "email": "parent.admin@lknaira.id",
  "password": "<TEMPORARY_PASSWORD>",
  "phone": "08XXXXXXXXXX"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Akun parent berhasil dibuat.",
  "data": {
    "user": {
      "id": "d4e5f6a7-b8c9-0123-defg-234567890123",
      "name": "Parent Admin Created",
      "email": "parent.admin@lknaira.id",
      "role": "parent",
      "phone": "08XXXXXXXXXX",
      "is_active": true,
      "created_at": "2026-12-01T08:00:00.000Z"
    }
  }
}
```

---

## 2. Modul Formulir Pendaftaran Siswa (`/api/students`)

> **Catatan Umum:**
> - Parameter `:id` pada seluruh endpoint siswa harus sesuai pola `STU-YYYY-NNN` (contoh: `STU-2026-001`).
> - Seluruh endpoint hanya membaca/mengubah data yang belum di-soft delete (`deleted_at IS NULL`).

### `POST /api/students/register`
Mengisi formulir pendaftaran siswa baru secara online.  
**Otorisasi:** `parent`

**Headers:**
- `Authorization: Bearer <PARENT_TOKEN>`

**Aturan Validasi Tambahan:**
- `birth_date` berformat `YYYY-MM-DD` dan tidak boleh melebihi tanggal hari ini.
- `height_cm` (`30–250`), `weight_kg` (`2–200`), `sibling_older`/`sibling_younger` (`0–20`).
- Nomor telepon kontak darurat harus sesuai pola `/^[0-9+() -]{9,20}$/`.
- Validasi kondisional:
  - `is_allergic: true` → wajib mengisi `allergy_detail`
  - `ever_hospitalized: true` → wajib mengisi `hospitalized_detail`
  - `is_special_needs: true` → wajib mengisi `special_needs_diagnosis`
  - Opsi `'Lainnya'` pada `religion`, `living_with`, `birth_history`, `hobbies`, `health_aids`, `health_notes`, `personality_traits`, `emotional_expressions`, atau `family_activities` → wajib mengisi field `*_other` terkait.
- String kosong (`""`) pada field opsional/enum otomatis dikonversi menjadi `null`.

**Request Body (Format Formulir Fisik LK Naira Kencana):**
```json
{
  "full_name": "Naufal Rizky Ramadhan",
  "nickname": "Naufal",
  "gender": "L",
  "religion": "Islam",
  "religion_other": null,
  "birth_place": "Bekasi",
  "birth_date": "2019-05-12",
  "living_with": "Kedua orang tua",
  "living_with_other": null,
  "hobbies": ["Olahraga", "Menggambar"],
  "hobbies_other": null,
  "sibling_older": 1,
  "sibling_younger": 0,
  "blood_type": "A",
  "health_aids": ["Tidak ada"],
  "health_aids_other": null,
  "health_notes": ["ADD/ADHD"],
  "health_notes_other": null,
  "is_allergic": true,
  "allergy_detail": "Debu dan dingin",
  "ever_hospitalized": false,
  "hospitalized_detail": null,
  "is_special_needs": true,
  "special_needs_diagnosis": "Speech Delay / Terlambat Bicara",
  "birth_history": "Normal",
  "birth_history_other": null,
  "height_cm": 112.5,
  "weight_kg": 18.3,
  "emergency_contact_1_phone": "08XXXXXXXXXX",
  "emergency_contact_1_relation": "Bibi",
  "emergency_contact_2_phone": "08XXXXXXXXXX",
  "emergency_contact_2_relation": "Paman",
  "emergency_contact_3_phone": null,
  "emergency_contact_3_relation": null,
  "personality_traits": ["Aktif", "Pemalu", "Cepat akrab"],
  "personality_other": null,
  "emotional_expressions": ["Menangis", "Diam"],
  "emotional_other": null,
  "social_frequency": "Jarang",
  "tv_hours_per_day": "1-2 jam",
  "gadget_hours_per_day": "1-2 jam",
  "other_habits": "Suka mengulang kata-kata tertentu",
  "independence_eating": "B",
  "independence_toilet": "A",
  "independence_wakeup": "B",
  "independence_dressing": "A",
  "independence_school_prep": "A",
  "independence_belongings": "A",
  "family_activities": ["Makan bersama", "Bermain"],
  "family_activities_other": null,
  "preferred_schedule": "Pagi"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Pendaftaran formulir siswa baru berhasil disimpan.",
  "data": {
    "id": "STU-2026-001",
    "parent_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "full_name": "Naufal Rizky Ramadhan",
    "status": "pending_verification",
    "created_at": "2026-11-16T08:10:00.000Z"
  }
}
```

---

### `POST /api/students/:id/photo`
Mengunggah pas foto 3x4 siswa (format: JPG, JPEG, PNG, WEBP, maks 2MB).  
**Otorisasi:** `parent` (pemilik, selama status belum `approved`/`active`), `admin`

**Headers:**
- `Authorization: Bearer <TOKEN>`
- `Content-Type: multipart/form-data`

**Form-Data Body:**
- `photo`: [File gambar]

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Foto siswa berhasil diunggah ke Object Storage (S3).",
  "data": {
    "id": "STU-2026-001",
    "full_name": "Naufal Rizky Ramadhan",
    "photo_url": "https://..."
  }
}
```

---

### `GET /api/students/my-students`
Melihat daftar riwayat anak yang didaftarkan oleh akun orang tua yang sedang login.  
**Otorisasi:** `parent`

**Headers:**
- `Authorization: Bearer <PARENT_TOKEN>`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Daftar anak Anda berhasil diambil.",
  "data": [
    {
      "id": "STU-2026-001",
      "full_name": "Naufal Rizky Ramadhan",
      "nickname": "Naufal",
      "gender": "L",
      "birth_date": "2019-05-12T00:00:00.000Z",
      "status": "pending_verification",
      "preferred_schedule": "Pagi",
      "created_at": "2026-11-16T08:10:00.000Z"
    }
  ]
}
```

---

### `GET /api/students`
Melihat seluruh daftar pendaftar siswa dengan fitur filtering, pagination, dan pencarian nama.  
**Otorisasi:** `admin`, `therapist`

**Headers:**
- `Authorization: Bearer <ADMIN_OR_THERAPIST_TOKEN>`

**Query Parameters:**
- `status` *(optional)*: `pending_verification` | `approved` | `rejected` | `active`
- `search` *(optional, maks 150 karakter)*: Kata kunci nama siswa (e.g., `Naufal`)
- `page` *(optional, integer >= 1, default: 1)*: Halaman data
- `limit` *(optional, integer 1–100, default: 10)*: Jumlah data per halaman

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Data formulir siswa berhasil diambil.",
  "data": [
    {
      "id": "STU-2026-001",
      "full_name": "Naufal Rizky Ramadhan",
      "nickname": "Naufal",
      "gender": "L",
      "birth_date": "2019-05-12T00:00:00.000Z",
      "status": "pending_verification",
      "preferred_schedule": "Pagi",
      "created_at": "2026-11-16T08:10:00.000Z",
      "parent_name": "Budi Santoso",
      "parent_phone": "08XXXXXXXXXX",
      "parent_email": "budi.santoso@example.com"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

---

### `GET /api/students/:id`
Melihat detail lengkap satu formulir profil siswa.  
**Otorisasi:** `admin`, `therapist`, `parent` *(hanya data anaknya sendiri)*

**Headers:**
- `Authorization: Bearer <TOKEN>`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Detail formulir siswa berhasil diambil.",
  "data": {
    "id": "STU-2026-001",
    "full_name": "Naufal Rizky Ramadhan",
    "status": "pending_verification",
    "health_notes": ["ADD/ADHD"],
    "parent_name": "Budi Santoso",
    "parent_email": "budi.santoso@example.com",
    "parent_phone": "08XXXXXXXXXX",
    "verified_by_name": null
  }
}
```

---

### `PUT /api/students/:id`
Memperbarui data formulir siswa (partial update; minimal 1 field dikirim).  
**Otorisasi:** `admin`, `parent` *(hanya data anaknya sendiri)*  
**Aturan Status:**
- `parent` tidak dapat mengubah data jika status sudah `approved` atau `active` (`403 STUDENT_LOCKED`).
- Jika `parent` mengubah data saat status `rejected`, status otomatis kembali menjadi `pending_verification` dan `rejection_note`/`verified_by`/`verified_at` di-reset ke `null`.
- Validasi kondisional dievaluasi terhadap gabungan data lama di DB dan field baru yang dikirim.

**Headers:**
- `Authorization: Bearer <TOKEN>`

**Request Body (Partial update):**
```json
{
  "nickname": "Fal",
  "height_cm": 113.0,
  "weight_kg": 18.5,
  "preferred_schedule": "Siang"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Data formulir siswa berhasil diperbarui.",
  "data": {
    "id": "STU-2026-001",
    "nickname": "Fal",
    "height_cm": "113.0",
    "weight_kg": "18.5",
    "preferred_schedule": "Siang",
    "updated_at": "2026-11-16T08:25:00.000Z"
  }
}
```

---

### `PATCH /api/students/:id/verify`
Melakukan verifikasi persetujuan (Approve) atau penolakan (Reject) formulir pendaftaran siswa.  
**Otorisasi:** `admin`

**Headers:**
- `Authorization: Bearer <ADMIN_TOKEN>`

**Request Body (Contoh Approve):**
```json
{
  "status": "approved"
}
```

**Request Body (Contoh Reject):**
```json
{
  "status": "rejected",
  "rejection_note": "Data formulir pendaftaran belum lengkap, mohon lengkapi dokumen catatan riwayat alergi dan kontak darurat ananda."
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Formulir pendaftaran siswa berhasil diverifikasi dan disetujui (Approved).",
  "data": {
    "id": "STU-2026-001",
    "full_name": "Naufal Rizky Ramadhan",
    "status": "approved",
    "rejection_note": null,
    "verified_by": "7ccd382b-c844-49cb-83f9-b6ae37f3c68f",
    "verified_at": "2026-11-16T08:30:00.000Z"
  }
}
```

---

### `DELETE /api/students/:id`
Menghapus pengajuan formulir siswa secara soft delete (`deleted_at = NOW()`).  
**Otorisasi:** `admin`, `parent` *(hanya data anaknya sendiri selama status belum `approved`/`active`)*

**Headers:**
- `Authorization: Bearer <TOKEN>`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Pengajuan formulir siswa berhasil dihapus.",
  "data": {
    "id": "STU-2026-001",
    "full_name": "Naufal Rizky Ramadhan",
    "deleted_at": "2026-12-01T09:00:00.000Z"
  }
}
```

---

### `GET /api/students/unlinked`
Melihat daftar siswa yang belum memiliki akun orang tua (belum terhubung ke `users`).  
**Otorisasi:** `admin`

**Headers:**
- `Authorization: Bearer <ADMIN_TOKEN>`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Daftar siswa tanpa akun orang tua berhasil diambil.",
  "data": [
    {
      "id": "STU-2026-002",
      "full_name": "Aisyah Putri Permata",
      "gender": "P",
      "birth_date": "2020-03-15T00:00:00.000Z",
      "status": "approved",
      "created_at": "2026-11-16T08:15:00.000Z"
    }
  ]
}
```

---

## 3. Modul Manajemen Terapis & Slot Kuota (`/api/therapists`)

Seluruh endpoint pada modul ini membutuhkan JWT Token (`Authorization: Bearer <TOKEN>`).

### `GET /api/therapists`
Mengambil daftar terapis/praktisi aktif beserta ringkasan kuota dan jadwal layanan terstruktur (`therapist_service_schedules`).
**Otorisasi:** `admin`, `therapist`, `parent`

**Query Parameters:**
- `search` *(optional)*: Pencarian berdasarkan `name`, `specialty`, `room`, `nip`, `jabatan`, atau `service_type` pada jadwal layanan.

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Data terapis dan kuota berhasil diambil.",
  "data": [
    {
      "id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
      "user_id": null,
      "nip": "2024.0400.4007",
      "name": "Pepen Ependi",
      "jabatan": "Guru",
      "additional_roles": [],
      "service_schedules": [
        {
          "service_type": "Terapi ABA",
          "day_of_week": 1,
          "start_time": "08:00",
          "end_time": "11:30",
          "room": "Ruang Terapi ABA",
          "session_duration_minutes": 45
        }
      ],
      "education": "SMA",
      "specialty": "Terapi ABA",
      "phone": "08XXXXXXXXXX",
      "email": "pepen@example.com",
      "room": "Ruang Terapi ABA",
      "scheduleDays": "Senin 08:00-11:30 (Terapi ABA); Selasa 08:00-11:30 (Terapi ABA)",
      "is_active": true,
      "usedSlots": 1,
      "maxSlots": 5,
      "created_at": "2026-12-03T05:00:00.000Z"
    }
  ]
}
```

---

### `POST /api/therapists`
Menambahkan data terapis baru beserta informasi kepegawaian dan kontak.
**Otorisasi:** `admin`

**Request Body:**
```json
{
  "user_id": null,
  "nip": "TRP-2026-001",
  "name": "Terapis Contoh",
  "jabatan": "Koordinator Terapi Wicara",
  "education": "S1 Terapi Wicara",
  "specialty": "Terapi Wicara",
  "phone": "08XXXXXXXXXX",
  "email": "therapist@example.com",
  "room": "Ruang Melati 01",
  "schedule_days": "Senin - Jumat (08:00 - 16:00)",
  "default_max_slots": 5
}
```
> Field wajib: `name`, `specialty`, `room`, `schedule_days`. `nip` bersifat unik (`409 DUPLICATE_NIP` jika duplikat).

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Data terapis baru berhasil ditambahkan.",
  "data": {
    "id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "user_id": null,
    "nip": "TRP-2026-001",
    "name": "Terapis Contoh",
    "jabatan": "Koordinator Terapi Wicara",
    "education": "S1 Terapi Wicara",
    "specialty": "Terapi Wicara",
    "phone": "08XXXXXXXXXX",
    "email": "therapist@example.com",
    "room": "Ruang Melati 01",
    "scheduleDays": "Senin - Jumat (08:00 - 16:00)",
    "maxSlots": 5,
    "is_active": true,
    "created_at": "2026-12-03T05:00:00.000Z"
  }
}
```

---

### `PUT /api/therapists/:id`
Memperbarui profil, data kepegawaian, status aktif, atau jadwal umum terapis.
**Otorisasi:** `admin`

**Request Body (Partial update):**
```json
{
  "jabatan": "Kepala Unit Terapi Wicara",
  "education": "S2 Terapi Wicara",
  "phone": "08XXXXXXXXXX",
  "room": "Ruang Melati 02",
  "default_max_slots": 5,
  "is_active": true
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Data terapis berhasil diperbarui.",
  "data": {
    "id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "user_id": null,
    "nip": "TRP-2026-001",
    "name": "Terapis Contoh",
    "jabatan": "Kepala Unit Terapi Wicara",
    "education": "S2 Terapi Wicara",
    "specialty": "Terapi Wicara",
    "phone": "08XXXXXXXXXX",
    "email": "therapist@example.com",
    "room": "Ruang Melati 02",
    "scheduleDays": "Senin - Jumat (08:00 - 16:00)",
    "maxSlots": 5,
    "is_active": true,
    "updated_at": "2026-12-03T05:10:00.000Z"
  }
}
```

**Error yang Mungkin Terjadi:**
- `404 THERAPIST_NOT_FOUND` — Terapis tidak ditemukan.
- `400 NO_DATA_TO_UPDATE` — Tidak ada field yang dikirim.
- `409 DUPLICATE_NIP` — NIP sudah terdaftar pada terapis lain.

---

### `DELETE /api/therapists/:id`
Menghapus atau menonaktifkan data terapis dengan proteksi terhadap booking aktif.
**Otorisasi:** `admin`

**Aturan Bisnis:**
- Jika terapis masih memiliki booking aktif (`status = 'confirmed'`), penghapusan ditolak (`400 THERAPIST_HAS_ACTIVE_BOOKINGS`).
- Jika terapis hanya memiliki riwayat booking terdahulu (`completed` / `cancelled` / `no_show` / `switched`), terapis akan dinonaktifkan (`is_active = false`) dan slot kosong (`booked_count = 0`) ditutup (`closed`).
- Jika belum memiliki riwayat booking, record terapis dihapus permanen.

**Response (200 OK — Hard Delete):**
```json
{
  "success": true,
  "message": "Data terapis berhasil dihapus.",
  "data": {
    "id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "deleted": true
  }
}
```

**Response (200 OK — Soft Deactivate karena Riwayat Booking):**
```json
{
  "success": true,
  "message": "Data terapis dinonaktifkan karena masih memiliki riwayat pemesanan terdahulu.",
  "data": {
    "id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "is_active": false,
    "deactivated": true
  }
}
```

**Error (400 Bad Request):**
- `THERAPIST_HAS_ACTIVE_BOOKINGS` — Terapis masih memiliki jadwal booking aktif (`confirmed`).

---

### `POST /api/therapists/:id/ensure-week-slots`
Menyiapkan slot booking secara idempoten berdasarkan `therapist_service_schedules` pada rentang tanggal mingguan (maksimal 7 hari). Frontend memanggil endpoint ini otomatis sebelum menampilkan jadwal mingguan.
**Otorisasi:** `admin`, `parent`

**Aturan Durasi Sesi Riil:**
- **Terapi ABA** & **Sensory Integration (SI)** & **Pendamping / Prompter Terapi**: Sesi 1–3 berdurasi **45 menit** (`08:00–08:45`, `08:45–09:30`, `09:30–10:15`) dan Sesi 4 berdurasi **75 menit** (`10:15–11:30`).
- **Terapi Wicara**: Sesi 1–4 berdurasi **40 menit** (`08:00–08:40`, `08:40–09:20`, `09:20–10:00`, `10:00–10:40`) dan Sesi 5 berdurasi **60 menit** (`10:40–11:40`).
- **Layanan Lain (mis. Konsultan Psikologi & Asesmen)**: Menggunakan nilai `session_duration_minutes` pada jadwal layanan (default `60` menit).
- Setiap slot otomatis memiliki `max_quota = 1`, `is_switchable = true`, dan `switch_policy` standar. Slot yang sudah ada maupun slot waktu lampau (WIB) dilewati secara aman (`ON CONFLICT DO NOTHING`).

**Request Body:**
```json
{
  "start_date": "2026-12-14",
  "end_date": "2026-12-18"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Slot berdasarkan jadwal layanan berhasil disiapkan.",
  "data": {
    "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "generated_slots": 20
  }
}
```

**Error yang Mungkin Terjadi:**
- `400 INVALID_DATE_RANGE` — Rentang tanggal tidak valid atau lebih dari 7 hari.
- `404 THERAPIST_NOT_FOUND` — Terapis tidak ditemukan atau tidak aktif.

---

### `GET /api/therapists/slots`
Mengambil daftar slot jam praktik terapis beserta sisa kuota, durasi sesi, kebijakan *switch*, dan informasi siswa yang sedang terdaftar pada slot tersebut.
**Otorisasi:** `admin`, `therapist`, `parent`

**Query Parameters:**
- `therapist_id` *(optional)*: UUID terapis
- `date` *(optional)*: Tanggal slot (`YYYY-MM-DD`)
- `status` *(optional)*: `available` | `full` | `closed`
- `service_type` *(optional)*: Filter nama jenis layanan terapi

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Daftar slot jadwal terapis berhasil diambil.",
  "data": [
    {
      "id": "44b8f19c-2111-45a2-8e1a-abcdef123456",
      "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
      "therapist_nip": "2024.0400.4007",
      "therapist_name": "Pepen Ependi",
      "specialty": "Terapi ABA",
      "room": "Ruang Terapi ABA",
      "service_type": "Terapi ABA",
      "slot_date": "2026-12-20T00:00:00.000Z",
      "start_time": "08:00:00",
      "end_time": "08:45:00",
      "duration_minutes": 45,
      "max_quota": 1,
      "booked_count": 1,
      "remaining_quota": 0,
      "status": "full",
      "is_switchable": true,
      "switch_policy": "Apabila siswa di jam tersebut tidak hadir maka langsung di-switch dengan siswa lain.",
      "active_booking_id": "8e44b190-51d2-4d32-991a-9876543210ff",
      "active_student_id": "STU-2026-001",
      "active_student_name": "Naufal Rizky Ramadhan"
    }
  ]
}
```

---

### `POST /api/therapists/slots`
Membuat slot jadwal dan kuota harian terapis secara manual.
**Otorisasi:** `admin`

**Request Body:**
```json
{
  "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
  "slot_date": "2026-12-20",
  "start_time": "09:00",
  "end_time": "10:00",
  "max_quota": 1,
  "is_switchable": true,
  "switch_policy": "Apabila siswa di jam tersebut tidak hadir maka langsung di-switch dengan siswa lain."
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Slot jadwal dan kuota terapis berhasil dibuat.",
  "data": {
    "id": "44b8f19c-2111-45a2-8e1a-abcdef123456",
    "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "slot_date": "2026-12-20T00:00:00.000Z",
    "start_time": "09:00:00",
    "end_time": "10:00:00",
    "max_quota": 1,
    "booked_count": 0,
    "status": "available",
    "is_switchable": true,
    "switch_policy": "Apabila siswa di jam tersebut tidak hadir maka langsung di-switch dengan siswa lain.",
    "created_at": "2026-12-03T05:15:00.000Z"
  }
}
```

**Error yang Mungkin Terjadi:**
- `400 INVALID_TIME_RANGE` — Jam selesai tidak lebih akhir dari jam mulai.
- `400 PAST_SLOT_NOT_ALLOWED` — Tanggal atau jam mulai slot berada di waktu lampau (WIB).
- `400 THERAPIST_SLOT_OUTSIDE_SCHEDULE` — Jam slot berada di luar rentang `therapist_service_schedules` terapis.
- `404 THERAPIST_NOT_FOUND` — Terapis tidak ditemukan atau tidak aktif.
- `409 OVERLAPPING_SLOT` / `DUPLICATE_SLOT` — Jam slot beririsan atau duplikat dengan slot lain milik terapis pada tanggal yang sama.

---

### `PATCH /api/therapists/slots/:slotId`
Memperbarui kuota maksimal, status buka/tutup slot, atau pengaturan kebijakan *switch* jadwal.
**Otorisasi:** `admin`

**Request Body (minimal 1 field):**
```json
{
  "max_quota": 2,
  "status": "available",
  "is_switchable": true,
  "switch_policy": "Apabila siswa di jam tersebut tidak hadir maka langsung di-switch dengan siswa lain."
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Pengaturan slot jadwal berhasil diperbarui.",
  "data": {
    "id": "44b8f19c-2111-45a2-8e1a-abcdef123456",
    "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "max_quota": 2,
    "booked_count": 1,
    "remaining_quota": 1,
    "status": "available",
    "is_switchable": true,
    "switch_policy": "Apabila siswa di jam tersebut tidak hadir maka langsung di-switch dengan siswa lain.",
    "updated_at": "2026-12-03T05:20:00.000Z"
  }
}
```

**Error yang Mungkin Terjadi:**
- `400 QUOTA_BELOW_BOOKED` — `max_quota` lebih kecil dari jumlah sesi yang sudah terisi (`booked_count`).
- `404 SLOT_NOT_FOUND` — Slot tidak ditemukan.

---

### `DELETE /api/therapists/slots/:slotId`
Menghapus slot jadwal yang belum dipesan (`booked_count = 0`).
**Otorisasi:** `admin`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Slot jadwal berhasil dihapus.",
  "data": {
    "id": "44b8f19c-2111-45a2-8e1a-abcdef123456"
  }
}
```

**Error yang Mungkin Terjadi:**
- `400 SLOT_HAS_BOOKINGS` — Slot sudah memiliki pemesanan (`booked_count > 0`).
- `404 SLOT_NOT_FOUND` — Slot tidak ditemukan.

---

## 4. Modul Pemesanan Jadwal Terapi (`/api/bookings`)

Seluruh endpoint pada modul ini membutuhkan JWT Token (`Authorization: Bearer <TOKEN>`).

### `POST /api/bookings`
Membuat pemesanan jadwal terapi dengan penguncian transaksi (`FOR UPDATE`) untuk mencegah *double booking* dan *race condition*.
**Otorisasi:** `admin`, `parent` *(parent hanya dapat memesan untuk siswa miliknya sendiri)*

**Request Body:**
```json
{
  "student_id": "STU-2026-001",
  "slot_id": "44b8f19c-2111-45a2-8e1a-abcdef123456",
  "service_type": "Terapi Wicara",
  "notes": "Fokus artikulasi kata sederhana"
}
```

**Validasi & Aturan Bisnis:**
- Siswa harus ditemukan (`deleted_at IS NULL`) dan berstatus `approved` atau `active`.
- Untuk role `parent`, `student.parent_id` harus sama dengan user yang login (`403 FORBIDDEN` jika bukan).
- Terapis harus aktif (`is_active = TRUE`), slot belum melewati waktu pelaksanaan (WIB), tidak berstatus `closed`, dan kuota belum penuh.
- Jika terapis memiliki `therapist_service_schedules`, jenis layanan dan jam slot harus cocok dengan jadwal layanan terapis serta tidak melampaui kuota mingguan (`default_max_slots`).
- Siswa tidak boleh memiliki booking aktif lain pada jam yang beririsan (`STUDENT_SCHEDULE_CONFLICT`) maupun di slot yang sama (`DUPLICATE_BOOKING`).

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Jadwal terapi berhasil dikunci (Zero Double-Booking).",
  "data": {
    "id": "8e44b190-51d2-4d32-991a-9876543210ff",
    "student_id": "STU-2026-001",
    "slot_id": "44b8f19c-2111-45a2-8e1a-abcdef123456",
    "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "service_type": "Terapi Wicara",
    "notes": "Fokus artikulasi kata sederhana",
    "status": "confirmed",
    "booked_by": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "student_name": "Naufal Rizky Ramadhan",
    "therapist_name": "Rani Sanganram, A.Md",
    "room": "Ruang Terapi Wicara",
    "slot_date": "2026-12-20T00:00:00.000Z",
    "start_time": "08:00:00",
    "end_time": "08:40:00",
    "remaining_quota": 0,
    "created_at": "2026-12-03T05:30:00.000Z"
  }
}
```

**Error yang Mungkin Terjadi:**
- `403 FORBIDDEN` — Parent mencoba memesan untuk siswa milik parent lain, atau role `therapist` mencoba membuat booking.
- `404 STUDENT_NOT_FOUND` / `SLOT_NOT_FOUND`
- `400 STUDENT_NOT_APPROVED` / `THERAPIST_INACTIVE` / `PAST_SLOT_BOOKING_NOT_ALLOWED` / `SLOT_CLOSED` / `THERAPIST_SERVICE_SCHEDULE_MISMATCH`
- `409 SLOT_FULL` / `THERAPIST_WEEKLY_LIMIT_REACHED` / `STUDENT_SCHEDULE_CONFLICT` / `DUPLICATE_BOOKING`

---

### `GET /api/bookings`
Mengambil daftar pemesanan jadwal terapi beserta riwayat pengalihan (*switch*) jika ada.
**Otorisasi:** `admin`, `therapist`, `parent` *(parent hanya melihat daftar booking milik anaknya sendiri)*

**Query Parameters:**
- `date` *(optional)*: Tanggal slot (`YYYY-MM-DD`)
- `therapist_id` *(optional)*: UUID terapis
- `student_id` *(optional)*: ID siswa
- `status` *(optional)*: `confirmed` | `completed` | `cancelled` | `no_show` | `switched`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Daftar pemesanan jadwal terapi berhasil diambil.",
  "data": [
    {
      "id": "8e44b190-51d2-4d32-991a-9876543210ff",
      "student_id": "STU-2026-001",
      "student_name": "Naufal Rizky Ramadhan",
      "switched_from_student_id": null,
      "switch_reason": null,
      "switched_at": null,
      "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
      "therapist_name": "Rani Sanganram, A.Md",
      "specialty": "Terapi Wicara",
      "room": "Ruang Terapi Wicara",
      "slot_id": "44b8f19c-2111-45a2-8e1a-abcdef123456",
      "slot_date": "2026-12-20T00:00:00.000Z",
      "start_time": "08:00:00",
      "end_time": "08:40:00",
      "is_switchable": true,
      "switch_policy": "Apabila siswa di jam tersebut tidak hadir maka langsung di-switch dengan siswa lain.",
      "service_type": "Terapi Wicara",
      "notes": "Fokus artikulasi kata sederhana",
      "status": "confirmed",
      "created_at": "2026-12-03T05:30:00.000Z"
    }
  ]
}
```

---

### `PATCH /api/bookings/:id/status`
Mengubah status pemesanan jadwal (`confirmed -> completed`, `confirmed -> cancelled`, atau `confirmed -> no_show`).
**Otorisasi:**
- `admin`: dapat mengubah ke `completed`, `cancelled`, atau `no_show`.
- `therapist`: dapat mengubah booking miliknya sendiri (jika `therapist.user_id` terhubung).
- `parent`: hanya boleh mengubah booking untuk siswa miliknya sendiri dan **hanya** ke status `cancelled`.

**Aturan State Machine & Kuota:**
- Transisi yang diizinkan dari `confirmed`: `completed`, `cancelled`, atau `no_show`.
- Status `cancelled`, `completed`, `no_show`, dan `switched` bersifat final (tidak dapat diubah ulang).
- Kuota slot (`booked_count - 1`) dipulihkan secara atomik pada transisi valid `confirmed -> cancelled` dan `confirmed -> no_show` sehingga slot terbuka kembali (`available`) untuk diisi siswa lain.

**Request Body:**
```json
{
  "status": "no_show",
  "notes": "Siswa tidak hadir tanpa konfirmasi pada jam sesi"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Status pemesanan jadwal berhasil diubah menjadi no_show.",
  "data": {
    "id": "8e44b190-51d2-4d32-991a-9876543210ff",
    "student_id": "STU-2026-001",
    "slot_id": "44b8f19c-2111-45a2-8e1a-abcdef123456",
    "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
    "status": "no_show",
    "notes": "Siswa tidak hadir tanpa konfirmasi pada jam sesi",
    "updated_at": "2026-12-03T05:40:00.000Z"
  }
}
```

**Error yang Mungkin Terjadi:**
- `403 FORBIDDEN` — Parent mengubah booking parent lain, parent mencoba set status selain `cancelled`, atau therapist mengubah booking terapis lain.
- `404 BOOKING_NOT_FOUND` — Booking tidak ditemukan.
- `400 BOOKING_ALREADY_CANCELLED` — Booking sudah berstatus `cancelled`.
- `400 INVALID_STATUS_TRANSITION` — Transisi status tidak valid (misalnya `completed -> cancelled` atau `confirmed -> confirmed`).
- `409 INVALID_STATUS_TRANSITION` — Perubahan status bersamaan terdeteksi (*optimistic/atomic status guard*).

---

### `POST /api/bookings/:id/switch`
Mengalihkan (*switch*) slot pemesanan berstatus `confirmed` secara langsung kepada siswa pengganti dalam satu transaksi atomik apabila siswa terjadwal tidak hadir.
**Otorisasi:** `admin`, `therapist` *(terapis pemilik jadwal tersebut)*

**Aturan Bisnis:**
- Booking awal harus berstatus `confirmed` dan slot memiliki `is_switchable = TRUE` serta tidak berstatus `closed`.
- Siswa pengganti (`replacement_student_id`) harus berbeda dari siswa sebelumnya, berstatus `approved` atau `active`, dan tidak memiliki bentrok jadwal pada hari dan jam yang sama.
- Booking awal otomatis diubah menjadi `switched` (riwayat tercatat), dan booking baru berstatus `confirmed` langsung dibuat pada `slot_id` yang sama dengan `switched_from_student_id` terisi ID siswa sebelumnya.

**Request Body:**
```json
{
  "replacement_student_id": "STU-2026-002",
  "reason": "Siswa terjadwal tidak hadir sehingga slot langsung di-switch ke siswa pengganti.",
  "notes": "Pengalihan sesi pagi"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Jadwal berhasil di-switch kepada siswa pengganti.",
  "data": {
    "previous_booking_id": "8e44b190-51d2-4d32-991a-9876543210ff",
    "previous_student_id": "STU-2026-001",
    "booking": {
      "id": "9f55c201-62e3-5e43-aa2b-112233445566",
      "student_id": "STU-2026-002",
      "slot_id": "44b8f19c-2111-45a2-8e1a-abcdef123456",
      "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
      "service_type": "Terapi Wicara",
      "notes": "Pengalihan sesi pagi",
      "status": "confirmed",
      "switched_from_student_id": "STU-2026-001",
      "switch_reason": "Siswa terjadwal tidak hadir sehingga slot langsung di-switch ke siswa pengganti.",
      "switched_at": "2026-12-20T01:05:00.000Z",
      "student_name": "Muhammad Azzam Azharie",
      "therapist_name": "Rani Sanganram, A.Md",
      "room": "Ruang Terapi Wicara",
      "slot_date": "2026-12-20T00:00:00.000Z",
      "start_time": "08:00:00",
      "end_time": "08:40:00",
      "remaining_quota": 0
    }
  }
}
```

**Error yang Mungkin Terjadi:**
- `403 FORBIDDEN` — Therapist mencoba melakukan switch pada jadwal terapis lain.
- `404 BOOKING_NOT_FOUND` / `STUDENT_NOT_FOUND` — Booking awal atau siswa pengganti tidak ditemukan.
- `400 BOOKING_NOT_SWITCHABLE` — Booking awal tidak berstatus `confirmed`.
- `400 SAME_STUDENT_SWITCH` — Siswa pengganti sama dengan siswa awal.
- `400 SLOT_NOT_SWITCHABLE` / `SLOT_CLOSED` — Slot tidak mengizinkan switch atau sudah ditutup.
- `400 STUDENT_NOT_APPROVED` — Siswa pengganti belum disetujui/aktif.
- `409 STUDENT_SCHEDULE_CONFLICT` / `DUPLICATE_BOOKING` — Siswa pengganti sudah memiliki jadwal bentrok pada slot/jam tersebut.

---

### `PATCH /api/bookings/:id/detail`
Memperbarui detail booking (service_type, notes) oleh admin.  
**Otorisasi:** `admin`

**Headers:**
- `Authorization: Bearer <ADMIN_TOKEN>`

**Request Body:**
```json
{
  "service_type": "Terapi Wicara Individual (Updated)",
  "notes": "Catatan diperbarui oleh admin"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Detail booking berhasil diperbarui.",
  "data": {
    "id": "8e44b190-51d2-4d32-991a-9876543210ff",
    "service_type": "Terapi Wicara Individual (Updated)",
    "notes": "Catatan diperbarui oleh admin",
    "updated_at": "2026-12-03T05:45:00.000Z"
  }
}
```

**Error:**
- `403 FORBIDDEN` — Parent/therapist mencoba mengubah detail booking
- `404 BOOKING_NOT_FOUND` — Booking tidak ditemukan
- `400 NO_DATA_TO_UPDATE` — Tidak ada field yang dikirim

---

## 5. Analytics (`/api/analytics`)

### `GET /api/analytics/overview`
Mengambil ringkasan booking dan slot pada periode tertentu.
**Otorisasi:** hanya `admin` dengan JWT Token (`Authorization: Bearer <TOKEN>`).

**Query Parameters:**
- `start_date` *(wajib)*: tanggal awal, format `YYYY-MM-DD`.
- `end_date` *(wajib)*: tanggal akhir, format `YYYY-MM-DD`; tidak boleh sebelum `start_date`.
- `status` *(opsional)*: `confirmed` | `completed` | `cancelled`.
- `service_type` *(opsional)*: jenis layanan, maksimal 100 karakter.
- `therapist_id` *(opsional)*: UUID terapis.
- `room` *(opsional)*: nama ruangan, maksimal 100 karakter.

Periode maksimal 366 hari kalender (inklusif). Filter `status` dan `service_type` membatasi data booking. Filter `therapist_id` dan `room` membatasi data booking serta slot. Jika data kosong, KPI bernilai `0`; seri kategori dapat berupa array kosong dan seri harian tetap berisi hitungan `0` untuk tanggal dalam periode.

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Ringkasan analytics berhasil diambil.",
  "data": {
    "period": {
      "start_date": "2026-12-01",
      "end_date": "2026-12-02"
    },
    "calculated_at": "2026-12-06T09:00:00.000Z",
    "filters": {
      "status": null,
      "service_type": null,
      "therapist_id": null,
      "room": null
    },
    "summary": {
      "total_bookings": 2,
      "confirmed_bookings": 1,
      "completed_bookings": 1,
      "cancelled_bookings": 0,
      "therapists_with_bookings": 1,
      "rooms_with_bookings": 1,
      "total_slots": 3,
      "available_slots": 1,
      "full_slots": 1,
      "closed_slots": 1
    },
    "series": {
      "bookings_by_date": [
        { "date": "2026-12-01", "count": 1 },
        { "date": "2026-12-02", "count": 1 }
      ],
      "bookings_by_status": [
        { "status": "confirmed", "count": 1 },
        { "status": "completed", "count": 1 },
        { "status": "cancelled", "count": 0 }
      ],
      "bookings_by_service": [
        { "service_type": "Terapi Wicara Individual", "count": 2 }
      ],
      "bookings_by_therapist": [
        {
          "therapist_id": "9a1c3f21-8b4d-4d6f-9c11-1234567890ab",
          "therapist_name": "dr. Rania Kusuma",
          "count": 2
        }
      ],
      "bookings_by_room": [
        { "room": "Ruang Melati 01", "count": 2 }
      ],
      "bookings_by_start_time": [
        { "start_time": "09:00", "count": 2 }
      ],
      "slots_by_date": [
        { "date": "2026-12-01", "count": 2 },
        { "date": "2026-12-02", "count": 1 }
      ],
      "slots_by_status": [
        { "status": "available", "count": 1 },
        { "status": "full", "count": 1 },
        { "status": "closed", "count": 1 }
      ]
    }
  }
}
```

`completed_bookings` menghitung booking dengan status `completed`; status tersebut **bukan bukti kehadiran siswa**. Endpoint ini tidak menghitung kehadiran, switch jadwal, atau durasi pengisian karena data tersebut belum tersedia pada skema saat ini.

**Error yang Mungkin Terjadi:**
- `401 UNAUTHORIZED` — Token tidak ada atau tidak valid.
- `403 FORBIDDEN` — Pengguna bukan admin.
- `400 VALIDATION_ERROR` — Parameter wajib hilang, format/tanggal tidak valid, filter tidak valid, atau periode melebihi batas.

---

## 6. Modul Ekstraksi Otomatis AI (`/api/ai`)

Endpoint wrapper ini meneruskan teks pendaftaran dari Backend Express ke AI Microservice. Akses membutuhkan JWT Token (`Authorization: Bearer <TOKEN>`) dengan role `parent` atau `admin`.

### `POST /api/ai/extract-registration`

**Request Body:**
```json
{
  "raw_text": "Halo admin LK Naira, saya ingin mendaftarkan anak saya Rizky, lahir 10 Maret 2019 di Bekasi."
}
```

`raw_text` wajib berupa string yang tidak kosong setelah di-trim dan maksimal 5.000 karakter.

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Ekstraksi data pendaftaran berhasil diproses.",
  "data": {
    "parsed": {
      "child_name": "Rizky",
      "birth_place": "Bekasi",
      "birth_date": "2019-03-10",
      "special_needs_diagnosis": null,
      "living_with": null,
      "parent_phone": null
    }
  }
}
```

**Error yang Mungkin Terjadi:**
- `400 VALIDATION_ERROR` — `raw_text` kosong, bukan string, melebihi 5.000 karakter, atau terdapat field yang tidak dikenal.
- `401 UNAUTHORIZED` / `403 FORBIDDEN` — Token tidak valid atau role bukan `parent`/`admin`.
- `422 OUT_OF_CONTEXT` — Teks tidak mengandung data pendaftaran yang dapat dikenali.
- `503 SERVICE_UNAVAILABLE` — Layanan AI tidak tersedia atau tidak dapat dihubungi.
- `504 GATEWAY_TIMEOUT` — Layanan AI melebihi batas waktu tunggu.

**Panduan Pemetaan Field untuk Autofill Frontend (`data.parsed` → `POST /api/students/register`):**

| Field Output AI (`data.parsed`) | Target Field Form Siswa | Keterangan |
| :--- | :--- | :--- |
| `child_name` | `full_name` | Nama lengkap calon siswa |
| `birth_place` | `birth_place` | Tempat lahir siswa |
| `birth_date` | `birth_date` | Format tanggal `YYYY-MM-DD` |
| `living_with` | `living_with` | Status tempat tinggal anak |
| `special_needs_diagnosis` | `special_needs_diagnosis` | Jika terisi, set `is_special_needs: true` |
| `parent_phone` | *(Profil Akun / Kontak)* | Cocokkan dengan `users.phone` atau kontak darurat |

---

### `POST /api/ai/suggest-followup`

Membuat pesan WhatsApp sopan untuk meminta orang tua melengkapi data pendaftaran yang masih kosong.  
**Otorisasi:** `admin`  
**Catatan:** Fitur tambahan, tidak mengubah kontrak `extract-registration`. Admin menyalin dan mengirim pesan manual.

**Headers:**
- `Authorization: Bearer <ADMIN_TOKEN>`

**Request Body:**
```json
{
  "missing_fields": ["birth_date", "living_with"]
}
```

- `missing_fields`: Array nama field yang kosong (1–6 item), harus salah satu dari enam nama field kontrak ekstraksi:
  `child_name`, `birth_place`, `birth_date`, `special_needs_diagnosis`, `living_with`, `parent_phone`.

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Pesan pelengkap berhasil dibuat.",
  "data": {
    "status": "success",
    "message": "Halo Bapak/Ibu, boleh dibantu informasi tanggal lahir anak dan dengan siapa anak tinggal untuk melengkapi pendaftaran di LK Naira Kencana? Terima kasih.",
    "source": "template"
  }
}
```

- `data.status`: Selalu `"success"` (endpoint tidak gagal karena AI).
- `data.message`: Pesan WhatsApp siap kirim (maks 2 kalimat, 300 karakter).
- `data.source`: `"ai"` (dibuat Gemini) atau `"template"` (kalimat tetap cadangan). Frontend menampilkannya sama saja.

**Error yang Mungkin Terjadi:**
- `400 VALIDATION_ERROR` — `missing_fields` kosong, lebih dari 6 item, atau berisi nama field di luar enam field kontrak.
- `401 UNAUTHORIZED` / `403 FORBIDDEN` — Token tidak valid atau role bukan `admin`.
- `503 SERVICE_UNAVAILABLE` — Layanan AI tidak tersedia atau tidak dapat dihubungi.
- `504 GATEWAY_TIMEOUT` — Layanan AI melebihi batas waktu tunggu (8 detik).

**Panduan Frontend:**
- Tombol "Minta data yang kurang" hanya muncul bila ada field kosong setelah ekstraksi.
- Kirim daftar nama field kosong ke endpoint ini, tampilkan `data.message` di kotak teks editable + tombol "Salin".
- Kalau 503/504: tampilkan "Gagal membuat pesan, silakan tulis manual".

---

## 7. Microservice AI (FastAPI)

### `POST /api/v1/extract-registration`
Menerima raw text (misal rekapan chat pendaftaran WhatsApp mentah) dan mengubahnya menjadi format JSON terstruktur untuk autofill formulir web.

**Request Body:**
```json
{
  "raw_text": "Halo admin LK Naira, mau daftarin anak saya Rizky lahir 10 Maret 2019 di Bekasi, tinggal bersama kedua orang tua. Ada keluhan belum lancar bicara (speech delay). Nomor kontak saya 08XXXXXXXXXX."
}
```
`raw_text` wajib berupa string 1–5000 karakter dan tidak boleh kosong atau hanya berisi spasi.

**Response (200 OK):**
```json
{
  "status": "success",
  "parsed": {
    "child_name": "Rizky",
    "birth_place": "Bekasi",
    "birth_date": "2019-03-10",
    "special_needs_diagnosis": "Speech Delay",
    "living_with": "Kedua orang tua",
    "parent_phone": "08XXXXXXXXXX"
  }
}
```
Field dalam `parsed` yang tidak dikenali dapat bernilai `null`. Response sukses menggunakan predictor dummy saat ini; hasilnya belum mewakili model AI produksi.

**Error yang Mungkin Terjadi:**
- `422 VALIDATION_ERROR` — Request tidak valid; `details` berisi field dan pesan validasi.
```json
{
  "success": false,
  "error": "VALIDATION_ERROR",
  "message": "Data yang dikirim tidak valid.",
  "details": [
    { "field": "raw_text", "message": "String should have at least 1 character" }
  ]
}
```
- `422 OUT_OF_CONTEXT` — Teks valid, tetapi tidak ada data pendaftaran yang dikenali.
- `503 SERVICE_UNAVAILABLE` — Model atau layanan ekstraksi tidak tersedia.
- `500 INTERNAL_ERROR` — Terjadi kesalahan internal yang tidak terduga.

Error AI menggunakan format respons error standar pada dokumen ini. AI Service adalah microservice terpisah; gunakan base URL deployment AI Service yang dikonfigurasi untuk lingkungan terkait, lalu tambahkan path `/api/v1/extract-registration`.