"""Export Data Science synthetic Excel datasets into frontend/src/data/syntheticDataset.json."""

import json
import os
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter


BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SYNTHETIC_DIR = os.path.join(BASE_DIR, "data-science", "data", "synthetic")
OUTPUT_JSON = os.path.join(BASE_DIR, "frontend", "src", "data", "syntheticDataset.json")


def read_xlsx(path):
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    rns = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall(ns + "si"):
                shared.append("".join(t.text or "" for t in si.iter(ns + "t")))

        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rmap = {r.attrib["Id"]: r.attrib["Target"] for r in rels}
        out = {}
        for sh in wb.iter(ns + "sheet"):
            name = sh.attrib["name"]
            rid = sh.attrib[rns + "id"]
            target = "xl/" + rmap[rid].lstrip("/")
            if target.startswith("xl/xl/"):
                target = target[3:]
            ws = ET.fromstring(z.read(target))
            rows = []
            for row in ws.iter(ns + "row"):
                vals = []
                for c in row.findall(ns + "c"):
                    t = c.attrib.get("t")
                    v = c.find(ns + "v")
                    if v is None:
                        is_el = c.find(ns + "is")
                        vals.append(
                            "".join(x.text or "" for x in is_el.iter(ns + "t"))
                            if is_el is not None
                            else ""
                        )
                    elif t == "s":
                        vals.append(shared[int(v.text)])
                    else:
                        vals.append(v.text)
                if any(str(x).strip() for x in vals):
                    rows.append(vals)
            out[name] = rows
        return out


def title_case_if_lower(text):
    value = str(text or "").strip()
    if not value:
        return ""
    if value[0].islower():
        return value[0].upper() + value[1:]
    return value


def main():
    karyawan_sheets = read_xlsx(os.path.join(SYNTHETIC_DIR, "Dataset_Karyawan.xlsx"))
    karyawan_rows = next(iter(karyawan_sheets.values()))
    employees = []
    for row in karyawan_rows[2:]:
        if len(row) < 14 or not str(row[0]).strip().isdigit():
            continue
        employees.append(
            {
                "no": int(row[0]),
                "nip": str(row[1]).strip(),
                "name": title_case_if_lower(row[2]),
                "nickname": str(row[3]).strip(),
                "gender": str(row[4]).strip(),
                "ttl": str(row[5]).strip(),
                "phone": str(row[9]).strip(),
                "email": str(row[10]).strip(),
                "education": str(row[11]).strip(),
                "joined_at": str(row[12]).strip(),
                "role": str(row[13]).strip(),
            }
        )

    allowed_therapist_roles = {"guru", "wakasek", "wakil kepala sekolah"}
    teachers = [e for e in employees if e["role"].lower() in allowed_therapist_roles]

    siswa_sheets = read_xlsx(os.path.join(SYNTHETIC_DIR, "Dataset_Siswa.xlsx"))
    siswa_rows = siswa_sheets["Data Siswa"]
    students = []
    for row in siswa_rows[2:]:
        if len(row) < 8 or not str(row[0]).strip().isdigit():
            continue
        students.append(
            {
                "no": int(row[0]),
                "nis": str(row[1]).strip(),
                "name": str(row[2]).strip(),
                "diagnosis": str(row[3]).strip(),
                "ttl": str(row[4]).strip(),
                "father_name": str(row[5]).strip(),
                "mother_name": str(row[6]).strip(),
                "address": str(row[7]).strip(),
            }
        )

    jadwal_sheets = read_xlsx(
        os.path.join(SYNTHETIC_DIR, "Dataset_Jadwal_Kegiatan_TAGANJIL_2026_2027.xlsx")
    )
    jadwal_rows = jadwal_sheets["Data Jadwal Terapi"]
    schedules = []
    for row in jadwal_rows[3:]:
        if len(row) < 11 or not str(row[0]).strip().isdigit():
            continue
        schedules.append(
            {
                "no": int(row[0]),
                "service": str(row[1]).strip(),
                "day_week": str(row[2]).strip(),
                "time": str(row[3]).strip(),
                "start_time": str(row[4]).strip(),
                "end_time": str(row[5]).strip(),
                "duration_min": int(row[6]) if str(row[6]).strip().isdigit() else 45,
                "nickname": str(row[7]).strip(),
                "nis": str(row[8]).strip(),
                "student_name": str(row[9]).strip(),
                "diagnosis": str(row[10]).strip(),
            }
        )

    service_counts = Counter(s["service"] for s in schedules)
    student_session_counts = Counter(s["nis"] for s in schedules)

    payload = {
        "source": "data-science/data/synthetic",
        "academic_year": "TA Ganjil 2026/2027",
        "employees": employees,
        "teachers": teachers,
        "employees_total": len(employees),
        "students": students,
        "schedules": schedules,
        "summary": {
            "total_students": len(students),
            "total_employees": len(employees),
            "total_teachers": len(teachers),
            "total_scheduled_sessions": len(schedules),
            "service_counts": dict(service_counts),
            "student_session_counts": dict(student_session_counts),
        },
    }

    os.makedirs(os.path.dirname(OUTPUT_JSON), exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(
        f"Exported {len(teachers)} teachers, {len(students)} students, "
        f"{len(schedules)} schedule rows -> {OUTPUT_JSON}"
    )


if __name__ == "__main__":
    main()
