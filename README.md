# **Langkah Naira**

## **Capstone Project Asah 2026 led by Dicoding supported by GoTo**

**Mitra UMKM:** LK Naira Kencana (Pusat Layanan & Terapi Anak Berkebutuhan Khusus / ABK)

**Judul Use Case:** Langkah Naira (Sistem Pendaftaran Siswa Baru & Manajemen Jadwal Terapi Anti Double-Booking)

**LK Naira Kencana** adalah pusat layanan pendidikan nonformal dan terapi khusus bagi anak berkebutuhan khusus (ABK) seperti *Autism, ADHD, Cerebral Palsy,* dan *Speech Delay*.

---

## Ringkasan Proyek

**LK Naira Kencana** adalah pusat layanan pendidikan nonformal dan terapi khusus bagi anak berkebutuhan khusus (ABK) seperti *Autism, ADHD, Cerebral Palsy,* dan *Speech Delay*.

Aplikasi **Langkah Naira** adalah platform web (*Minimum Viable Product*) yang dirancang untuk:

1. **Pendaftaran Siswa Baru Online & Autofill AI:** Mempermudah orang tua mengisi formulir serta mengonversi catatan teks bebas WhatsApp menjadi JSON terstruktur menggunakan AI parsing (`extract-registration`).
2. **Database Profil Siswa ABK Terpusat:** Menyimpan dan membantu admin mengelola profil siswa serta verifikasi pendaftaran.
3. **Pemesanan Jadwal Terapi (Anti Double-Booking):** Validasi slot otomatis, pengelompokan terapis per kategori spesialisasi dataset Data Science, jadwal operasional **Senin–Rabu** sesuai master jadwal DS, persistensi pilihan terapis & siswa, *skeleton loading* slot, pencegahan booking ganda, serta manajemen *switch policy* sesi.
4. **Fitur Generatif AI Follow-up:** Modul pendukung bagi admin untuk menghasilkan draf pesan WhatsApp secara otomatis guna meminta kelengkapan data pendaftaran siswa (*suggest-followup* dengan integrasi Gemini API & *local fallback*).
5. **Analitik Real-Time & Dashboard Streamlit:** Ringkasan operasional real-time (`/api/analytics/overview` dengan auto-refresh saat booking berubah, rentang jadwal lokal WIB ke depan, dan sinkronisasi kartu BQ1–BQ5) serta *embed* live [Dashboard Streamlit](https://langkah-naira-dashboard.streamlit.app/).

---

## Deployment Publik per Area Kerja

| Area               | Tautan                                                                 | Status                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Frontend (FE)      | [Aplikasi Langkah Naira](https://langkah-naira.vercel.app)              | Publik; login diperlukan untuk portal pengguna.                                                                              |
| Backend (BE)       | [Backend API](https://langkah-naira-backend.vercel.app)                 | Publik; root API merespons.                                                                                                  |
| API Docs (Swagger) | [Backend Swagger UI](https://langkah-naira-backend.vercel.app/api/docs) | Publik; dokumentasi interaktif REST API.                                                                                     |
| Database BE        | [Neon PostgreSQL](https://neon.tech/)                                   | Diakses melalui BE. [Health check BE](https://langkah-naira-backend.vercel.app/api/health) melaporkan database `connected`. |
| AI Service         | [AI Microservice (FastAPI)](https://langkah-naira-ai.vercel.app/)       | Publik; terintegrasi dengan backend wrapper (`/api/ai`).                                                                   |
| Data Science (DS)  | [Dashboard Streamlit](https://langkah-naira-dashboard.streamlit.app/)   | Publik; interaktif live di Streamlit Cloud.                                                                                  |

---

## Tim Pengembang (A26-CS131)

| No | ID Peserta   | Nama                                | Role                    | Fokus Area                                                                                                                    |
| -- | ------------ | ----------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 1  | AE009B6Y1470 | **Radityo Thurayya Putra**    | Next-Gen AI Engineer    | Desain Prompting Terstruktur, Validasi Engine AI & Guardrails, Modul Ekstraksi Formulir & Fitur Generatif Follow-up (FastAPI) |
| 2  | DS009B6Y1168 | **Muhammad Haffel Ar Royyan** | Data Science Specialist | Data Wrangling, Dataset Sintetis ABK, Analisis Kinerja Layanan & Dashboard Streamlit                                          |
| 3  | FS013B6Y0134 | **Alfaizuna Aulia Ulloh**     | AI Full-Stack Developer | Database Profil Siswa, Engine Jadwal Anti Double-Booking, Backend API & Integrasi Service                                     |
| 4  | FS013B6X1644 | **Selly Supriyatin**          | AI Full-Stack Developer | Form Pendaftaran, Modul Kuota Terapis, Tampilan Dashboard Admin & UI/UX Responsif                                             |
| 5  | FS013B6Y1920 | **Muhammad Arifin**           | AI Full-Stack Developer | ERD Relasional, Modul Slot/Kuota, Validasi Data, & Dokumentasi Proyek                                                         |

---

## Arsitektur & Struktur Direktori

Repositori ini menggunakan arsitektur modular (*monorepo*):

```text
langkah-naira/
├── frontend/        # Client Web (React.js, Vite, Tailwind CSS, Axios, Lucide Icons)
├── backend/         # Core API Server (Node.js, Express.js, PostgreSQL Neon DB, Swagger)
├── ai-service/      # AI Microservice (FastAPI, Pydantic, CRF / Gemini API integrations)
├── data-science/    # Dataset sintetis/olahan, notebook analisis, & dashboard (Streamlit)
├── docs/            # Kontrak API, ERD, Project Brief, dan Dokumentasi Teknis
└── .github/         # CI/CD Workflows
```

---

## Dokumentasi Rinci & Tautan Sub-Modul (Role-Based README)

Anda dapat mengakses dokumentasi teknis lengkap dari masing-masing role tim melalui tautan di bawah ini:

### 1. AI Service Documentation

- **Tautan Akses**:  [Baca README AI Service](./ai-service/README.md)
- **Fokus**: Microservice berbasis FastAPI untuk ekstraksi teks pendaftaran (`/api/v1/extract-registration`) dan fitur generatif pesan pelengkap data (`/api/v1/suggest-followup`) dengan Pydantic guardrails & *local fallback*.

### 2. Data Science & BI Documentation

- **Tautan Akses**:  [Baca README Data Science](./data-science/README.md)
- **Fokus**: Analitik deskriptif dan diagnostik (BQ1–BQ5), Machine Learning forecasting, dan live dashboard publik di [Dashboard Streamlit](https://langkah-naira-dashboard.streamlit.app/).

### 3. Full-Stack Application Documentation

- **Fokus Frontend (`frontend/`)**: Portal Orang Tua (pendaftaran, riwayat, status verifikasi, edit formulir *null-safe*), Portal Karyawan, serta Portal Admin (manajemen karyawan & metadata layanan dinamis dari database, jadwal terapi Senin–Rabu terkelompok per spesialisasi dengan *skeleton loading*, verifikasi siswa, draf follow-up WhatsApp, analitik real-time, dan *embed* live Streamlit).
- **Fokus Backend (`backend/`)**: REST API modular Node.js/Express, autentikasi JWT, validasi Joi, analitik `/api/analytics/overview`, generate slot mingguan dinamis (`ensure-week-slots`), serta sinkronisasi roster karyawan & jadwal layanan langsung dari CSV Data Science (`npm run db:import-ds-employees`).

## Dokumentasi Teknis Tambahan

Untuk detail lebih lanjut mengenai operasional dan keamanan sistem, silakan merujuk pada dokumen berikut di folder `docs/`:

- **[Strategi Deployment](./docs/DEPLOYMENT.md)**: Panduan mengenai strategi *deployment* dan integrasi CI/CD.
- **[Keamanan Sistem](./docs/SECURITY.md)**: Kebijakan keamanan, pengelolaan akses, dan praktik *best practice* keamanan data.
- **[Panduan Testing](./docs/TESTING.md)**: Prosedur pengujian aplikasi (Unit Testing, Integration Testing, & E2E).

---

## Dokumentasi REST API & Kontrak Integrasi

Integrasi antarmuka antara Frontend, Backend, dan AI Service sepenuhnya mengacu pada dokumen kontrak API resmi serta spesifikasi Swagger:

- **Dokumentasi Kontrak API**:  [Lihat docs/api-contract.md](./docs/api-contract.md)
- **Dokumentasi Database (ERD)**: [Lihat docs/ERD.md](./docs/ERD.md)
- **Interactive Swagger UI**:  [Buka Backend Swagger Docs](https://langkah-naira-backend.vercel.app/api/docs) (atau endpoint lokal `http://localhost:5001/api/docs`)
- **Modul Utama API**:

  - `/api/auth`: Autentikasi pengguna (Registrasi & Login JWT).
  - `/api/students`: Manajemen data siswa, pendaftaran formulir, *soft delete*, & verifikasi status.
  - `/api/therapists`: Manajemen profil karyawan, jadwal layanan, & kuota slot.
  - `/api/bookings`: Pemesanan sesi terapi, validasi slot anti *double-booking*, dan riwayat booking.
  - `/api/ai`: Wrapper endpoint integrasi AI ekstraksi pendaftaran (`/extract-registration`) dan saran pesan follow-up (`/suggest-followup`).
  - `/api/analytics`: Ringkasan analitik operasional dan metrik dashboard admin.

---

## Panduan Memulai Cepat (Local Development)

### 1. Prasyarat

- [Node.js](https://nodejs.org/) (v18+) & npm
- [Python](https://www.python.org/) (v3.10+)
- Akun / Instance [PostgreSQL](https://neon.tech/) (atau local PostgreSQL)

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### 3. Backend (`backend/`)

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Untuk validasi roster karyawan DS, jalankan dry-run dari folder `backend/`:

```bash
npm run db:import-ds-employees
```

Setelah memeriksa ringkasan hasilnya, impor atau sinkronkan profil ke database yang ditentukan oleh `DATABASE_URL`:

```bash
npm run db:import-ds-employees -- --apply
```

### 4. AI Service (`ai-service/`)

```bash
cd ai-service
python -m venv venv
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
# source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

### 5. Data Science Dashboard (`data-science/`)

```bash
cd data-science
pip install -r requirements.txt
streamlit run dashboard/app.py
```

---

## Catatan Keamanan Data & Privasi

Sesuai kepatuhan etika dan privasi data medis:

- Dataset eksperimen dan pemodelan Data Science menggunakan **data sintetis/olahan**; jangan memasukkan data medis atau kontak riil siswa/wali ke dataset atau dokumentasi publik.
- Akun pada seed hanya untuk development. Jangan gunakan kredensial seed di production; ganti kredensial jika seed pernah dijalankan pada environment yang dapat diakses publik.
