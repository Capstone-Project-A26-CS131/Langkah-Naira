"""Export Data Science processed datasets & KPI summary into frontend/src/data/syntheticDataset.json."""

import csv
import json
import os
from collections import Counter

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PROCESSED_DIR = os.path.join(BASE_DIR, "data-science", "data", "processed")
OUTPUT_JSON = os.path.join(BASE_DIR, "frontend", "src", "data", "syntheticDataset.json")


def read_csv_rows(filename):
    path = os.path.join(PROCESSED_DIR, filename)
    with open(path, "r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def read_json(filename):
    path = os.path.join(PROCESSED_DIR, filename)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def clean_str(val):
    text = str(val or "").strip()
    return "" if text in {"-", "nan", "None", "null"} else text


def parse_bool(val):
    return str(val or "").strip().lower() in {"true", "1", "yes"}


def main():
    raw_karyawan = {
        clean_str(row.get("nip")): row
        for row in read_csv_rows("CSV_Dataset_Karyawan_Update.csv")
    }
    terapis_clean = read_csv_rows("dim_terapis_clean.csv")
    ruangan_clean = read_csv_rows("dim_ruangan_clean.csv")
    siswa_raw = {
        clean_str(row.get("nis")): row
        for row in read_csv_rows("CSV_Dataset_Siswa_Update.csv")
    }
    siswa_clean = read_csv_rows("dim_siswa_clean.csv")
    jadwal_master = read_csv_rows("CSV_Dataset_Master_Data_Jadwal_Terapi.csv")
    fact_sesi = read_csv_rows("fact_sesi_terapi_clean.csv")
    kpi_summary = read_json("kpi_summary_langkah_naira.json")

    rooms = []
    room_by_service = {}
    for row in ruangan_clean:
        room_obj = {
            "ruangan_id": clean_str(row.get("ruangan_id")),
            "name": clean_str(row.get("nama_ruangan")),
            "service": clean_str(row.get("jenis_layanan_utama")),
            "capacity": int(row.get("kapasitas_anak") or 1),
        }
        rooms.append(room_obj)
        room_by_service[room_obj["service"]] = room_obj["name"]

    utilization_by_id = {
        item.get("terapis_id"): item.get("utilisasi_hari_tugas_pct", 0.0)
        for item in kpi_summary.get("bq2_utilisasi_praktisi", {}).get("praktisi_tertinggi", [])
    }

    employees = []
    for idx, row in enumerate(terapis_clean, start=1):
        nip = clean_str(row.get("nip"))
        extra = raw_karyawan.get(nip, {})
        terapis_id = clean_str(row.get("terapis_id"))
        jabatan = clean_str(row.get("jabatan"))
        specialty = clean_str(row.get("spesialisasi_layanan"))
        is_practitioner = parse_bool(row.get("is_praktisi_terapi"))
        can_book_therapy = jabatan.lower() == "guru"
        daily_capacity = int(row.get("kapasitas_sesi_harian") or 0)
        utilization_pct = float(utilization_by_id.get(terapis_id, 0.0) or 0.0)

        employees.append(
            {
                "no": idx,
                "terapis_id": terapis_id,
                "nip": nip,
                "name": clean_str(row.get("nama_lengkap")),
                "nickname": clean_str(row.get("nama_panggilan")),
                "gender": clean_str(extra.get("jenis_kelamin")),
                "ttl": clean_str(extra.get("tempat_tanggal_lahir")),
                "phone": clean_str(extra.get("nomor_hp")),
                "email": clean_str(extra.get("alamat_email")),
                "education": clean_str(row.get("pendidikan_terakhir")),
                "joined_at": clean_str(row.get("tanggal_bergabung")),
                "role": jabatan,
                "specialty": specialty,
                "room": room_by_service.get(specialty, "Ruang Terapi & Kelas Pendamping" if is_practitioner else ""),
                "daily_capacity": daily_capacity,
                "weekly_capacity": daily_capacity * 3 if can_book_therapy else 0,
                "utilization_pct": utilization_pct,
                "is_practitioner": is_practitioner,
                "can_teach": can_book_therapy,
            }
        )

    teachers = [e for e in employees if e["can_teach"]]

    students = []
    for idx, row in enumerate(siswa_clean, start=1):
        nis = clean_str(row.get("nis"))
        extra = siswa_raw.get(nis, {})
        students.append(
            {
                "no": idx,
                "siswa_id": clean_str(row.get("siswa_id")),
                "nis": nis,
                "name": clean_str(row.get("nama_siswa")),
                "age": int(float(row.get("usia_tahun") or 0)),
                "diagnosis": clean_str(row.get("diagnosa_raw")),
                "category": clean_str(row.get("kategori_kebutuhan")),
                "ttl": clean_str(extra.get("ttl")),
                "father_name": clean_str(extra.get("nama_ayah")),
                "mother_name": clean_str(extra.get("nama_ibu")),
                "address": clean_str(extra.get("alamat")),
                "registered_year": int(row.get("tahun_daftar") or 2026),
                "registered_period": clean_str(row.get("periode_daftar")),
                "legacy_channel": clean_str(row.get("kanal_daftar_lama")),
                "manual_minutes": float(row.get("durasi_input_manual_menit") or 0.0),
                "saved_minutes": float(row.get("potensi_hemat_menit") or 0.0),
            }
        )

    schedules = []
    for row in jadwal_master:
        schedules.append(
            {
                "no": int(row.get("no") or len(schedules) + 1),
                "service": clean_str(row.get("jenis_terapi")),
                "day_week": clean_str(row.get("hari_pekan")),
                "time": clean_str(row.get("waktu")),
                "start_time": clean_str(row.get("jam_mulai")),
                "end_time": clean_str(row.get("jam_selesai")),
                "duration_min": int(row.get("durasi_menit") or 45),
                "nickname": clean_str(row.get("nama_panggilan")),
                "nis": clean_str(row.get("nis_referensi")),
                "student_name": clean_str(row.get("nama_lengkap_siswa")),
                "diagnosis": clean_str(row.get("diagnosa")),
            }
        )

    fact_service_counts = Counter(clean_str(r.get("jenis_terapi")) for r in fact_sesi)
    master_service_counts = Counter(s["service"] for s in schedules)
    student_session_counts = Counter(clean_str(r.get("nis_referensi")) for r in fact_sesi)
    practitioner_session_counts = Counter(clean_str(r.get("terapis_id")) for r in fact_sesi)

    payload = {
        "source": "data-science/data/processed",
        "academic_year": "TA Ganjil 2026/2027",
        "analysis_period": kpi_summary.get("periode_analisis", "12 Pekan Operasional (Agustus - Oktober 2026)"),
        "employees": employees,
        "teachers": teachers,
        "rooms": rooms,
        "employees_total": len(employees),
        "students": students,
        "schedules": schedules,
        "kpi_summary": kpi_summary,
        "summary": {
            "total_students": len(students),
            "total_employees": len(employees),
            "total_practitioners": sum(1 for e in employees if e["is_practitioner"]),
            "total_teachers": len(teachers),
            "total_master_sessions": len(schedules),
            "total_scheduled_sessions": len(fact_sesi),
            "service_counts": dict(fact_service_counts),
            "master_service_counts": dict(master_service_counts),
            "student_session_counts": dict(student_session_counts),
            "practitioner_session_counts": dict(practitioner_session_counts),
        },
    }

    os.makedirs(os.path.dirname(OUTPUT_JSON), exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(
        f"Exported {len(employees)} employees ({len(teachers)} teachers), "
        f"{len(rooms)} rooms, {len(students)} students, "
        f"{len(schedules)} master schedules, {len(fact_sesi)} fact sessions -> {OUTPUT_JSON}"
    )


if __name__ == "__main__":
    main()
