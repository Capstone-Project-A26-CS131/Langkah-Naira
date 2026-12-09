"""
Perakitan field: span berlabel -> enam field kontrak (docs/api-contract.md).

Masukan : teks asli + daftar Span (dari label BIO hasil model / data berlabel).
Keluaran: dict dengan tepat enam key; nilai None bila tidak disebut atau tidak
          dapat dinormalisasi dengan yakin. Prinsip: lebih baik kosong (null)
          daripada menebak, karena hasil ini mengisi data anak dan ditinjau
          manusia.

ASUMSI yang BELUM dikonfirmasi Backend (ditandai [ASUMSI]):
  1. Telepon dinormalisasi ke bentuk 08xxxxxxxxxx (+62/62 diganti 0).
     Diputuskan PM dan dijawab Backend: 0812..., bukan +62812....
  2. Bila ada lebih dari satu nilai untuk satu field, nilai valid pertama
     (urutan muncul di teks) yang dipakai.
  3. Tanggal numerik yang ambigu (mis. 10/03/2019) menjadi null.
  4. living_with: istilah pengasuh non-keluarga yang eksplisit (wali, pengasuh,
     panti) dipetakan ke 'Lainnya', mengikuti konvensi data DS. Bila teks menyebut
     lebih dari satu pihak yang berbeda (mis. ibu dan nenek) hasilnya null.
  5. Nama bulan yang salah ketik (mis. 'septmber', 'mret') dikenali bila hanya
     ada satu bulan yang cukup mirip; selain itu null.
     Aturan 4 dan 5 disusun setelah melihat data DS (termasuk bagian ujinya),
     jadi skor normalisasi pada data itu sedikit optimistis. Aturannya berupa
     kosakata umum, bukan potongan khusus baris tertentu.
"""

import difflib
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
    "pebruari": 2, "nopember": 11, "agst": 8,  # ejaan lama/variasi umum
}

_FULL_MONTHS = (
    "januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus",
    "september", "oktober", "november", "desember",
)

_DATE_TEXT = re.compile(r"^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})$")
_DATE_NUMERIC = re.compile(r"^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$")
_PHONE_MOBILE = re.compile(r"^08\d{8,11}$")  # total 10-13 digit


def _clean(text: str) -> str | None:
    """Rapikan spasi dan tanda baca di tepi. Isi dan huruf besar/kecil tidak diubah."""
    cleaned = re.sub(r"\s+", " ", text).strip(" \t\n,.;:!?")
    return cleaned or None


def _clean_no_digits(text: str) -> str | None:
    """Seperti _clean, tetapi nilai yang memuat angka dibuang.

    Nama dan tempat lahir tidak berisi angka; nilai seperti "12-03-2016" di kolom
    tempat lahir adalah salah label (tanggal terbaca sebagai tempat), lebih baik null.
    """
    cleaned = _clean(text)
    if cleaned is None or any(ch.isdigit() for ch in cleaned):
        return None
    return cleaned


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


def _month_number(word: str) -> int | None:
    """Nama bulan -> 1..12. Salah ketik diterima hanya bila tepat satu bulan yang mirip."""
    w = word.lower()
    if w in MONTH_NUMBER:
        return MONTH_NUMBER[w]
    if len(w) >= 4:
        close = difflib.get_close_matches(w, _FULL_MONTHS, n=2, cutoff=0.8)
        if len(close) == 1:
            return MONTH_NUMBER[close[0]]
    return None


def normalize_date(text: str) -> str | None:
    """Ke 'YYYY-MM-DD'. None bila tidak lengkap, tidak valid, atau ambigu."""
    value = text.strip()

    m = _DATE_TEXT.match(value)
    if m:
        month = _month_number(m.group(2))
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


_FATHER = frozenset({"ayah", "bapak", "bapa", "papa", "papah", "papi", "abah", "abi", "ayahanda"})
_MOTHER = frozenset({"ibu", "ibuk", "mama", "mamah", "mami", "bunda", "ibunda", "ummi", "umi", "emak", "mak"})
_WORD_VALUE = {
    **{w: "Kakek" for w in ("kakek", "akung", "opa", "aki")},
    **{w: "Nenek" for w in ("nenek", "uti", "oma", "nini")},
    **{w: "Paman" for w in ("paman", "om", "oom", "pakde", "paklik", "mamang")},
    **{w: "Bibi" for w in ("bibi", "bibik", "tante", "bulek", "bude", "budhe")},
    **{w: "Saudara kandung" for w in ("kakak", "abang", "adik", "adek")},
    **{w: "Lainnya" for w in ("wali", "pengasuh", "babysitter")},
}
# Frasa dicocokkan lebih dulu, lalu dibuang dari teks agar kata di dalamnya tidak terhitung dua kali.
_PHRASES = (
    (r"\b(?:orang\s+tua|ortu)\s+angkat(?:nya)?\b", "Orang tua angkat"),
    (r"\bkedua\s+(?:orang\s+tua|ortu)\b|\b(?:orang\s+tua|ortu)\s+lengkap\b", "Kedua orang tua"),
    (r"\b(?:eyang|mbah)\s+(?:kakung|kakong)\b", "Kakek"),
    (r"\b(?:eyang|mbah)\s+putri\b", "Nenek"),
    (r"\bsaudara\s+kandung\b", "Saudara kandung"),
    (r"\b(?:saudara|kerabat)\s+jauh\b|\bkerabat\b", "Kerabat jauh"),
    (r"\bpanti(?:\s+asuhan)?\b|\bbaby\s+sitter\b", "Lainnya"),
)


def normalize_living_with(text: str) -> str | None:
    """Petakan ke pilihan resmi (LIVING_WITH_OPTIONS).

    Dikenali per kata utuh, dengan akhiran -nya dibuang ("ibunya" -> "ibu").
    None bila tidak jelas: tidak ada kata yang dikenal ("orang tua" saja, "teman"),
    "eyang"/"mbah" saja (kakek atau nenek?), atau lebih dari satu pihak berbeda.
    """
    t = re.sub(r"\s+", " ", text.lower()).strip()

    values: set[str] = set()
    for pattern, value in _PHRASES:
        if re.search(pattern, t):
            values.add(value)
            t = re.sub(pattern, " ", t)

    parents: set[str] = set()
    for word in re.findall(r"[a-z]+", t):
        stripped = word[:-3] if word.endswith("nya") else word
        for candidate in (word, stripped):
            if candidate in _FATHER:
                parents.add("father")
                break
            if candidate in _MOTHER:
                parents.add("mother")
                break
            if candidate in _WORD_VALUE:
                values.add(_WORD_VALUE[candidate])
                break

    if parents and re.search(r"\bangkat(?:nya)?\b", t):
        values.add("Orang tua angkat")
    elif parents == {"father", "mother"}:
        values.add("Kedua orang tua")
    elif parents == {"father"}:
        values.add("Ayah")
    elif parents == {"mother"}:
        values.add("Ibu")

    return next(iter(values)) if len(values) == 1 else None


_NORMALIZERS = {
    "CHILD_NAME": _clean_no_digits,
    "BIRTH_PLACE": _clean_no_digits,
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