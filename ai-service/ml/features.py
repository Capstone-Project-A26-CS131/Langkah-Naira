"""
Fitur per token untuk CRF (sklearn-crfsuite).

Masukan : daftar Token dari ml.preprocessing.tokenize().
Keluaran: satu dict fitur per token. CRF belajar bobot tiap fitur terhadap label.

Dua konfigurasi, supaya nanti bisa dibandingkan dengan metrik yang sama:
  - use_lexicon=False -> fitur dasar (bentuk kata + konteks tetangga)
  - use_lexicon=True  -> dasar + daftar kata (bulan, kekerabatan, kondisi)

Daftar kata di bawah ditulis sendiri dari istilah umum (nama bulan, kerabat,
kategori kondisi yang disebut di Project Plan, kota). Bukan data siswa.
Daftar disusun setelah melihat data DS, jadi mengandung kosakata yang dijumpai di sana.
Akhiran -nya dibuang saat mencocokkan ("papanya" dianggap "papa").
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
    "ayah", "ibu", "bapak", "papa", "papah", "papi", "mama", "mamah", "mami", "bunda",
    "ibunda", "ayahanda", "abah", "abi", "orang", "tua", "kedua", "lengkap",
    "paman", "om", "oom", "pakde", "paklik", "bibi", "tante", "bulek", "bude", "budhe",
    "kakek", "nenek", "eyang", "kakung", "mbah", "uti", "oma", "opa", "akung", "aki", "nini",
    "saudara", "kandung", "kerabat", "jauh", "angkat", "wali", "pengasuh", "babysitter",
    "panti", "asuhan", "kakak", "abang", "adik", "adek",
})

# "wicara" dan "sensory" sengaja tidak ada: "terapi wicara" dan "sensory integration"
# adalah nama layanan, bukan keluhan. "ortu" juga tidak ada di KINSHIP: pada
# "No HP Ortu:" ia hanya label kolom, bukan pihak tempat anak tinggal.
# "cp" dipertahankan, tetapi di pesan nyata juga dipakai sebagai singkatan contact person;
# konteks (angka telepon di sebelahnya) yang membedakannya.
CONDITIONS = frozenset({
    "autis", "autisme", "autism", "autistik", "asd", "adhd", "add", "cerebral", "palsy", "cp",
    "speech", "delay", "developmental", "global", "bicara", "terlambat", "keterlambatan",
    "hiperaktif", "hiperaktivitas", "disleksia", "dyslexia", "tantrum", "gangguan",
    "motorik", "konsentrasi", "fokus", "merespon", "respon", "down", "syndrome",
})

# Kata pemicu: kata di sekitar nilai yang sering menandai jenis field.
TRIGGERS = frozenset({
    "nama", "namanya", "anak", "an", "atas", "buat", "daftar", "daftarin", "daftarkan",
    "lahir", "lahirnya", "lhr", "ttl", "tgl", "tggl", "tanggal", "tempat", "kota", "asal", "kelahiran",
    "di", "tinggal", "bersama", "dengan", "dgn", "sm", "sama", "domisili", "domisil", "diasuh", "ikut",
    "nomor", "no", "hp", "wa", "whatsapp", "kontak", "telepon", "telp", "cp",
    "keluhan", "diagnosa", "diagnosis", "kondisi", "kondisinya", "catatan",
})

# Daftar kota dan singkatan lazim. DISUSUN SENDIRI dari pengetahuan umum dan dari
# contoh data latih; BUKAN daftar resmi. Di README harus ditulis demikian, atau
# diganti daftar resmi (mis. BPS/Kemendagri) bila dipakai sebagai sumber.
CITIES = frozenset({
    "jakarta", "bekasi", "bogor", "depok", "tangerang", "bandung", "surabaya", "semarang",
    "yogyakarta", "medan", "malang", "karawang", "cikarang", "cibubur", "cibitung", "serang",
    "cilegon", "lampung", "palembang", "makassar", "denpasar", "padang", "balikpapan",
    "pontianak", "banjarmasin", "manado", "solo", "surakarta", "cirebon", "sukabumi",
    "purwakarta", "subang", "bintaro", "pamulang", "ciputat", "serpong", "cileungsi", "cibinong",
    "jkt", "jaksel", "jaktim", "jakbar", "jakut", "jakpus", "bks", "bdg", "bgr", "dpk", "tgr",
    "tangsel", "tng", "sby", "smg", "mlg", "mdn", "plg", "mks", "jogja", "yogya",
})
REGION_WORDS = frozenset({"selatan", "utara", "barat", "timur", "pusat", "tengah"})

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


def _in(vocab: frozenset, lower: str) -> bool:
    """Ada di daftar kata, dengan atau tanpa akhiran -nya."""
    return lower in vocab or (lower.endswith("nya") and lower[:-3] in vocab)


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
        feats["is_kinship"] = _in(KINSHIP, lower)
        feats["is_condition"] = _in(CONDITIONS, lower)
        feats["is_trigger"] = _in(TRIGGERS, lower)
        feats["is_city"] = lower in CITIES
        feats["is_region_word"] = lower in REGION_WORDS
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
                           "is_kinship", "is_condition", "is_trigger", "is_city", "is_region_word"):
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