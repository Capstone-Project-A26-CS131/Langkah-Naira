"""
Preprocessing untuk ekstraksi pendaftaran (NER / sequence labeling).

Tugas: teks pendaftaran mentah -> token berposisi -> label BIO per token.
Prinsip utama: teks asli TIDAK diubah (tidak di-lowercase, tidak di-strip),
karena posisi karakter (offset) dipakai untuk menyelaraskan label. Normalisasi
(mis. huruf kecil) dilakukan nanti sebagai fitur per token, bukan pada teks.

Ini kode buatan sendiri memakai pustaka standar Python saja (re, typing).
"""

import re
from typing import NamedTuple

# Satu label entitas per field kontrak (docs/api-contract.md). Jangan tambah
# field baru tanpa persetujuan pemilik kontrak.
ENTITY_LABELS = (
    "CHILD_NAME",
    "BIRTH_PLACE",
    "BIRTH_DATE",
    "DIAGNOSIS",
    "LIVING_WITH",
    "PHONE",
)

# Urutan alternatif penting: angka dengan pemisah dicocokkan lebih dulu agar
# nomor telepon (0812-0000-0012) dan tanggal (10/03/2019) tetap satu token.
# Pemisah hanya ikut jika diikuti angka, jadi titik di akhir kalimat terlepas.
_TOKEN_PATTERN = re.compile(r"\d+(?:[-./]\d+)*|\w+|[^\w\s]")


class Token(NamedTuple):
    text: str
    start: int  # indeks karakter awal di teks asli
    end: int  # indeks karakter akhir (eksklusif), seperti slicing Python


class Span(NamedTuple):
    start: int
    end: int
    label: str


def tokenize(text: str) -> list[Token]:
    """Pecah teks menjadi token beserta posisinya di teks asli."""
    return [Token(m.group(), m.start(), m.end()) for m in _TOKEN_PATTERN.finditer(text)]


def _validate_spans(text: str, spans: list[Span]) -> list[Span]:
    ordered = sorted(spans, key=lambda s: s.start)
    previous_end = 0
    for span in ordered:
        if span.label not in ENTITY_LABELS:
            raise ValueError(f"Label tidak dikenal: {span.label!r}")
        if not (0 <= span.start < span.end <= len(text)):
            raise ValueError(f"Span di luar teks atau kosong: {span}")
        if span.start < previous_end:
            raise ValueError(f"Span saling tumpang tindih: {span}")
        previous_end = span.end
    return ordered


def spans_to_bio(text: str, spans: list[Span]) -> tuple[list[Token], list[str]]:
    """Ubah span karakter menjadi label BIO per token.

    Gagal dengan ValueError (bukan diam-diam salah label) bila batas span
    memotong token, karena itu tanda data berlabel bermasalah.
    """
    ordered = _validate_spans(text, spans)
    tokens = tokenize(text)
    labels = ["O"] * len(tokens)

    for span in ordered:
        inside = [
            i for i, tok in enumerate(tokens)
            if tok.start >= span.start and tok.end <= span.end
        ]
        if not inside:
            raise ValueError(f"Span tidak mencakup token mana pun: {span}")
        # Span harus berhimpit dengan batas token di kedua ujungnya.
        if tokens[inside[0]].start != span.start or tokens[inside[-1]].end != span.end:
            raise ValueError(f"Batas span memotong token: {span}")
        for n, i in enumerate(inside):
            labels[i] = f"{'B' if n == 0 else 'I'}-{span.label}"

    return tokens, labels


def bio_to_spans(tokens: list[Token], labels: list[str]) -> list[Span]:
    """Kebalikan spans_to_bio: gabungkan token berlabel sama menjadi span karakter.

    Toleran terhadap keluaran model: 'I-X' tanpa 'B-X' di depannya diperlakukan
    sebagai awal span baru.
    """
    if len(tokens) != len(labels):
        raise ValueError("Jumlah token dan label harus sama.")

    spans: list[Span] = []
    current: Span | None = None

    for tok, tag in zip(tokens, labels):
        if tag == "O":
            if current:
                spans.append(current)
                current = None
            continue
        prefix, _, entity = tag.partition("-")
        if prefix not in ("B", "I") or entity not in ENTITY_LABELS:
            raise ValueError(f"Label BIO tidak valid: {tag!r}")
        if prefix == "I" and current and current.label == entity:
            current = Span(current.start, tok.end, entity)
        else:
            if current:
                spans.append(current)
            current = Span(tok.start, tok.end, entity)

    if current:
        spans.append(current)
    return spans