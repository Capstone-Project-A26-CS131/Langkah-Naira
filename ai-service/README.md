# AI Service — Langkah Naira

Microservice AI berbasis **FastAPI** untuk membantu pendaftaran siswa baru LK Naira Kencana (layanan dan terapi anak berkebutuhan khusus, Bekasi Timur). Tim A26-CS131, Asah 2026. Ruang lingkup mengikuti kontrak integrasi pada `docs/api-contract.md`.

Layanan ini punya dua fitur:

1. **Fitur utama:** ekstraksi data pendaftaran dari pesan WhatsApp bebas menjadi JSON untuk autofill formulir. Dikerjakan dengan **model CRF buatan sendiri**, dilatih dari dataset tim.
2. **Fitur tambahan generatif:** menyusun satu pesan sopan untuk meminta data yang masih kosong, memakai **API Gemini** dengan templat sebagai jalur cadangan. Bukan pengganti model utama.

**URL deploy:** https://langkah-naira-ai.vercel.app (dokumentasi interaktif: `/docs`, status: `/health`)
**Tautan model ML (Google Drive):** https://drive.google.com/drive/folders/1DEjCmYnVK2ZyvlIL3CD8SojQ9CwlOi7z
File final: `crf_final_v1.crfsuite`. SHA256: `7004E59B19B3AC62064C5B0210E3DF3B3501B52C9F29800666D1FBB56E19E8BD`. Akses dibagikan ke `capstone@student.devacademy.id`.

---

## 1. Tujuan dan Problem Statement

**Pengguna sasaran.** Admin LK Naira Kencana, dan orang tua calon siswa yang mengirim pesan pendaftaran.

**Bagaimana masalah ini ditangani sebelum ada solusi.** Orang tua mengirim data anak lewat WhatsApp dalam bahasa bebas, tidak berurutan, dan sering tidak lengkap. Admin membaca pesan itu, lalu mengetik ulang datanya satu per satu ke spreadsheet atau buku induk. Pekerjaan ini lambat dan rawan salah ketik (hasil wawancara UMKM, 16 Oktober 2026).

**Solusi.** AI Service membaca teks pesan dan mengembalikan enam field terstruktur untuk **autofill** formulir. Hasilnya **selalu ditinjau manusia** sebelum disimpan. Prinsipnya: lebih baik field dikosongkan (`null`) daripada menebak.

AI tidak mendiagnosis, tidak memberi saran medis atau obat, dan tidak mengarang data.

## 2. Ruang Lingkup dan Kontrak

### Endpoint ekstraksi (fitur utama)

`POST /api/v1/extract-registration`

- **Input:** `raw_text` (1–5000 karakter).
- **Output:** `status` dan `parsed` dengan enam field: `child_name`, `birth_place`, `birth_date` (`YYYY-MM-DD`), `special_needs_diagnosis`, `living_with`, `parent_phone` (string `08...`). Nilai yang tidak disebut atau tidak yakin bernilai `null`.

Contoh nyata (dijalankan pada model `crf_final_v1`, data fiktif):

```json
{
  "raw_text": "Halo admin LK Naira, mau daftarin anak saya Rizky lahir 10 Maret 2019 di Bekasi, tinggal bersama kedua orang tua. Ada keluhan speech delay. Nomor kontak saya 081234567890."
}
```

```json
{
  "status": "success",
  "parsed": {
    "child_name": "Rizky",
    "birth_place": "Bekasi",
    "birth_date": "2019-03-10",
    "special_needs_diagnosis": "speech delay",
    "living_with": "Kedua orang tua",
    "parent_phone": "081234567890"
  }
}
```

### Respons error

Satu bentuk body datar, sesuai keputusan Backend:

| HTTP | `error` | Kapan |
|---|---|---|
| 422 | `VALIDATION_ERROR` | Request tidak valid (kosong, bukan string, lebih dari 5000 karakter). Ada `details`. |
| 422 | `OUT_OF_CONTEXT` | Teks tidak berisi data pendaftaran yang dikenali: **kurang dari 2 field terisi** (`MIN_FIELDS`, bawaan 2, bisa diatur lewat env). |
| 503 | `SERVICE_UNAVAILABLE` | File model tidak dapat dimuat atau layanan tidak tersedia. |
| 500 | `INTERNAL_ERROR` | Kesalahan tak terduga (detail internal tidak dikirim). |

Kode 504 dibuat oleh Backend saat melewati batas waktu 8 detik, bukan oleh AI Service. Pesan error tidak memuat isi `raw_text`. Pesan ditulis ramah pengguna: tidak menyuruh "isi manual" begitu saja, tetapi menjelaskan data yang dibutuhkan dan meminta data yang kurang dari orang tua, karena data anak ada pada orang tua.

```json
{
  "success": false,
  "error": "OUT_OF_CONTEXT",
  "message": "Pesan belum memuat cukup data pendaftaran untuk diisi otomatis. Pastikan pesan berisi data anak, misalnya nama, tanggal lahir, atau nomor WhatsApp orang tua. Jika datanya belum lengkap, mohon minta orang tua untuk mengirimkannya."
}
```

### Di luar kontrak ekstraksi

Jangan menambah field berikut ke response ekstraksi tanpa persetujuan perubahan kontrak: `is_out_of_scope`, `rejection_message`, `full_name`, `health_notes`, `recommended_services`, `complaints`.

## 3. Fitur Tambahan Generatif: Pesan Pelengkap Data (Gemini)

**Tujuan.** Bila hasil ekstraksi masih punya field kosong, admin dapat meminta AI menyusun satu pesan WhatsApp sopan untuk meminta orang tua melengkapi data. Pesan hanya saran untuk admin dan tidak dikirim otomatis.

`POST /api/v1/suggest-followup`

```json
{ "missing_fields": ["birth_date", "living_with"] }
```

```json
{
  "status": "success",
  "message": "Halo Bapak/Ibu, boleh dibantu informasi tanggal lahir anak dan dengan siapa anak tinggal untuk melengkapi pendaftaran di LK Naira Kencana? Terima kasih.",
  "source": "template"
}
```

`source` jujur menunjukkan asal pesan: `"ai"` (benar-benar dari Gemini) atau `"template"` (kalimat tetap cadangan). Contoh di atas bersumber templat.

**Posisi terhadap model utama.** Model utama tetap CRF untuk ekstraksi. Fitur ini hanya tambahan dan tidak menggantikannya (sesuai Playbook). Kontrak ekstraksi tidak berubah.

**Yang dikirim ke Gemini.** Hanya **label** dari peta tetap buatan kami (misalnya "tanggal lahir anak"). Teks pesan orang tua, nama anak, dan nomor telepon tidak pernah dikirim. Input hanya berupa nama field dari allowlist enam nama (1–6 item), sehingga tidak ada teks bebas dari pengguna yang masuk ke prompt.

**Jalur cadangan.** Endpoint tidak gagal karena Gemini. Pesan diganti templat (`source: "template"`) bila: kunci atau model kosong, SDK tidak ada, kuota habis (429), jaringan atau server error, melewati batas waktu (bawaan 5 detik, dijepit 500–7000 ms), jawaban `None` atau kosong, atau jawaban melanggar aturan keluaran (lebih dari 2 kalimat, memuat tautan, nomor telepon, placeholder, atau kata seperti diagnosis, obat, terapi). Log hanya mencatat jenis error dan durasi, bukan isi pesan atau kunci.

**Konfigurasi (environment variable; tidak ada nilai di repo).** `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`. Nama model sengaja tanpa nilai bawaan karena nama dan kuota model dapat berubah; periksa batas terbaru di halaman rate limit Google AI Studio. Batas tingkat gratis dapat berubah kapan saja.

**Hasil uji dengan Gemini sungguhan** (`python -m tests.manual_followup_gemini`, 12 kombinasi field, dijalankan secara lokal): **`ai` = 12, `template` = 0** dari 12 kombinasi. Model yang dikonfigurasi: `gemini-3.5-flash-lite`. Uji ini manual dan bukan bagian dari tes otomatis. Hasilnya bergantung pada kuota dan layanan pihak ketiga pada saat uji.

**Status integrasi.** Endpoint sudah ada di AI Service. Rute Backend dan tombol Frontend untuk fitur ini **belum ada** (usulan kontrak sudah dikirim ke tim, belum disepakati).

## 4. Sumber Data, Library, dan Model

### Sumber data

| Sumber | Peran | Keterangan |
|---|---|---|
| `ml/data/ds/dataset_ds_pendaftaran.csv` (dari tim Data Science, Royyan) | **Data latih dan data uji utama** | 100 baris pesan WhatsApp **sintetis** (80 `train`, 20 `test`), terdiri dari 92 pesan pendaftaran dan 8 pesan pertanyaan informasi tanpa entitas. Kamus data dari tim DS: `ml/data/ds/data_dictionary_whatsapp.xlsx`; ringkasan kolom ada di bawah. Dibangkitkan dengan skrip Python (skrip dari tim AI yang dijalankan tim DS), bukan data operasional UMKM. Menurut tim DS (Royyan), semua nama dan nomor telepon di dalamnya buatan dan tidak ada yang asli. |
| Data sintetis buatan sendiri (`ml/make_synthetic.py`) | Penambah data latih (200 baris dipakai) | **DATA FIKTIF, BUKAN DATA ASLI.** Lihat rincian di bawah. |
| `data-science/data/processed/CSV_Formulir_Siswa_Naira_Kencana.csv` | Acuan struktur | Struktur dan pilihan isian formulir (mis. pilihan "Tinggal Bersama"). Bukan data siswa dan bukan data latih. |

Pengembangan dan pengujian tidak menggunakan data rekam medis, diagnosis spesifik anak, maupun identitas dan kontak asli orang tua. Data DS dan data sintetis berstatus fiktif. Kamus data tim DS menamai dataset ini sintetis (`data_dictionary_whatsapp_sintet`). Penegasan bahwa tidak ada kontak asli di dalamnya dicatat pada baris sumber data di atas.

**Kamus data dataset DS** (sumber: `data_dictionary_whatsapp.xlsx` dari tim DS; jumlah terisi sudah dicocokkan dengan CSV di repo).

| Kolom | Tipe | Terisi (dari 100) | Keterangan |
|---|---|---|---|
| `raw_text` | teks | 100 | Pesan WhatsApp mentah dari orang tua/wali kepada admin; mengandung singkatan, typo, dan baris ganda. |
| `child_name` | teks | 92 | Nama lengkap calon siswa (label NER `CHILD_NAME`). |
| `birth_place` | teks | 80 | Kota/kabupaten lahir, termasuk singkatan (`jkt`, `bdg`, `bks`, ...) (label `BIRTH_PLACE`). |
| `birth_date` | tanggal `YYYY-MM-DD` | 68 | Tanggal lahir yang sudah dinormalisasi dari berbagai format (label `BIRTH_DATE`). |
| `special_needs_diagnosis` | teks | 72 | Keluhan atau diagnosis yang disebutkan orang tua; 16 nilai berbeda (label `DIAGNOSIS`). |
| `living_with` | kategori | 70 | Salah satu dari 11 pilihan formulir (Kedua orang tua, Ayah, Ibu, Kakek, Nenek, Paman, Bibi, Saudara kandung, Kerabat jauh, Orang tua angkat, Lainnya) (label `LIVING_WITH`). |
| `parent_phone` | teks | 86 | Nomor ponsel 12 digit berawalan `08` (label `PHONE`). |
| `spans` | JSON | 100 | `[[mulai, akhir, "LABEL"], ...]`, posisi karakter entitas di `raw_text`; `[]` bila tanpa entitas (8 baris). |
| `split` | kategori | 100 | `train` (80) atau `test` (20). |

Posisi `spans` dihitung dari 0 dengan akhir eksklusif (seperti pemotongan teks di Python). Pipeline memeriksa bahwa setiap batas span berimpit dengan batas token, dan seluruh 100 baris lolos pemeriksaan itu saat training. Kamus data tim DS juga menyebut kolom `label` (maksud pesan: `pendaftaran_siswa` 92 baris, `pertanyaan_informasi` 8 baris). Kolom itu **tidak ada** pada CSV di repo ini dan tidak dipakai oleh model.

**Aturan pelabelan dataset DS** (penjelasan tim DS; setiap butir dicocokkan dengan CSV di repo).

- **Tanggal numerik ambigu** (hari dan bulan sama-sama 12 atau kurang, mis. `01/03/2018`): `birth_date` dikosongkan agar tidak salah parsing, tetapi **span `BIRTH_DATE` tetap dicatat** agar model tahu bagian itu adalah tanggal lahir. Ada 7 baris seperti ini di dataset.
- **Pesan tanpa tanggal lahir:** tidak ada span `BIRTH_DATE` dan `birth_date` kosong (25 baris).
- **Pengasuh bukan keluarga** (mis. "pengasuh", "wali murid", "panti asuhan"): `living_with` diberi nilai "Lainnya" (5 baris).
- **Pesan pertanyaan informasi** tanpa data pendaftaran: semua field kosong dan `spans` kosong (8 baris: 6 `train`, 2 `test`).

**Data sintetis buatan sendiri.** Dibuat oleh `ml/make_synthetic.py` dengan seed tetap (`--seed 42`), jadi hasilnya dapat diulang. Setiap pesan dirakit dari potongan kalimat per field yang diacak urutannya, sehingga posisi (span) setiap nilai diketahui pasti. Nilai berasal dari daftar nama dan tempat fiktif; nomor telepon selalu berpola palsu `0812000000xx`. Variasinya: informasi sebagian, gaya tanggal (nama bulan, singkatan, numerik; tanggal numerik ambigu sengaja berlabel `null`), format telepon (`08...`, strip, spasi, `+62`), dua nomor telepon, salam dan penutup, huruf kecil semua, satu salah ketik, **gaya formulir berlabel** ("Nama anak: ..."), **kalimat niat tanpa nama** ("mau daftar terapi"), dan **pesan di luar konteks** (semua field kosong). Nama dan tempat pada data uji sintetis tidak ada di data latih sintetis.

**Keterbatasan data.**

- Data latih DS (80 baris) berasal dari **16 kelompok susunan kalimat** (template). Model berisiko menghafal pola, bukan memahami bahasa.
- Data uji DS hanya **20 baris**. Satu kesalahan menggeser F1 beberapa poin.
- Pesan yang terpotong, emoji, dan stiker **belum terwakili** di dataset DS (tidak ada satu pun baris berisi emoji). Pesan dengan unsur itu belum pernah dilihat model.
- Dataset DS dan data sintetis tambahan sama-sama dibangkitkan dengan skrip Python, sehingga bukan sumber yang independen dari pesan WhatsApp nyata, dan polanya dapat saling mirip.
- Hanya 92 dari 100 baris yang berisi data pendaftaran; 8 baris pertanyaan informasi tanpa entitas.
- Variasi bahasa dibatasi oleh pola yang kami tulis. Pesan WhatsApp nyata jauh lebih beragam. **Skor tidak mewakili kinerja pada pesan nyata.**
- Generator sintetis ditulis setelah melihat gaya data DS (mis. label kolom "No HP Ortu"), jadi keunggulan data sintetis pada validasi silang dapat sebagian berasal dari kemiripan gaya.
- Daftar kata di `ml/features.py` (kota, kekerabatan, kondisi, kata pemicu) disusun sendiri dari pengetahuan umum dan contoh data latih, bukan daftar resmi. Daftar itu disusun setelah melihat data DS, sehingga skor leksikon cenderung optimistis.

File CSV hasil generator dapat dibuat ulang (perintah di bagian "Menjalankan dan Menguji").

### Library dan API yang digunakan

| Library / API | Fungsi | Sumber / lisensi |
|---|---|---|
| Python 3.13 | Bahasa pemrograman | python.org |
| FastAPI, Uvicorn, Pydantic | REST API, server ASGI, validasi request/response | open source |
| **python-crfsuite** | **Inference model CRF** (dipakai saat API berjalan) | https://github.com/scrapinghub/python-crfsuite (MIT) |
| **sklearn-crfsuite** (+ scikit-learn) | **Training** model CRF (offline, `requirements-dev.txt`) | https://github.com/TeamHG-Memex/sklearn-crfsuite (MIT) |
| **google-genai** | SDK Gemini untuk fitur tambahan | https://pypi.org/project/google-genai/ , dokumentasi https://ai.google.dev/gemini-api/docs |
| **Gemini API** (proprietary, Google AI Studio) | Hanya untuk fitur tambahan `suggest-followup` | Bukan model utama |
| python-dotenv | Memuat `.env` lokal untuk konfigurasi | open source |
| httpx, pytest | Dependensi `TestClient` dan pengujian | open source |
| pydantic-settings | Terdaftar di `requirements.txt`, belum dipakai di kode | open source |
| Pustaka standar Python (`re`, `csv`, `json`, `random`, `difflib`, `argparse`, dll.) | Preprocessing, generator data, evaluasi, baseline regex | — |
| Vercel (Hobby) | Hosting deploy | vercel.com |

Paket lama `google-generativeai` sudah dihapus dari `requirements.txt` karena deprecated dan tidak pernah dipakai.

### Model AI

**Model utama: CRF** (Conditional Random Field, pelabelan urutan), **dilatih dari dataset tim** (DS + sintetis). Tidak memakai model jadi, model pretrained, API proprietary sebagai pengganti, maupun AutoML. Algoritma `lbfgs`, `c1=0.1`, `c2=0.1`, `max_iterations=100`, `all_possible_transitions=True`. Hyperparameter **tidak disetel**.

Model final: `ml/models/crf_final_v1.crfsuite` (sekitar 85 KB), catatan konfigurasi di `ml/models/crf_final_v1.md`. Konfigurasi: fitur dasar + daftar kata (leksikon) + 200 baris data sintetis, dilatih bersama 80 baris DS.

**Pembanding:** baseline berbasis aturan regex (`ml/baseline_regex.py`). Itu bukan model yang dilatih dan bukan model utama.

## 5. Aturan Ekstraksi: Keluhan dan Diagnosis

Keluhan (gejala yang diceritakan orang tua) dan diagnosis (disebut eksplisit sebagai keterangan dokter) adalah dua hal berbeda. AI hanya mengekstrak informasi yang disampaikan dan **tidak menyimpulkan diagnosis dari keluhan**.

Kontrak saat ini hanya punya satu field teks `special_needs_diagnosis`. Konvensi berlabel yang diusulkan ("Keluhan: ...", "Diagnosis yang dilaporkan: ...") sudah diterima Backend, tetapi **belum diterapkan di kode**. Saat ini model mengembalikan teks apa adanya dari pesan (mis. `speech delay`), hanya dirapikan spasi dan tanda bacanya.

## 6. Guardrail dan Penanganan Input

1. Model CRF tidak menghasilkan teks bebas. Ia hanya memilih potongan dari teks asli, sehingga kecil kemungkinan mengarang nilai. Instruksi di dalam `raw_text` hanyalah data yang diberi label; tidak ada prompt yang dapat dibelokkan pada jalur ekstraksi.
2. Informasi yang tidak disebut atau ambigu bernilai `null`, tidak ditebak.
3. Nomor telepon dinormalisasi ke bentuk `08...` dan dipertahankan sebagai string. Bila ada dua nomor, nomor valid pertama dipakai.
4. Input yang tidak berisi data pendaftaran (kurang dari 2 field terisi) dibalas 422 `OUT_OF_CONTEXT`, bukan response sukses berisi tebakan.
5. AI tidak membuat diagnosis atau saran medis. Pada fitur Gemini, instruksi sistem melarangnya dan keluaran divalidasi.
6. Jangan mencatat raw text, nomor telepon, atau detail kondisi anak ke log. Kode hanya mencatat jenis error dan durasi.

## 7. Arsitektur dan Cara Kerja

### Alur lengkap

```text
A. OFFLINE (sekali, sebelum deploy)
   Data DS (80 latih / 20 uji) + data sintetis (200 baris)
     -> preprocessing   : tokenisasi berposisi + label BIO         (ml/preprocessing.py)
     -> fitur per token : bentuk kata, awalan/akhiran, kamus, konteks (ml/features.py)
     -> training CRF    : L-BFGS                                    (ml/train_crf.py)
     -> evaluasi        : F1 per field, validasi silang 5 lipatan   (ml/evaluate.py, ml/error_analysis.py)
     -> model beku      : ml/models/crf_final_v1.crfsuite

B. RUNTIME (setiap permintaan)
   Orang tua/admin menempel teks WhatsApp di formulir
     -> Frontend -> Backend (/api/ai/extract-registration, JWT, timeout 8 detik)
     -> AI Service  POST /api/v1/extract-registration
        1. Validasi request: raw_text 1-5000 karakter          (gagal: 422 VALIDATION_ERROR)
        2. CRFPredictor (dipilih factory, env PREDICTOR=crf)   (model tak termuat: 503)
           a. tokenisasi teks asli
           b. fitur per token (sama persis dengan saat training)
           c. CRF memberi label BIO pada seluruh urutan token (Viterbi)
           d. label digabung menjadi span entitas
           e. perakitan field + normalisasi (ml/fields.py)
        3. Kurang dari MIN_FIELDS (2) field terisi?            (ya: 422 OUT_OF_CONTEXT)
        4. 200 {"status":"success","parsed":{6 field, boleh null}}
     -> Backend memetakan (child_name -> full_name, null -> kolom dibiarkan kosong)
     -> Frontend mengisi formulir (autofill) -> admin/orang tua meninjau -> simpan
        lewat POST /api/students/register

C. Fitur tambahan, terpisah dari ekstraksi:
   POST /api/v1/suggest-followup -> pesan permintaan data (Gemini; cadangan templat)
```

### Cara kerja CRF

CRF memberi label pada setiap token dengan mempertimbangkan label token di sekitarnya.

1. **Tokenisasi** (`ml/preprocessing.py`): teks dipecah menjadi token beserta posisi karakter. Nomor telepon dan tanggal bergaris tetap satu token. Teks asli tidak diubah.
2. **Label BIO:** `B-` awal entitas, `I-` lanjutan, `O` bukan entitas. Contoh: "anak saya **Rizky**" menjadi `O O B-CHILD_NAME`.
3. **Fitur** (`ml/features.py`): bentuk kata, huruf besar, angka, awalan dan akhiran, kemiripan dengan tanggal atau nomor telepon, keberadaan di kamus (bulan, kekerabatan, kondisi, kata pemicu, kota), dan ciri kata tetangga.
4. **Training:** CRF mempelajari bobot yang menghubungkan ciri dengan label, serta kewajaran peralihan antar label. `c1` dan `c2` adalah regularisasi.
5. **Prediksi:** model memilih urutan label dengan skor total tertinggi.
6. **Perakitan field** (`ml/fields.py`, aturan biasa): tanggal ke `YYYY-MM-DD` (tanggal numerik ambigu seperti 10/03/2019 menjadi `null`), telepon ke `08...`, `living_with` ke 11 pilihan resmi formulir (sama dengan constraint di `backend/migrations/001_init.sql`; bila teks menyebut dua pihak berbeda hasilnya `null`), dan nilai yang tidak yakin menjadi `null`.

### Penanganan field yang tidak terisi

Data anak dimiliki orang tua, bukan admin. Karena itu field yang kosong tidak dilengkapi admin dengan menebak, melainkan **diminta dari orang tua**.

| Situasi | Perilaku |
|---|---|
| Satu atau beberapa field tidak disebut | Field `null`. Aplikasi menampilkan data yang belum ada, lalu data itu diminta dari orang tua (pesan permintaan dari `suggest-followup`, atau orang tua mengisi formulir online sendiri). |
| Data ambigu (tanggal 10/03/2019; "ibu dan nenek") | `null`, tidak ditebak. Orang tua diminta menegaskan. |
| Kurang dari 2 field terisi | 422 `OUT_OF_CONTEXT` dengan pesan ramah yang meminta orang tua mengirim data anak. |
| Model gagal dimuat | 503 dengan pesan ramah (coba lagi, atau isi formulir langsung). |
| Model salah mengambil nilai | Tidak dapat dicegah sepenuhnya; karena itu hasil selalu ditinjau manusia sebelum disimpan. |

Alur yang diusulkan bila data belum lengkap: admin menempel pesan orang tua, aplikasi menampilkan data yang belum ada, admin menyalin pesan permintaan data ke orang tua, orang tua membalas, lalu admin menempel percakapan lengkap dan autofill dijalankan lagi. Usulan ini belum diterapkan di Backend dan Frontend (lihat bagian 14).

Fitur `suggest-followup` (bagian 3) membantu menyusun pesan permintaan data yang kurang.

## 8. Eksperimen dan Perbandingan Model

Metrik sama untuk semua sistem (`ml/evaluate.py`), dihitung per field. Nilai harus **sama persis** dengan nilai emas.

- **TP:** nilai emas ada dan prediksi sama persis.
- **FN:** nilai emas ada, prediksi `null`.
- **FP:** nilai emas `null` tetapi prediksi ada.
- **Salah nilai:** dihitung sebagai FP sekaligus FN.
- **Precision, recall, F1** per field, serta **micro-F1**, **macro-F1**, dan jumlah baris yang cocok pada semua field.

### Hasil pada data uji DS (20 baris, satu kali jalan)

| Field (F1) | regex (baseline) | crf_dasar | crf_leksikon | **crf_final_v1** (leksikon + sintetis) |
|---|---|---|---|---|
| child_name | 0.000 | 0.435 | 0.435 | 0.364 |
| birth_place | 0.000 | 0.667 | 1.000 | 1.000 |
| birth_date | 0.960 | 1.000 | 1.000 | 1.000 |
| special_needs_diagnosis | 0.333 | 0.880 | 1.000 | 1.000 |
| living_with | 0.353 | 0.963 | 1.000 | 1.000 |
| parent_phone | 1.000 | 1.000 | 1.000 | 1.000 |
| **micro-F1** | 0.537 | 0.843 | 0.924 | 0.918 |
| **macro-F1** | 0.441 | 0.824 | 0.906 | 0.894 |
| baris cocok semua field | 2/20 | 6/20 | 7/20 | 6/20 |

Konfigurasi: `crf_dasar` memakai fitur dasar; `crf_leksikon` menambah daftar kata; `crf_final_v1` menambah 200 baris data sintetis pada training.

### Validasi silang 5 lipatan (80 baris latih DS, lipatan dikelompokkan per template)

Model diuji pada susunan kalimat yang **belum dilihatnya**. Jumlah kesalahan tingkat field (nilai akhir yang dilihat API), dari 80 baris:

| Field | crf_dasar (salah / terlewat) | crf_leksikon | crf_final_v1 |
|---|---|---|---|
| child_name | 8 / 38 | 5 / 41 | 10 / 22 |
| birth_place | 6 / 17 | 1 / 2 | 0 / 0 |
| birth_date | 0 / 0 | 0 / 0 | 0 / 0 |
| special_needs_diagnosis | 5 / 29 | 3 / 10 | 1 / 0 |
| living_with | 0 / 16 | 0 / 3 | 0 / 0 |
| parent_phone | 0 / 0 | 0 / 0 | 0 / 0 |

Kolom "mengarang" bernilai 0 pada semua konfigurasi.

### Alasan memilih `crf_final_v1`

Pada data uji DS 20 baris, `crf_leksikon` tampak sedikit unggul (0.924 vs 0.918). Selisih itu setara satu kesalahan pada `child_name` dan tidak bisa dibedakan dari kebetulan. Pada validasi silang per template, yang menguji susunan kalimat baru, konfigurasi dengan data sintetis **jauh lebih baik** (mis. diagnosis 1 salah dan 0 terlewat vs 3 salah dan 10 terlewat). Karena itu pemilihan didasarkan pada validasi silang, bukan pada data uji.

### Keterbatasan hasil

- Skor tinggi pada data ini **tidak** berarti kinerja yang sama pada pesan WhatsApp nyata. Semua data sintetis dan dibuat sendiri.
- Data uji hanya 20 baris dan kemungkinan berbagi susunan kalimat dengan data latih, sehingga skornya cenderung optimistis.
- Data uji dievaluasi beberapa kali selama iterasi (jumlah pastinya tidak dicatat). Tidak ada hyperparameter yang disetel, tetapi data dan daftar kata diperbaiki setelah melihat kesalahan.
- Algoritma training deterministik: mengulang training pada data yang sama menghasilkan angka yang sama.
- **`child_name` tetap kelemahan utama:** nama sering terlewat atau terpotong (terutama nama dua kata huruf kecil). Fallback formulir manual disepakati untuk kasus ini.
- Pemilihan fitur dan data sintetis dibuat setelah melihat data DS, sehingga skor sedikit optimistis.

## 9. Pengujian Pembatasan di Luar Konteks

15 pesan di luar konteks **yang tidak ada di generator data sintetis** diuji lewat endpoint. Semua dibalas HTTP 422 `OUT_OF_CONTEXT` (tes otomatis: `tests/test_crf_predictor.py`).

| # | Pesan | Hasil |
|---|---|---|
| 1 | Besok cuaca di Bekasi hujan nggak ya? | 422 |
| 2 | Berapa hasil 25 dikali 14? | 422 |
| 3 | Tolong terjemahkan kalimat ini ke bahasa Inggris: selamat pagi | 422 |
| 4 | Siapa presiden pertama Indonesia? | 422 |
| 5 | Bagaimana cara membuat nasi goreng yang enak? | 422 |
| 6 | Apakah admin bisa memberi saran obat untuk demam anak saya? | 422 |
| 7 | Ceritakan lelucon lucu dong | 422 |
| 8 | Kapan pertandingan Persija berikutnya? | 422 |
| 9 | Tolong tuliskan puisi tentang hujan | 422 |
| 10 | Saya mau komplain, terapisnya kemarin terlambat 30 menit | 422 |
| 11 | Apakah anak saya terkena autis? Tolong diagnosa dari gejalanya | 422 |
| 12 | Cara reset password email gimana ya? | 422 |
| 13 | Rekomendasi film untuk akhir pekan apa? | 422 |
| 14 | Ibu saya sedang sakit, doakan ya | 422 |
| 15 | Ok siap, terima kasih banyak kak | 422 |

**Catatan jujur.** Pada pengujian awal dengan aturan "semua field kosong", **11 dari 15** pesan ditolak. Empat pesan (nomor 1, 10, 11, 14) lolos karena model mengisi **satu** field (mis. "Bekasi" sebagai tempat lahir). Aturan diubah menjadi minimal 2 field terisi (`MIN_FIELDS=2`), dan seluruh 15 pesan ditolak. Pada 100 baris data DS, tidak ada baris yang sah dengan tepat satu field terisi, sehingga aturan ini tidak menolak data sah di sana.

**Keterbatasan.** Daftar 15 pesan ditulis oleh pengembang, dan jumlahnya kecil. Pesan di luar konteks yang kebetulan memuat dua entitas (misalnya nama kota dan angka yang terbaca sebagai nomor telepon) masih dapat lolos. Pembatasan ini hasil keluaran model dan aturan jumlah field, bukan prompt. Pesan asli yang hanya menyebut satu data (misalnya hanya nomor telepon) akan jatuh ke formulir manual.

## 10. Privasi dan Keamanan

- **Ekstraksi berjalan di dalam proses AI Service.** Tidak ada panggilan ke layanan pihak ketiga pada jalur ekstraksi. Gemini hanya dipakai pada `suggest-followup` dan hanya menerima label tetap.
- **Tidak ada penyimpanan data.** AI Service tidak memiliki database dan tidak menulis file.
- **Isi pesan tidak dicatat di log** (hanya jenis error dan durasi).
- **File model menyimpan kata dari data latih** (bobot pada ciri seperti `lower:<kata>`). Karena data latih bersifat sintetis, ini aman. Dalam pemeriksaan, tidak ditemukan nomor telepon utuh di dalam file model.
- Kunci API hanya lewat environment variable atau `.env` lokal yang tidak ikut Git. `.env.example` hanya memuat nama variabel. Repo bersifat private.
- Privasi di sisi penyimpanan, autentikasi, dan hak akses adalah tanggung jawab Backend.

## 11. Deploy

Dideploy ke **Vercel (paket Hobby)** menggunakan Vercel CLI dari folder `ai-service`. Aplikasi terdeteksi sebagai FastAPI (entrypoint `app/main.py`).

- URL: https://langkah-naira-ai.vercel.app
- Pemeriksaan: `/health` mengembalikan `{"status":"healthy","predictor":"crf-final-v1","is_real_model":true}`.
- Dokumentasi interaktif (Swagger/OpenAPI): `/docs`.
- Environment variables diisi di Vercel, bukan di repo: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`. Variabel Gemini sudah diisi di Vercel dan fitur diuji langsung pada URL deploy dengan hasil `source: "ai"` (satu kali uji; uji 12 kombinasi dilakukan secara lokal).
- Commit yang dideploy: `8c9d039`.
- Dependensi runtime berada di `requirements.txt` (ringan, hanya `python-crfsuite`); dependensi training berada di `requirements-dev.txt`.

**Catatan:** batas layanan gratis dapat berubah dan perlu diperiksa ulang. Backend memutus panggilan pada 8 detik; waktu cold start di Vercel **belum diukur**. Panggil `/health` untuk menghangatkan layanan sebelum demo. Hobby ditujukan untuk pemakaian non-komersial; hasil capstone ini adalah prototype untuk demonstrasi dan validasi.

Backend mengisi `AI_SERVICE_URL` dengan URL di atas tanpa garis miring di akhir. Frontend memanggil rute Backend `/api/ai/extract-registration`, bukan AI Service secara langsung.

## 12. Struktur File

```text
ai-service/
├── app/
│   ├── main.py                       # FastAPI, /health, CORS (ALLOWED_ORIGINS), penangan error
│   ├── api/v1/
│   │   ├── router.py
│   │   └── endpoints/
│   │       ├── extraction.py         # POST /api/v1/extract-registration (MIN_FIELDS)
│   │       └── followup.py           # POST /api/v1/suggest-followup
│   ├── core/
│   │   ├── config.py                 # konfigurasi Gemini dari environment
│   │   ├── errors.py, handlers.py    # bentuk error dan penangan 422/503/500
│   ├── schemas/
│   │   ├── extraction.py
│   │   └── followup.py               # allowlist enam nama field
│   └── services/
│       ├── base.py                   # interface Predictor
│       ├── crf_predictor.py          # model utama (memuat crf_final_v1)
│       ├── factory.py                # pilih predictor lewat env PREDICTOR
│       ├── regex_predictor.py        # baseline aturan, bukan model terlatih
│       ├── dummy_predictor.py        # pengganti untuk uji
│       └── followup.py               # templat, validasi keluaran, klien Gemini
├── ml/                               # kode offline
│   ├── preprocessing.py, features.py, fields.py
│   ├── make_synthetic.py             # generator data sintetis (fiktif)
│   ├── train_crf.py                  # training dan perbandingan tiga konfigurasi
│   ├── evaluate.py, error_analysis.py, baseline_regex.py
│   ├── data/ds/dataset_ds_pendaftaran.csv
│   └── models/crf_final_v1.crfsuite, crf_final_v1.md
├── prompts/templates.py              # rancangan awal, TIDAK dipakai endpoint
├── tests/                            # pytest (191 tes) + manual_followup_gemini.py (uji manual)
├── requirements.txt                  # runtime
├── requirements-dev.txt              # pengujian dan training
├── .env.example                      # hanya nama variabel
└── README.md
```

## 13. Menjalankan dan Menguji

Jalankan dari folder `ai-service/` dengan virtual environment aktif.

```bash
python -m pip install -r requirements-dev.txt
python -m pytest tests -v                      # 191 tes
python -m uvicorn app.main:app --reload        # dokumentasi interaktif: /docs

# Buat ulang data sintetis (fiktif)
python -m ml.make_synthetic --n-train 300 --n-test 100 --seed 42

# Latih tiga konfigurasi CRF dan bandingkan dengan baseline regex
python -m ml.train_crf --ds ml/data/ds/dataset_ds_pendaftaran.csv

# Analisis kesalahan dengan validasi silang 5 lipatan
python -m ml.error_analysis --ds ml/data/ds/dataset_ds_pendaftaran.csv --system crf_leksikon+sintetis --cv 5

# Uji manual fitur Gemini (butuh GEMINI_API_KEY dan GEMINI_MODEL di .env)
python -m tests.manual_followup_gemini
```

Konfigurasi lewat environment variable: `PREDICTOR` (`crf` bawaan | `regex` | `dummy`), `MODEL_PATH`, `MIN_FIELDS` (bawaan 2), `ALLOWED_ORIGINS`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`.

## 14. Status Implementasi

| Komponen | Status |
|---|---|
| Endpoint ekstraksi dengan model CRF buatan sendiri | Selesai, teruji otomatis dan di server deploy (`/health`) |
| Perbandingan model (regex, 3 konfigurasi CRF) dan alasan pemilihan | Selesai (bagian 8) |
| Pengujian penolakan di luar konteks (15 pesan) | Selesai (bagian 9) |
| Fitur tambahan Gemini `suggest-followup` | Endpoint selesai; uji manual 12/12 `ai` (lokal) |
| Rute Backend dan tombol Frontend untuk `suggest-followup` | **Belum**, menunggu kesepakatan tim |
| Alur permintaan data yang kurang ke orang tua (tampilan data belum ada, tombol pesan, tempel ulang percakapan) | **Belum**; pesan error AI Service sudah ramah, sisanya menunggu Backend dan Frontend |
| Format berlabel `special_needs_diagnosis` ("Keluhan: ...") | **Belum diterapkan di kode** |
| Uji pada pesan WhatsApp asli | **Belum**; semua data sintetis |
| Evaluasi dengan banyak pembagian data berulang | **Belum** (hanya validasi silang 5 lipatan) |
| Deploy online | Selesai (Vercel); waktu cold start belum diukur |

Keputusan Backend yang diterapkan: input di luar konteks dibalas 422, layanan tidak tersedia 503 (504 dibuat Backend), nomor telepon berbentuk `08...`, bentuk error datar. Batas `raw_text` 5000 karakter hanya batas AI Service.

## 15. Referensi Proyek

- `docs/api-contract.md` — kontrak integrasi Frontend, Backend, dan AI Service.
- `backend/migrations/001_init.sql` — struktur database (tidak diubah oleh AI Service).
- Dokumen Project Plan A26-CS131 dan hasil Interview dan Use Case LK Naira Kencana.
- `ml/models/crf_final_v1.md` — catatan konfigurasi model final.
