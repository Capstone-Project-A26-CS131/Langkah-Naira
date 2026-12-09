# Langkah Naira

> **Capstone Project Asah 2026 led by Dicoding supported by GoTo**  
> **ID Tim:** A26-CS131  
> **Mitra UMKM:** LK Naira Kencana (Pusat Layanan & Terapi Anak Berkebutuhan Khusus / ABK)  
> **Judul Use Case:** Langkah Naira (Sistem Pendaftaran Siswa Baru & Manajemen Jadwal Terapi Anti Double-Booking)

---

## 📌 Ringkasan Proyek

**LK Naira Kencana** adalah pusat layanan pendidikan nonformal dan terapi khusus bagi anak berkebutuhan khusus (ABK) seperti *Autism, ADHD, Cerebral Palsy,* dan *Speech Delay*.

Aplikasi **Langkah Naira** adalah platform web (Minimum Viable Product) yang dirancang untuk:
1. **Pendaftaran Siswa Baru Online:** Mempermudah orang tua mengisi formulir serta mengonversi formulir mentah menggunakan AI parsing.
2. **Database Profil Siswa ABK Terpusat:** Menyimpan dan membantu admin mencari data formulir siswa.
3. **Pemesanan Jadwal Terapi:** Penguncian transaksi dan validasi mencegah kuota terlampaui, booking ganda pada slot, dan jadwal siswa yang beririsan.
4. **Analitik Booking & Slot:** Ringkasan booking dan ketersediaan slot untuk membantu admin memantau operasional. Data kehadiran siswa belum tersedia sebagai metrik operasional.

---

## 🌐 Deployment Publik per Area Kerja

| Area | Tautan | Status |
|---|---|---|
| Frontend (FE) | [Aplikasi Langkah Naira](https://langkah-naira.vercel.app) | Publik; login diperlukan untuk portal pengguna. |
| Backend (BE) | [Backend API](https://langkah-naira-backend.vercel.app) | Publik; root API merespons. |
| Database BE | [Neon PostgreSQL](https://neon.tech/) | Diakses melalui BE, bukan endpoint publik. [Health check BE](https://langkah-naira-backend.vercel.app/api/health) melaporkan database `connected`.|
| AI Service | Belum ada URL publik | Belum dideploy online menurut dokumentasi AI Service. |
| Data Science (DS) | Belum ada URL publik terverifikasi | Dashboard Streamlit tersedia di repo, tetapi URL deployment publik belum tercatat. |

Link FE mengarah ke satu deployment aplikasi. Database hanya diakses oleh BE; jangan mencantumkan connection string atau kredensial database di README. URL AI dan DS tidak dicantumkan sebagai tautan aktif sampai deployment publiknya tersedia dan terverifikasi.

---

## 👥 Tim Pengembang (A26-CS131)

| No | ID Peserta | Nama | Role | Fokus Area |
|---|---|---|---|---|
| 1 | AE009B6Y1470 | **Radityo Thurayya Putra** | Next-Gen AI Engineer | Desain Prompting Terstruktur, Validasi Engine AI & Guardrails, Problem Statement AI, Ekstraksi Formulir Pendaftaran (FastAPI) |
| 2 | DS009B6Y1168 | **Muhammad Haffel Ar Royyan** | Data Science Specialist | Data Wrangling, Dataset Sintetis ABK, Analisis Kehadiran & Dashboard |
| 3 | FS013B6Y0134 | **Alfaizuna Aulia Ulloh** | AI Full-Stack Developer | Database Profil Siswa, Engine Jadwal Anti Double-Booking, Backend API |
| 4 | FS013B6X1644 | **Selly Supriyatin** | AI Full-Stack Developer | Form Pendaftaran, Modul Kuota Terapis, Deployment |
| 5 | FS013B6Y1920 | **Muhammad Arifin** | AI Full-Stack Developer | ERD Relasional, Modul Slot/Kuota, Video/Presentasi |

---

## 🏗️ Arsitektur & Struktur Direktori

Repositori ini menggunakan arsitektur modular (*monorepo*):

```text
langkah-naira/
├── frontend/        # Client Web (React.js, Vite, Tailwind CSS, Axios)
├── backend/         # Core API Server (Node.js, Express.js, Joi, PostgreSQL Neon DB)
├── ai-service/      # AI Microservice (FastAPI; predictor saat ini masih dummy)
├── data-science/    # Dataset sintetis/olahan, notebook analisis, & dashboard (Streamlit)
├── docs/            # Kontrak API, ERD, Project Brief, dan Slide
└── .github/         # CI/CD Workflows
```

---

## Progres Implementasi & Batasan Saat Ini

Status berikut menggambarkan kode di repositori; ketersediaan deployment dan sinkronisasi database production perlu diverifikasi terpisah.

### Role Pengguna

| Role | Fungsi yang tersedia |
|---|---|
| `parent` | Mendaftar, mengelola data anak miliknya, dan membuat/melihat booking anaknya. |
| `admin` | Mengelola data siswa, akun staf, terapis, slot, booking, serta melihat ringkasan analytics. |

### Status Integrasi

- **Backend analytics:** `GET /api/analytics/overview` menyediakan agregat booking dan slot dengan filter periode serta filter yang didukung skema. Endpoint dibatasi untuk admin.
- **Batasan metrik:** Status booking `completed` bukan bukti siswa hadir. Data kehadiran/switch jadwal dan durasi pengisian belum tersedia di skema operasional, jadi metrik tersebut belum dapat dianggap sebagai hasil live dari backend.
- **AI Service:** FE memanggil wrapper backend `POST /api/ai/extract-registration`, yang meneruskan permintaan ke FastAPI `POST /api/v1/extract-registration`. Service masih menggunakan `DummyPredictor`, belum model AI produksi, dan belum memiliki URL publik terverifikasi.
- **Data Science:** Notebook analisis dan dashboard Streamlit tersedia dengan data sintetis/olahan serta dukungan sumber database atau CSV. Keberadaan dashboard tidak membuktikan data sudah tersinkron langsung dengan data operasional backend.

---

## 🚀 Panduan Memulai Cepat (Local Development)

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
Impor ini memperbarui profil berdasarkan NIP, menonaktifkan profil di luar roster tanpa menghapus histori/relasi, tidak membuat akun login, dan menggunakan `Belum ditentukan` jika jadwal kerja tidak tersedia di dataset. M. Syahdilah Fikri disimpan sebagai Wakasek dengan peran tambahan Guru dan jadwal layanan terapi. Mardiawati dan Ferdy Muzzamil tetap memakai jabatan Prompter dan Konsultan dari dataset, dengan label tambahan Manajemen.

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

## 🔒 Catatan Keamanan Data
Sesuai kepatuhan etika dan privasi data medis:
- Dataset eksperimen dan pemodelan Data Science menggunakan **data sintetis/olahan**; jangan memasukkan data medis atau kontak riil siswa/wali ke dataset atau dokumentasi publik.
- Akun pada seed hanya untuk development. Jangan gunakan kredensial seed di production; ganti kredensial jika seed pernah dijalankan pada environment yang dapat diakses publik.

