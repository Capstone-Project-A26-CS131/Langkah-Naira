"""
BASELINE berbasis aturan (regex) untuk ekstraksi pendaftaran.

BUKAN model yang dilatih dari data, dan bukan model utama. Fungsinya hanya
sebagai pembanding yang adil bagi model CRF (poin 6 Main Quest): baseline dan
CRF memakai tahap perakitan field yang SAMA (ml/fields.py); bedanya hanya cara
menemukan posisi nilai di teks (aturan tangan vs hasil belajar).

Cara menulis aturan (agar perbandingan tidak curang):
  - Pemicu kata ("anak saya", "lahir di", "tinggal bersama", dst.) ditulis
    dari bahasa sehari-hari dan susunan kalimat TRAIN generator saja.
  - Susunan kalimat khusus test TIDAK dimasukkan, sebab pembuat aturan tidak
    boleh "mengintip" frasa yang belum pernah dilihat sistem.
  - Daftar kondisi ditulis tangan dari istilah umum (Project Plan, contoh
    kontrak), bukan disalin dari kolam diagnosis generator.

Kelemahan yang disengaja tidak ditutupi (CRF diharapkan lebih baik di sini):
  - nama/tempat dua kata hanya terbaca bila kata kedua berhuruf kapital;
  - frasa yang tidak dikenal aturan tidak terdeteksi;
  - tidak memahami konteks, hanya pola.
"""

import re

from ml.fields import assemble_fields
from ml.preprocessing import Span

_MONTHS = (
    "januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|"
    "november|desember|sept|agust|jan|feb|mar|apr|jun|jul|agu|agt|ags|sep|okt|nov|des"
)

# Telepon: 08.. / 62.. / +62.. dengan pemisah spasi atau strip antar kelompok angka.
_PHONE = re.compile(r"(?<!\d)(?:\+62|62|0)[\s-]?8\d{1,2}(?:[\s-]?\d{3,4}){2,3}(?!\d)")
_DATE_TEXT = re.compile(rf"(?<!\d)\d{{1,2}}\s+(?:{_MONTHS})\.?\s+\d{{4}}(?!\d)", re.IGNORECASE)
_DATE_NUMERIC = re.compile(r"(?<!\d)\d{1,2}[-/.]\d{1,2}[-/.]\d{4}(?!\d)")

_KIN = (
    r"kedua\s+orang\s+tua|orang\s+tua\s+angkat|(?:ayah|bapak)\s+dan\s+ibu|"
    r"ayah|bapak|ibu|nenek|kakek|paman|om|tante|bibi|saudara\s+kandung|"
    r"kakak|adik|kerabat\s+jauh"
)
_LIVING = re.compile(
    rf"(?:tinggal\s+(?:bersama|dengan)|ikut|diasuh)\s+({_KIN})\b", re.IGNORECASE
)

_DIAGNOSIS = re.compile(
    r"\b(?:cerebral\s+palsy|speech\s+delay|terlambat\s+bicara|belum\s+lancar\s+bicara|"
    r"sulit\s+bicara|susah\s+fokus|hiperaktif|autisme|autism|autis|adhd|add|cp)\b",
    re.IGNORECASE,
)

# Nama/tempat: kata pertama bebas, kata kedua hanya jika berawalan huruf kapital.
_WORDS = r"([A-Za-z]+(?:\s+[A-Z][A-Za-z]*)?)"
_NAME = re.compile(
    r"(?i:anak\s+saya|nama\s+anak(?:nya)?|putra\s+saya\s+bernama|daftarin)\s+" + _WORDS
)
_PLACE_PATTERNS = (
    re.compile(r"(?i:lahir\s+di)\s+" + _WORDS),
    re.compile(r"(?i:ttl|tempat\s+tanggal\s+lahir|kota\s+kelahiran)\s*[:,]?\s*" + _WORDS),
    re.compile(r"\d{4}\s+(?i:di)\s+" + _WORDS),
)

# Kata pembuka klausa yang sering ikut terambil sebagai "kata kedua" nama/tempat
# saat huruf pertama klausa dikapitalkan.
_STOP = frozenset({
    "lahir", "tinggal", "ada", "nomor", "no", "kontak", "bisa", "kondisinya",
    "anaknya", "tanggal", "tgl", "ttl", "tempat", "kota", "ikut", "didiagnosa",
    "katanya", "sehari", "nama", "anak", "mau", "daftarkan", "putra", "dan", "di",
    "terima", "mohon", "makasih", "halo", "selamat",
})


def _word_span(match: re.Match, label: str) -> Span:
    """Span dari grup 1, memotong kata kedua bila ia hanya pembuka klausa berikutnya."""
    start, end = match.span(1)
    words = match.group(1).split()
    if len(words) == 2 and words[1].lower() in _STOP:
        end = start + len(words[0])
    return Span(start, end, label)


def extract_spans(text: str) -> list[Span]:
    """Temukan span entitas dengan aturan. Span yang bertabrakan: yang lebih dulu ditemukan menang."""
    candidates: list[Span] = []

    candidates += [Span(*m.span(), "PHONE") for m in _PHONE.finditer(text)]
    candidates += [Span(*m.span(), "BIRTH_DATE") for m in _DATE_TEXT.finditer(text)]
    candidates += [Span(*m.span(), "BIRTH_DATE") for m in _DATE_NUMERIC.finditer(text)]
    candidates += [Span(*m.span(1), "LIVING_WITH") for m in _LIVING.finditer(text)]
    candidates += [Span(*m.span(), "DIAGNOSIS") for m in _DIAGNOSIS.finditer(text)]
    candidates += [_word_span(m, "CHILD_NAME") for m in _NAME.finditer(text)]
    for pattern in _PLACE_PATTERNS:
        candidates += [_word_span(m, "BIRTH_PLACE") for m in pattern.finditer(text)]

    chosen: list[Span] = []
    for span in candidates:
        if all(span.end <= c.start or span.start >= c.end for c in chosen):
            chosen.append(span)
    return sorted(chosen, key=lambda s: s.start)


def extract_fields(text: str) -> dict[str, str | None]:
    """Teks -> enam field kontrak (normalisasi oleh ml/fields.py)."""
    return assemble_fields(text, extract_spans(text))