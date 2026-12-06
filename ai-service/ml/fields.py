"""
Perakitan field: span berlabel -> enam field kontrak (docs/api-contract.md).

Masukan : teks asli + daftar Span (dari label BIO hasil model / data berlabel).
Keluaran: dict dengan tepat enam key; nilai None bila tidak disebut atau tidak
          dapat dinormalisasi dengan yakin. Prinsip: lebih baik kosong (null)
          daripada menebak, karena hasil ini mengisi data anak dan ditinjau
          manusia.

ASUMSI yang BELUM dikonfirmasi Backend (ditandai [ASUMSI]):
  1. Telepon dinormalisasi ke bentuk 08xxxxxxxxxx (+62/62 diganti 0).
  2. Bila ada lebih dari satu nilai untuk satu field, nilai valid pertama
     (urutan muncul di teks) yang dipakai.
  3. Tanggal numerik yang ambigu (mis. 10/03/2019) menjadi null.
"""

import re
from datetime import date

from ml.preprocessing import Span

# [ASUMSI 3] Ubah ke True bila Backend/UMKM memutuskan format hari-bulan-tahun
# selalu dipakai. Default False = lebih hati-hati, tidak menebak.
ASSUME_DAY_FIRST = False

LABEL_TO_FIELD = {
    "CHILD_NAME": "child_name",
    "BIRTH_PLACE": "birth_place",
    "BIRTH_DATE": "birth_date",
    "DIAGNOSIS": "special_needs_diagnosis",
    "LIVING_WITH": "living_with",
    "PHONE": "parent_phone",
}

# Pilihan resmi "Tinggal Bersama". Sama dengan CHECK constraint kolom
# students.living_with di backend/migrations/001_init.sql: nilai di luar daftar
# ini akan ditolak database.
LIVING_WITH_OPTIONS = (
    "Kedua orang tua", "Ayah", "Ibu", "Paman", "Bibi", "Kakek", "Nenek",
    "Saudara kandung", "Kerabat jauh", "Orang tua angkat", "Lainnya",
)

MONTH_NUMBER = {
    "januari": 1, "jan": 1, "februari": 2, "feb": 2, "maret": 3, "mar": 3,
    "april": 4, "apr": 4, "mei": 5, "juni": 6, "jun": 6, "juli": 7, "jul": 7,
    "agustus": 8, "agu": 8, "agt": 8, "ags": 8, "agust": 8,
    "september": 9, "sep": 9, "sept": 9, "oktober": 10, "okt": 10,
    "november": 11, "nov": 11, "desember": 12, "des": 12,
}

_DATE_TEXT = re.compile(r"^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})$")
_DATE_NUMERIC = re.compile(r"^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$")
_PHONE_MOBILE = re.compile(r"^08\d{8,11}$")  # total 10-13 digit


def _clean(text: str) -> str | None:
    """Rapikan spasi dan tanda baca di tepi. Isi dan huruf besar/kecil tidak diubah."""
    cleaned = re.sub(r"\s+", " ", text).strip(" \t\n,.;:!?")
    return cleaned or None


def normalize_phone(text: str) -> str | None:
    """[ASUMSI 1] '+62 812-0000-0012' / '62812...' / '0812 0000 0012' -> '081200000012'."""
    compact = re.sub(r"[\s().-]", "", text)
    if compact.startswith("+62"):
        compact = "0" + compact[3:]
    elif compact.startswith("62"):
        compact = "0" + compact[2:]
    if compact.isdigit() and _PHONE_MOBILE.match(compact):
        return compact
    return None


def _safe_date(year: int, month: int, day: int) -> str | None:
    try:
        return date(year, month, day).isoformat()
    except ValueError:  # mis. 31 Februari
        return None


def normalize_date(text: str) -> str | None:
    """Ke 'YYYY-MM-DD'. None bila tidak lengkap, tidak valid, atau ambigu."""
    value = text.strip()

    m = _DATE_TEXT.match(value)
    if m:
        month = MONTH_NUMBER.get(m.group(2).lower())
        if month is None:
            return None
        return _safe_date(int(m.group(3)), month, int(m.group(1)))

    m = _DATE_NUMERIC.match(value)
    if m:
        first, second, year = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if first > 12 and second <= 12:
            return _safe_date(year, second, first)  # pasti hari-bulan
        if first <= 12 and second > 12:
            return _safe_date(year, first, second)  # pasti bulan-hari
        if first == second or ASSUME_DAY_FIRST:
            return _safe_date(year, second, first)
        return None  # ambigu: bisa hari-bulan atau bulan-hari

    return None


def normalize_living_with(text: str) -> str | None:
    """Petakan ke pilihan resmi. None bila tidak jelas (tidak dipaksa jadi 'Lainnya')."""
    t = re.sub(r"\s+", " ", text.lower()).strip()

    if "orang tua angkat" in t or "ortu angkat" in t:
        return "Orang tua angkat"
    if "kedua orang tua" in t or "kedua ortu" in t:
        return "Kedua orang tua"

    has_father = bool(re.search(r"\b(ayah|bapak|papa|abah)\b", t))
    has_mother = bool(re.search(r"\b(ibu|mama|bunda|ummi|umi)\b", t))
    if has_father and has_mother:
        return "Kedua orang tua"
    if has_father:
        return "Ayah"
    if has_mother:
        return "Ibu"

    if re.search(r"\b(paman|om)\b", t):
        return "Paman"
    if re.search(r"\b(bibi|tante)\b", t):
        return "Bibi"
    if "kakek" in t:
        return "Kakek"
    if "nenek" in t:
        return "Nenek"
    if "saudara kandung" in t or re.search(r"\b(kakak|adik)\b", t):
        return "Saudara kandung"
    if "kerabat" in t:
        return "Kerabat jauh"
    # "orang tua" saja sengaja tidak dipetakan: belum jelas satu atau dua orang.
    return None


_NORMALIZERS = {
    "CHILD_NAME": _clean,
    "BIRTH_PLACE": _clean,
    "DIAGNOSIS": _clean,  # format label "Keluhan:/Diagnosis ..." belum diputuskan
    "BIRTH_DATE": lambda s: normalize_date(_clean(s) or ""),
    "LIVING_WITH": normalize_living_with,
    "PHONE": normalize_phone,
}


def assemble_fields(text: str, spans: list[Span]) -> dict[str, str | None]:
    """Gabungkan span menjadi enam field kontrak.

    [ASUMSI 2] Untuk tiap field dipakai nilai valid pertama menurut urutan
    muncul di teks; span yang gagal dinormalisasi dilewati.
    """
    result: dict[str, str | None] = {field: None for field in LABEL_TO_FIELD.values()}

    for span in sorted(spans, key=lambda s: s.start):
        field = LABEL_TO_FIELD.get(span.label)
        if field is None or result[field] is not None:
            continue
        result[field] = _NORMALIZERS[span.label](text[span.start:span.end])

    return result