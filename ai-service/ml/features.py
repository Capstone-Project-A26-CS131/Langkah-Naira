"""
Fitur per token untuk CRF (sklearn-crfsuite).

Masukan : daftar Token dari ml.preprocessing.tokenize().
Keluaran: satu dict fitur per token. CRF belajar bobot tiap fitur terhadap label.

Dua konfigurasi, supaya nanti bisa dibandingkan dengan metrik yang sama:
  - use_lexicon=False -> fitur dasar (bentuk kata + konteks tetangga)
  - use_lexicon=True  -> dasar + daftar kata (bulan, kekerabatan, kondisi)

Daftar kata di bawah ditulis sendiri dari istilah umum (nama bulan, kerabat,
dan kategori kondisi yang disebut di Project Plan). Bukan data siswa.
"""

import re

from ml.preprocessing import Token

MONTHS = frozenset({
    "januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus",
    "september", "oktober", "november", "desember",
    "jan", "feb", "mar", "apr", "jun", "jul", "agu", "agt", "ags", "agust",
    "sep", "sept", "okt", "nov", "des",
})

KINSHIP = frozenset({
    "ayah", "ibu", "bapak", "papa", "mama", "bunda", "orang", "tua", "kedua",
    "paman", "om", "bibi", "tante", "kakek", "nenek", "saudara", "kandung",
    "kerabat", "angkat", "wali", "kakak", "adik",
})

CONDITIONS = frozenset({
    "autis", "autisme", "autism", "adhd", "add", "cerebral", "palsy", "cp",
    "speech", "delay", "bicara", "wicara", "terlambat", "hiperaktif",
})

# Kata pemicu: kata di sekitar nilai yang sering menandai jenis field.
TRIGGERS = frozenset({
    "nama", "anak", "lahir", "lahirnya", "di", "tinggal", "bersama", "dengan",
    "nomor", "no", "hp", "wa", "whatsapp", "kontak", "telepon", "keluhan",
    "diagnosa", "diagnosis", "tanggal", "tgl", "kota",
})

_DATE_NUMERIC = re.compile(r"^\d{1,2}[-./]\d{1,2}[-./]\d{2,4}$")
_PHONE_LIKE = re.compile(r"^(?:\+?62|0)8\d(?:[-.]?\d){6,12}$")


def word_shape(word: str) -> str:
    """Bentuk kata: huruf besar=X, kecil=x, angka=d, lainnya tetap; ulangan dilipat.

    'Budi' -> 'Xx', '2019' -> 'd', '0812-0000-0012' -> 'd-d-d'.
    """
    mapped = []
    for ch in word:
        if ch.isupper():
            mapped.append("X")
        elif ch.islower():
            mapped.append("x")
        elif ch.isdigit():
            mapped.append("d")
        else:
            mapped.append(ch)
    folded = []
    for ch in mapped:
        if not folded or folded[-1] != ch:
            folded.append(ch)
    return "".join(folded)


def _own_features(word: str, use_lexicon: bool) -> dict:
    lower = word.lower()
    feats = {
        "lower": lower,
        "shape": word_shape(word),
        "is_title": word.istitle(),
        "is_upper": word.isupper(),
        "is_digit": word.isdigit(),
        "has_digit": any(c.isdigit() for c in word),
        "is_punct": not any(c.isalnum() for c in word),
        "prefix2": lower[:2],
        "prefix3": lower[:3],
        "suffix2": lower[-2:],
        "suffix3": lower[-3:],
        "is_date_numeric": bool(_DATE_NUMERIC.match(word)),
        "is_phone_like": bool(_PHONE_LIKE.match(word)),
    }
    if use_lexicon:
        feats["is_month"] = lower in MONTHS
        feats["is_kinship"] = lower in KINSHIP
        feats["is_condition"] = lower in CONDITIONS
        feats["is_trigger"] = lower in TRIGGERS
    return feats


def token_features(tokens: list[Token], i: int, use_lexicon: bool = False) -> dict:
    """Fitur token ke-i: fitur sendiri + fitur tetangga (+-1) + kata sekitar (+-2)."""
    feats = {"bias": 1.0}
    feats.update(_own_features(tokens[i].text, use_lexicon))

    for offset, tag in ((-1, "-1"), (1, "+1")):
        j = i + offset
        if 0 <= j < len(tokens):
            for key, value in _own_features(tokens[j].text, use_lexicon).items():
                # Hanya sebagian fitur tetangga yang dipakai, agar tidak membengkak.
                if key in ("lower", "shape", "is_title", "is_digit", "is_month",
                           "is_kinship", "is_condition", "is_trigger"):
                    feats[f"{tag}:{key}"] = value
        else:
            feats["BOS" if offset == -1 else "EOS"] = True

    for offset, tag in ((-2, "-2"), (2, "+2")):
        j = i + offset
        if 0 <= j < len(tokens):
            feats[f"{tag}:lower"] = tokens[j].text.lower()

    return feats


def sent2features(tokens: list[Token], use_lexicon: bool = False) -> list[dict]:
    """Fitur untuk seluruh token dalam satu teks."""
    return [token_features(tokens, i, use_lexicon) for i in range(len(tokens))]