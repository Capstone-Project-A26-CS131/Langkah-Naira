# Langkah-Naira - Data Science & Business Intelligence Pipeline

**Tim Capstone:** A26-CS131 (Program Asah 2026 - Dicoding Indonesia Supported by GoTo)  
**Mitra UMKM:** Lembaga Pendidikan & Terapi ABK (Anak Berkebutuhan Khusus) **LK Naira Kencana**  
**Role:** Data Scientist  
**Live Dashboard (Streamlit Community Cloud):** [https://langkah-naira-dashboard.streamlit.app/](https://langkah-naira-dashboard.streamlit.app/)  
**Live Dashboard (Mode Embed `<iframe>`):** `https://langkah-naira-dashboard.streamlit.app/?embed=true`

---

## 1. Latar Belakang Masalah & Peran Data dalam Solusi

**LK Naira Kencana** merupakan Lembaga Layanan Terapi Anak Berkebutuhan Khusus (ABK) yang Mengelola Penjadwalan Ratusan Sesi Terapi Mingguan (*Terapi ABA*, *Terapi Wicara*, *Sensory Integration (SI)*), Terapis, dan Ruangan terbatas. Dalam Operasional Hariannya, LK Naira Kencana menghadapi Tiga Kendala Utama:

1. **Ketidakstabilan Jadwal (*Session Switch* & Ketidakhadiran):** Perubahan Terapis/Ruangan Mendadak maupun Ketidakhadiran Siswa Tanpa Kabar (*alpha*) Mengganggu Ritme Terapi dan Menurunkan Efisiensi Slot Harian.
2. **Ketimpangan Beban Kerja & Okupansi:** Sebagian Terapis dan Ruangan mengalami Penumpukan Jadwal pada Jam Sibuk (*Peak Hours* pukul 09.00–10.00), sementara Slot di Luar Jam Sibuk kurang Teroptimasi.
3. **Perencanaan Kapasitas Reaktif:** Penentuan Kebutuhan Kuota Terapis dan Ruang untuk Pekan berikutnya masih dilakukan secara Manual Tanpa Proyeksi Kuantitatif Berbasis Data Historis.

### Peran Data Science dalam Solusi Tim
Alur kerja Data Science Menjembatani Data Operasional menjadi Sistem Pendukung Keputusan (*Decision Support System*) yang Terintegrasi ke Aplikasi Web Tim **Full-Stack** dan **AI Engineer**:
* **Analitik Deskriptif & Diagnostik (BQ1–BQ5):** Mengaudit Tingkat Stabilitas Kehadiran, Utilisasi Terapis, Okupansi Ruangan, Potensi Bentrok Jam Sibuk, serta Efisiensi Pencatatan Digital dibanding Manual.
* **Integrasi Rekomendasi Relokasi Ruangan:** Mengintegrasikan Modul Rekomendasi Ruang Pengganti yang dikembangkan oleh Tim AI Engineer (`rekomendasi_ruangan.py`) ke dalam Antarmuka Dasbor Streamlit agar Admin dapat langsung melihat Saran Ruangan ketika Terdeteksi Sesi Melebihi Kapasitas.
* **Pemodelan Prediktif (*Machine Learning*):**
  * **Klasifikasi Risiko Intervensi (`HistGradientBoostingClassifier`):** Memprediksi Probabilitas suatu Sesi mengalami *switch* atau Ketidakhadiran agar Admin dapat melakukan Konfirmasi Prioritas H-1.
  * **Forecasting Permintaan Mingguan (`Ridge Regression`):** Memproyeksikan Total Kebutuhan Sesi Terapi untuk Pekan Berikutnya guna Membantu Perencanaan Kapasitas Terapis dan Ruangan.
* **Dasbor Pemantauan Interaktif & *Actionable Insights* (`Streamlit`):** Menyediakan Antarmuka Eksplorasi KPI Berbasis Web yang telah ter-Deploy di **Streamlit Community Cloud** (`https://langkah-naira-dashboard.streamlit.app/`), dilengkapi Ringkasan *Insight* & Rekomendasi Otomatis di setiap Tab, Pemfilteran Dinamis, Unggah Pembaruan Data (`.csv`/`.xlsx`), Unduh Laporan Excel Multi-Sheet, serta Mode Penyematan (`?embed=true`) untuk Aplikasi Web React.

---

## 2. Struktur Direktori (`Langkah-Naira/` & `data-science/`)

File `requirements.txt` ditempatkan pada **Root Direktori Repositori (`Langkah-Naira/requirements.txt`)** agar Terbaca Otomatis oleh **Streamlit Community Cloud** saat proses *Auto-Deploy* dari branch `main`.

```text
Langkah-Naira/
├── requirements.txt                                # Daftar Dependensi Library Python (Root untuk Streamlit Cloud)
└── data-science/
    ├── dashboard/
    │   ├── __pycache__/                            # Cache Bytecode Python Lokal
    │   │   └── rekomendasi_ruangan.cpython-315.pyc
    │   ├── .streamlit/
    │   ├── charts/                                 # Grafik Statis untuk UI Front-End & Laporan
    │   │   ├── bq1_kehadiran_switch.png
    │   │   ├── bq2_utilisasi_terapis.png
    │   │   ├── bq3_okupansi_ruangan.png
    │   │   ├── bq4_bentrok_jam_sibuk.png
    │   │   ├── bq5_pendaftaran_efisiensi.png
    │   │   └── ml_evaluation_summary.png
    │   ├── components/                             # Komponen Modular Tampilan Dasbor
    │   ├── pages/                                  # Halaman Tambahan Multi-Page Streamlit
    │   ├── app.py                                  # Entry-Point Utama Dasbor Interaktif (Mendukung ?embed=true)
    │   ├── rekomendasi_ruangan.py                  # Modul Logika Relokasi Ruangan (Kontribusi AI Engineer)
    │   ├── test_rekomendasi_ruangan.py             # Unit Test Modul Rekomendasi Ruangan
    │   └── url-dashboard.txt                                 # Referensi Cepat URL Deployment Streamlit Cloud
    ├── data/
    │   ├── raw/                                    # Direktori Sumber Data Mentah
    │   ├── processed/                              # Dataset Bersih (Star Schema), Kamus Data, & Kontrak JSON ML
    │   │   ├── business_understanding.json
    │   │   ├── CSV_Dataset_Jadwal_Kegiatan_TAGANJIL_2026_2027.csv
    │   │   ├── CSV_Dataset_Jadwal_Metadata_dan_Pengesahan.csv
    │   │   ├── CSV_Dataset_Jadwal_Sensory_Integration.csv
    │   │   ├── CSV_Dataset_Jadwal_Terapi_ABA.csv
    │   │   ├── CSV_Dataset_Jadwal_Terapi_Wicara.csv
    │   │   ├── CSV_Dataset_Karyawan_Update.csv
    │   │   ├── CSV_Dataset_Katalog_Naira_Kencana.csv
    │   │   ├── CSV_Dataset_Master_Data_Jadwal_Terapi.csv
    │   │   ├── CSV_Dataset_Ringkasan_Statistik_Jadwal.csv
    │   │   ├── CSV_Dataset_Ringkasan_Statistik_Katalog.csv
    │   │   ├── CSV_Dataset_Ringkasan_Statistik_Siswa_Karyawan.csv
    │   │   ├── CSV_Dataset_Siswa_Update.csv
    │   │   ├── CSV_Formulir_Siswa_Naira_Kencana.csv
    │   │   ├── CSV_katalog_per_sheet_Dataset_Katalog_Aktivitas_Sekolah.csv
    │   │   ├── CSV_katalog_per_sheet_Dataset_Katalog_Kurikulum_Materi.csv
    │   │   ├── CSV_katalog_per_sheet_Dataset_Katalog_Misi_Sekolah.csv
    │   │   ├── CSV_katalog_per_sheet_Dataset_Katalog_Profil_Kontak.csv
    │   │   ├── data_dictionary_langkah_naira.csv
    │   │   ├── Dataset_Karyawan_Update.xlsx
    │   │   ├── Dataset_Ringkasan_Statistik_Siswa_Karyawan_Update.xlsx
    │   │   ├── Dataset_Sekolah_Naira_Kencana_Update.xlsx
    │   │   ├── dim_ruangan_clean.csv
    │   │   ├── dim_siswa_clean.csv
    │   │   ├── dim_terapis_clean.csv
    │   │   ├── fact_sesi_terapi_clean.csv
    │   │   ├── kpi_summary_langkah_naira.json
    │   │   ├── ml_predictions_langkah_naira.json
    │   │   ├── project_metadata.json
    │   │   ├── test_sesi.csv
    │   │   └── train_sesi.csv
    │   └── synthetic/                              # Dataset Operasional & Katalog Simulasi Klinik
    │       ├── data_dictionary_whatsapp.xlsx
    │       ├── Dataset_Jadwal_Kegiatan_TAGANJIL_2026_2027.xlsx
    │       ├── Dataset_Jadwal_Metadata_dan_Pengesahan.xlsx
    │       ├── Dataset_Jadwal_Sensory_Integration.xlsx
    │       ├── Dataset_Jadwal_Terapi_ABA.xlsx
    │       ├── Dataset_Jadwal_Terapi_Wicara.xlsx
    │       ├── Dataset_Karyawan.xlsx
    │       ├── Dataset_Katalog_Naira_Kencana.json
    │       ├── Dataset_Katalog_Naira_Kencana.xlsx
    │       ├── Dataset_Master_Data_Jadwal_Terapi.xlsx
    │       ├── Dataset_Ringkasan_Statistik_Jadwal.xlsx
    │       ├── Dataset_Ringkasan_Statistik_Katalog.xlsx
    │       └── Dataset_Whatsapp_Sintetis_100_labeled.csv
    ├── models/
    │   ├── switch_risk_pipeline.joblib             # Pipeline Klasifikasi Risiko Sesi (HistGradientBoosting)
    │   └── weekly_demand_forecaster.joblib             # Pipeline Forecasting Permintaan Mingguan (Ridge)
    ├── notebooks/
    │   └── Capstone_Project_Langkah_Naira.ipynb        # Notebook End-to-End (Wrangling, EDA, BQ1-5, ML)
    ├── src/
    │   ├── export_frontend_dataset.py                  # Utilitas Ekspor Dataset Bersih untuk Tim Full-Stack/AI
    │   └── inference_service.py                    # Modul Layanan Inferensi Python Siap Integrasi API
    └── README.md                                       # Dokumentasi Lengkap Role Data Science                                   # Dokumentasi Lengkap Role Data Science
```

---

## 3. Lingkungan Pengembangan & Instalasi Library

Seluruh Pengembangan dan Pengujian dijalankan pada **Python 3.11+** di dalam Virtual Environment Terisolasi (`.venv`).

### Library Utama yang Digunakan
| Kategori | Library | Versi Teruji | Fungsi dalam Proyek |
| :--- | :--- | :---: | :--- |
| **Manipulasi Data** | `pandas`, `numpy`, `openpyxl` | `pandas 3.1.2` | Pembersihan data, Penggabungan *Star Schema*, Rekayasa Fitur Kausal, & Ekspor/Impor `.xlsx` |
| **Machine Learning** | `scikit-learn`, `joblib` | `sklearn 1.9.1`, `joblib 1.6.0` | `ColumnTransformer`, `Pipeline`, *HistGradientBoosting*, *Ridge*, Evaluasi Metrik, & Serialisasi Model |
| **Visualisasi Statis** | `matplotlib`, `seaborn` | Terbaru | Pembuatan Grafik Diagnostik BQ1–BQ5 & Panel Evaluasi Model ML (`300 DPI`) |
| **Dasbor Interaktif** | `streamlit`, `plotly` | Terbaru | Dasbor Web Interaktif, Grafik *Hover* Dinamis, Filter Multi-Dimensi, & Mode `?embed=true` |

### Langkah Instalasi di Lokal (Windows PowerShell)
```powershell
# 1. Masuk ke Direktori Root Repositori
cd C:\Projects\Langkah-Naira

# 2. Buat dan Aktifkan Virtual Environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 3. Instal Seluruh Dependensi Data Science
pip install --upgrade pip
pip install -r data-science\requirements.txt
```

---

## 4. Cara Menjalankan Notebook, Layanan Inferensi, & Dasbor

### A. Menjalankan Jupyter Notebook (`Capstone_Project_Langkah_Naira.ipynb`)
1. Buka Folder `C:\Projects\Langkah-Naira` di **VS Code**.
2. Buka File `data-science/notebooks/Capstone_Project_Langkah_Naira.ipynb`.
3. Pilih Kernel Python yang mengarah ke `.venv` (`Python 3.x (.venv)`).
4. Klik **Run All** untuk Mengeksekusi Seluruh Tahapan mulai dari *Data Wrangling* (Bagian 1–4), Analisis Pertanyaan Bisnis BQ1–BQ5 (Bagian 5–8), Ekspor Kamus Data (Bagian 9), hingga Pelatihan & Evaluasi Model Machine Learning (Bagian 10.1–10.5).

### B. Menguji Layanan Inferensi Model (`src/inference_service.py`)
Pastikan kedua File `.joblib` di Folder `models/` sudah Tersedia, lalu Jalankan Perintah berikut dari Direktori `data-science`:
```powershell
cd C:\Projects\Langkah-Naira\data-science
python src/inference_service.py
```
Output yang Diharapkan adalah Ringkasan JSON Hasil Prediksi Risiko Intervensi Sesi dan Proyeksi Kapasitas Pekan ke-13 (`20.08` sesi / `20` slot).

### C. Menjalankan Dasbor Interaktif Streamlit (`dashboard/app.py`)
Jalankan Perintah berikut dari Direktori `data-science`:
```powershell
cd C:\Projects\Langkah-Naira\data-science
streamlit run dashboard/app.py
```
* **Mode Normal (Eksplorasi Penuh dengan Sidebar Filter & Unggah Data):**  
  Buka [https://langkah-naira-dashboard.streamlit.app/](https://langkah-naira-dashboard.streamlit.app/) di browser.
* **Mode Embed (Tampilan Bersih Tanpa Menu Streamlit untuk `<iframe>` React):**  
  Buka `https://langkah-naira-dashboard.streamlit.app/?embed=true` di Browser.

#### Fitur Utama di dalam `dashboard/app.py`
* **Sumber Data Fleksibel:** Otomatis memuat Data dari Database PostgreSQL (`DATABASE_URL`) jika Dikonfigurasi, atau menggunakan *Star Schema* CSV di `data/processed/` (`fact_sesi_terapi_clean.csv` + 3 Tabel Dimensi). Pengguna juga dapat memperbarui Data secara langsung melalui Unggahan File `.csv` maupun Excel Multi-Sheet (`.xlsx`) di Sidebar.
* **5 Kartu KPI & 5 Tab Analisis Interaktif:**
  1. *Tren Kehadiran:* Grafik garis Mingguan Persentase Hadir vs Tanpa Keterangan (dengan garis Target 85%) dan Donat Proporsi Status Kehadiran.
  2. *Kepadatan Jadwal & Ruangan:* *Heatmap* Kepadatan Sesi per Hari dan Slot Jam serta Grafik Batang Okupansi Ruangan.
  3. *Performa Layanan:* Perbandingan Volume Sesi dan Tingkat Kehadiran Antarprogram Terapi.
  4. *Beban Terapis & Audit Bentrok:* Distribusi Beban Jadwal per Terapis, Tabel Audit Deteksi Bentrok Jadwal/switch sesi, serta **Rekomendasi Pindah Ruangan** Otomatis Berbasis Kapasitas (`rekomendasi_ruangan.py`).
  5. *Pemantauan Siswa & Efisiensi:* Klasifikasi Risiko Kehadiran per Siswa (*Stabil*, *Pantau Berkala*, *Perlu Tindak Lanjut*) dan Tombol Unduh Laporan Lengkap Multi-Sheet (`laporan_operasional_langkah_naira.xlsx`).

---

## 5. Ringkasan Temuan Bisnis (BQ1–BQ5) & Penyediaan Data

### Temuan Utama Pertanyaan Bisnis
* **BQ1 — Stabilitas Kehadiran & Pola Switch:** Mayoritas Sesi berjalan sesuai Jadwal (`Hadir`), namun sebagian Sesi memerlukan Intervensi Penjadwalan Ulang (*Izin / Di-Switch* maupun *Tanpa Keterangan*), terutama pada Siswa dengan Jeda Antar-Kunjungan yang Panjang.
* **BQ2 — Utilisasi Terapis:** Terdapat Variasi Beban Harian Antar-Terapis sehingga Pemerataan Alokasi Jadwal dibutuhkan untuk mencegah *Overload* pada Terapis dengan ermintaan Tertinggi.
* **BQ3 — Okupansi Ruangan:** Tingkat Keterisian Ruangan Terapi belum Merata di seluruh Jam Operasional; Ruang Spesifik memiliki Tingkat Okupansi Puncak pada Sesi Pagi.
* **BQ4 — Potensi Bentrok Jam Sibuk:** Pukul **09.00–10.00** Merupakan Zona Jam Sibuk (*Peak Hours*) dengan Konsentrasi Sesi Tertinggi dan Kerentanan Bentrok Jadwal Paling Besar.
* **BQ5 — Efisiensi Pencatatan Digital:** Digitalisasi Pencatatan Sesi Mempercepat Proses Administrasi secara Signifikan dibandingkan Pencatatan Manual.

### Kamus Data & Pencegahan Kebocoran Data (*Data Leakage*)
* **Kamus Data:** Dokumentasi Struktur Tabel, Tipe Data, dan Definisi Setiap Kolom Tersedia pada `data/processed/data_dictionary_langkah_naira.csv`.
* **Rekayasa Fitur Kausal (*Strictly Causal*):** Seluruh Fitur Riwayat pada Sub-bab 10.1 (`hist_sesi_siswa`, `hist_intervensi_siswa`, `beban_harian_terapis_sebelumnya`, `selisih_hari_sesi_terakhir`) dihitung secara Kronologis hanya menggunakan Informasi Masa Lalu (`.shift(1)`, `.cumcount()`, `.expanding().mean()`) sehingga bebas dari *Data Leakage*.
* **Pembagian Data Kronologis (*Temporal Hold-out Split*):**
  * **Klasifikasi:** Train Pekan 1–9 (**192 sesi**, Proporsi Positif **10,94%**) vs Test Hold-out Pekan 10–12 (**60 sesi**, Proporsi Positif **16,67%**).
  * **Forecasting:** Train Pekan 3–9 (**7 pekan**) vs Test Hold-out Pekan 10–12 (**3 pekan**) setelah Periode Pemanasan *lag* 2 Pekan Awal.

---

## 6. Pemodelan Machine Learning, Perbandingan, & Keterbatasan

### A. Klasifikasi Risiko Intervensi Sesi (Hold-Out Test Pekan 10–12, $N = 60$)
Dilakukan *ablation study* membandingkan **5 Fitur Dasar (*Baseline*)** dengan **10 Fitur Terrekayasa (*Engineered*)** pada 3 Algoritma Klasifikasi:

| Set Fitur | Model | F1-Score | Precision | Recall | ROC-AUC | Keputusan |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Engineered (10 Fitur)** | **HistGradientBoosting Classifier** | **0,4000** | **0,6000** | **0,3000** | **0,623** | **Terpilih (Peringkat #1)** |
| Engineered (10 Fitur) | Random Forest Classifier | 0,3200 | 0,2667 | 0,4000 | 0,600 | Peringkat #2 |
| Engineered (10 Fitur) | Logistic Regression (Balanced) | 0,3077 | 0,1905 | 0,8000 | 0,590 | Peringkat #3 |
| Baseline (5 Fitur) | Logistic Regression (Balanced) | 0,3529 | 0,2500 | 0,6000 | 0,593 | Acuan Dasar Linear |
| Baseline (5 Fitur) | Random Forest Classifier | 0,1290 | 0,0952 | 0,2000 | 0,467 | *Overfitting* Atribut Statis |
| Baseline (5 Fitur) | HistGradientBoosting Classifier | 0,0000 | 0,0000 | 0,0000 | 0,581 | Gagal menangkap Kelas Minoritas |

* **Alasan Pemilihan:** `HistGradientBoostingClassifier` pada Set Fitur *Engineered* mencatat **F1-Score (`0,4000`)**, **Precision (`0,6000`)**, dan **ROC-AUC (`0,623`)** tertinggi, sehingga Meminimalkan Peringatan Palsu (*false alarm*) bagi admin. Berdasarkan *Permutation Importance*, Prediktor Terkuat adalah `selisih_hari_sesi_terakhir` (`+0,113`) dan `jenis_terapi` (`+0,020`).
* **Segmentasi Risiko Operasional (60 Sesi Uji):** Memetakan **50 sesi (83,33%)** ke Kategori **Rendah ($\le 0,35$)**, **9 sesi (15,00%)** ke **Sedang ($0,36\text{–}0,60$)**, dan **1 sesi (1,67%)** ke **Tinggi ($> 0,60$)**. Total **10 sesi** pada Zona Kewaspadaan (Sedang + Tinggi) Sejajar dengan Jumlah Kasus Intervensi Aktual.

### B. Forecasting Permintaan Sesi Mingguan (Hold-Out Test Pekan 10–12, $N = 3$ Pekan)

| Model | MAE (Sesi) | RMSE (Sesi) | Proyeksi Pekan ke-13 | Keputusan |
| :--- | :---: | :---: | :---: | :--- |
| Naive Baseline (Lag-1) | 0,0000 | 0,0000 | 20,0 sesi | Acuan Dasar (*Persistence*) |
| Random Forest Regressor | 0,9467 | 0,9467 | — | Cenderung Memprediksi Nilai Konstan |
| **Ridge Regression (`alpha=1.0`)** | **1,5582** | **1,5583** | **20,08 sesi (~20 slot)** | **Terpilih untuk Produksi** |

* **Alasan Pemilihan:** Meskipun *Naive Lag-1* Mencatat Galat Nol karena Volume Sesi Aktual Pekan 9–12 Stabil di 20 Sesi/Pekan, `Ridge Regression (alpha=1.0)` Dipilih karena Regularisasi L2 menjaga Stabilitas Koefisien pada Sampel Deret Waktu Pendek sekaligus mampu Menyesuaikan Proyeksi secara Dinamis saat Jumlah Siswa atau Terapis Aktif Bertambah.

### C. Keterbatasan Model (*Model Limitations*) & Rencana Mitigasi
1. **Horizon Historis Pendek (12 Pekan):** Data Transaksi mencakup 252 Sesi selama 12 Pekan sehingga belum merekam Pola Musiman Tahunan (*seasonality*) seperti Libur Semester Sekolah. *Mitigasi:* Pelatihan Ulang Berkala (*periodic retraining*) setiap 4–8 Pekan Menggunakan Log Baru dari Database Aplikasi.
2. **Ketidakseimbangan Kelas (*Class Imbalance*):** Proporsi Kelas Positif sebesar 10,94% (Train) dan 16,67% (Test) membatasi *Recall* pada Ambang Default (`0,3000`). *Mitigasi:* Menggunakan Skor Probabilitas berkelanjutan dengan Ambang Berjenjang (**Sedang $> 0,35$** dan **Tinggi $> 0,60$**).
3. **Efek Kapasitas Tetap (*Steady-State Ceiling*):** Realisasi Sesi Konstan di 20 Sesi/Pekan pada Pekan 9–12 membuat Selisih Prediksi Regresi tampak lebih besar dibanding *Naive Lag-1*. *Mitigasi:* Melatih Ulang `Ridge Regression` pada Seluruh Riwayat Pekan 3–12 sebelum Memproyeksikan Pekan ke-13 (`20,08 sesi`).
4. **Ketiadaan Variabel Eksternal Real-Time:** Prediksi Bersumber dari Log Internal dan belum mencakup Kondisi mendadak di Luar Sistem seperti Cuaca Ekstrem atau Sakit Mendadak pada Hari-H. *Mitigasi:* Mengintegrasikan Status Konfirmasi Orang Tua H-1 dari Modul Full-Stack ke Iterasi Fitur Berikutnya.

---

## 7. Panduan Serah Terima (*Handoff*) untuk Tim Full-Stack & AI Engineer

Seluruh Artefak Integrasi telah disiapkan agar Tim Lain dapat langsung menggunakannya tanpa menjalankan Jupyter Notebook:

### 1. Integrasi Hasil Prediksi ML ke Backend / Frontend
* **Opsi A — Konsumsi Langsung File JSON Batch:**  
  Baca `data-science/data/processed/ml_predictions_langkah_naira.json` untuk menampilkan:
  * Kartu Proyeksi Kapasitas Pekan Depan (`next_week_projection.predicted_total_sessions` = `20.08`, `recommended_slot_capacity` = `20`).
  * Daftar Sesi Uji Berisiko untuk Prioritas Konfirmasi H-1 (`top_high_risk_test_sessions`).
* **Opsi B — Prediksi Real-Time via Python Service (`src/inference_service.py`):**
  ```python
  from src.inference_service import LangkahNairaInferenceService

  service = LangkahNairaInferenceService()
  hasil = service.predict_session_risk({
      "jenis_terapi": "Terapi Wicara",
      "ruangan_id": "R01",
      "kategori_abk": "Autisme",
      "hari_ke": 2,
      "jam_angka": 9,
      "hist_sesi_siswa": 6,
      "hist_intervensi_siswa": 0.16,
      "beban_harian_terapis_sebelumnya": 3,
      "selisih_hari_sesi_terakhir": 14.0,
  })
  # Output: {"risk_probability": ..., "risk_tier": "Rendah|Sedang|Tinggi", "recommended_action": "..."}
  ```

### 2. Penyematan (*Embed*) Dasbor Streamlit ke Aplikasi Web
Setelah `data-science/dashboard/app.py` di-Deploy ke **Streamlit Community Cloud**, Sematkan URL Publik dengan akhiran `/?embed=true` ke Halaman Analitik Web menggunakan Tag `<iframe>`:
```html
<iframe
  src="https://langkah-naira-dashboard.streamlit.app/?embed=true"
  width="100%"
  height="850"
  style="border: none; border-radius: 12px;"
  title="Dasbor Analitik Operasional LK Naira Kencana">
</iframe>
```

### 3. Aset Grafik Siap Pakai untuk UI Web
Enam Visualisasi Tersedia di `data-science/dashboard/charts/` (`bq1_kehadiran_switch.png` hingga `bq5_pendaftaran_efisiensi.png` serta `ml_evaluation_summary.png`) dan dapat langsung dirender pada Halaman Laporan Statis Aplikasi Web.