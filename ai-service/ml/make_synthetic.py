"""
Generator data SINTETIS untuk ekstraksi pendaftaran (NER).

DATA INI BUATAN, BUKAN DATA ASLI. Semua nama, tempat, tanggal, dan nomor
telepon dikarang dari daftar di file ini dan angka acak. Nomor telepon selalu
berpola 0812000000xx (nomor palsu). Tidak ada data siswa, diagnosis asli, atau
kontak orang tua yang dipakai.

Cara kerja: tiap baris disusun dari potongan kalimat ("klausa") per field,
diacak urutannya, lalu digabung dengan salam dan penutup. Karena teks dirakit
dari potongan, posisi (span) setiap nilai diketahui pasti, tanpa menebak.

Pembagian train/test dibuat tidak bocor:
  - nama dan tempat di test TIDAK ada di daftar train;
  - test memakai beberapa susunan kalimat yang tidak pernah muncul di train.

KETERBATASAN (wajib dicantumkan di README saat dipakai):
  - Bahasa data dibatasi oleh variasi yang kita tulis; pesan WhatsApp nyata
    jauh lebih beragam. Skor tinggi pada data ini TIDAK berarti sama di data nyata.
  - Model berisiko menghafal pola generator, bukan memahami bahasa.
  - Nilai kolom diagnosis hanya mengambil teks apa adanya; format berlabel
    ("Keluhan: ...") belum diputuskan dan belum diterapkan.
  - Belum ada contoh input di luar konteks (untuk status "rejected").

Pemakaian (dari folder ai-service/):
    python -m ml.make_synthetic --n-train 300 --n-test 100 --seed 42
"""

import argparse
import csv
import json
import random
import re
from datetime import date
from pathlib import Path

from ml.preprocessing import Span

# ---------------------------------------------------------------------------
# Kolam nilai fiktif. Train dan test sengaja tidak berbagi nama/tempat.
# ---------------------------------------------------------------------------
NAMES = {
    "train": [
        "Rizky", "Naufal", "Aisyah", "Kenzo", "Zahra", "Alvin", "Nadia", "Fajar",
        "Salsa", "Dimas", "Keisha", "Arka", "Syifa", "Raka", "Alya", "Bagas",
        "Citra", "Faiz", "Aisyah Putri", "Raka Pratama", "Nadia Salsabila",
        "Dimas Aditya",
    ],
    "test": [
        "Gibran", "Najwa", "Hanif", "Kirana", "Yusuf", "Laila", "Zidane",
        "Mikhayla", "Farel", "Anindya", "Bima Satria", "Kayla Ramadhani", "Arsy",
    ],
}

PLACES = {
    "train": [
        "Bekasi", "Jakarta", "Bandung", "Bogor", "Depok", "Tangerang", "Surabaya",
        "Medan", "Semarang", "Karawang", "Jakarta Timur", "Bekasi Timur", "Cibitung",
    ],
    "test": [
        "Cikarang", "Yogyakarta", "Malang", "Padang", "Bekasi Barat", "Palembang",
        "Makassar", "Jakarta Selatan",
    ],
}

# Kategori umum dari Project Plan (Autism, ADHD, Cerebral Palsy, Speech Delay)
# ditambah keluhan sehari-hari. Bukan data diagnosis siswa.
DIAGNOSES = {
    "train": [
        "ADHD", "adhd", "ADD", "autis", "autism", "speech delay", "cerebral palsy",
        "CP", "terlambat bicara", "belum lancar bicara", "susah fokus", "hiperaktif",
        "sulit bicara",
    ],
    "test": [
        "keterlambatan bicara", "gangguan spektrum autisme", "kurang fokus",
        "belum bisa bicara", "Speech Delay",
    ],
}

# (cara penulisan di teks, nilai resmi pilihan "Tinggal Bersama")
LIVING = [
    ("kedua orang tua", "Kedua orang tua"),
    ("ayah dan ibu", "Kedua orang tua"),
    ("bapak dan ibu", "Kedua orang tua"),
    ("ibu", "Ibu"),
    ("ayah", "Ayah"),
    ("nenek", "Nenek"),
    ("kakek", "Kakek"),
    ("paman", "Paman"),
    ("om", "Paman"),
    ("tante", "Bibi"),
    ("bibi", "Bibi"),
    ("orang tua angkat", "Orang tua angkat"),
]

MONTHS_FULL = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus",
    "September", "Oktober", "November", "Desember",
]
MONTHS_SHORT = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
]

# ---------------------------------------------------------------------------
# Klausa per field. {NAMA_SLOT} ditandai sebagai entitas. Daftar kedua di tiap
# grup adalah susunan khusus test (tidak pernah dipakai untuk membuat data train).
# ---------------------------------------------------------------------------
SLOT_LABEL = {
    "CHILD_NAME": "CHILD_NAME",
    "BIRTH_PLACE": "BIRTH_PLACE",
    "BIRTH_DATE": "BIRTH_DATE",
    "DIAGNOSIS": "DIAGNOSIS",
    "LIVING_WITH": "LIVING_WITH",
    "PHONE": "PHONE",
    "PHONE2": "PHONE",  # nomor kedua; label sama, urutan muncul menentukan "pertama"
}

CLAUSES = {
    "CHILD_NAME": (
        [
            "anak saya {CHILD_NAME}", "nama anak {CHILD_NAME}",
            "nama anaknya {CHILD_NAME}", "putra saya bernama {CHILD_NAME}",
            "mau daftarin {CHILD_NAME}", "daftarkan anak saya {CHILD_NAME}",
        ],
        ["atas nama {CHILD_NAME}", "adek {CHILD_NAME} mau ikut terapi"],
    ),
    "BIRTH_BOTH": (
        [
            "lahir di {BIRTH_PLACE} tanggal {BIRTH_DATE}",
            "lahir {BIRTH_DATE} di {BIRTH_PLACE}",
            "ttl {BIRTH_PLACE}, {BIRTH_DATE}",
            "tempat tanggal lahir {BIRTH_PLACE}, {BIRTH_DATE}",
        ],
        ["ttl {BIRTH_PLACE}/{BIRTH_DATE}", "kelahiran {BIRTH_PLACE} pada {BIRTH_DATE}"],
    ),
    "BIRTH_DATE": (
        ["lahir {BIRTH_DATE}", "tanggal lahir {BIRTH_DATE}", "tgl lahir {BIRTH_DATE}"],
        ["usianya dihitung dari lahir {BIRTH_DATE}"],
    ),
    "BIRTH_PLACE": (
        ["lahir di {BIRTH_PLACE}", "kota kelahiran {BIRTH_PLACE}"],
        ["asal kelahiran {BIRTH_PLACE}"],
    ),
    "DIAGNOSIS": (
        [
            "ada keluhan {DIAGNOSIS}", "anaknya {DIAGNOSIS}", "kondisinya {DIAGNOSIS}",
            "didiagnosa {DIAGNOSIS} oleh dokter", "katanya dokter {DIAGNOSIS}",
        ],
        ["mohon dibantu soal {DIAGNOSIS}", "terindikasi {DIAGNOSIS}"],
    ),
    "LIVING_WITH": (
        [
            "tinggal bersama {LIVING_WITH}", "tinggal dengan {LIVING_WITH}",
            "ikut {LIVING_WITH}", "sehari-hari diasuh {LIVING_WITH}",
        ],
        ["di rumah bareng {LIVING_WITH}"],
    ),
    "PHONE": (
        [
            "nomor WA {PHONE}", "no hp {PHONE}", "kontak saya {PHONE}",
            "bisa dihubungi di {PHONE}",
        ],
        ["WhatsApp: {PHONE}", "telp {PHONE}"],
    ),
    "PHONE_TWO": (
        ["nomor WA {PHONE} atau {PHONE2}", "kontak {PHONE}, cadangan {PHONE2}"],
        ["hp {PHONE} / {PHONE2}"],
    ),
}

GREETINGS = [
    "Halo admin", "Selamat pagi admin LK Naira", "Assalamualaikum", "Permisi kak",
    "Halo min", "Selamat siang", "",
]
CLOSINGS = [
    "Terima kasih", "Mohon info jadwal asesmennya", "makasih", "",
    "Terima kasih banyak ya", "",
]

# Peluang tiap field disebut orang tua.
PRESENCE = {
    "CHILD_NAME": 0.9, "BIRTH_DATE": 0.8, "BIRTH_PLACE": 0.8,
    "DIAGNOSIS": 0.75, "LIVING_WITH": 0.7, "PHONE": 0.85,
}

FIELDS = (
    "child_name", "birth_place", "birth_date",
    "special_needs_diagnosis", "living_with", "parent_phone",
)
CSV_COLUMNS = ("raw_text",) + FIELDS + ("spans", "clause_ids")

Piece = tuple[str, "str | None"]  # (teks, label entitas atau None)


def _variants(group: str, split: str) -> list[str]:
    train_only, test_only = CLAUSES[group]
    return list(train_only) if split == "train" else list(train_only) + list(test_only)


def _render_date(rng: random.Random, dt: date) -> tuple[str, str | None]:
    """Kembalikan (teks tanggal, nilai emas). Numerik ambigu -> nilai emas None."""
    style = rng.choices(["long", "short", "dash", "slash"], [0.5, 0.15, 0.175, 0.175])[0]
    if style == "long":
        return f"{dt.day} {MONTHS_FULL[dt.month - 1]} {dt.year}", dt.isoformat()
    if style == "short":
        return f"{dt.day} {MONTHS_SHORT[dt.month - 1]} {dt.year}", dt.isoformat()
    sep = "-" if style == "dash" else "/"
    pad = rng.random() < 0.5
    day = f"{dt.day:02d}" if pad else str(dt.day)
    month = f"{dt.month:02d}" if pad else str(dt.month)
    ambiguous = dt.day <= 12 and dt.day != dt.month
    return f"{day}{sep}{month}{sep}{dt.year}", (None if ambiguous else dt.isoformat())


def _render_phone(rng: random.Random, number: str) -> str:
    """number selalu 0812000000NN (12 digit, nomor palsu)."""
    core = number[1:]  # tanpa 0 di depan
    style = rng.choice(["plain", "dash", "space", "plus62", "plus62_sp", "plain62"])
    if style == "plain":
        return number
    if style == "dash":
        return f"{number[0:4]}-{number[4:8]}-{number[8:12]}"
    if style == "space":
        return f"{number[0:4]} {number[4:8]} {number[8:12]}"
    if style == "plus62":
        return "+62" + core
    if style == "plus62_sp":
        return f"+62 {core[0:3]}-{core[3:7]}-{core[7:11]}"
    return "62" + core


def _fill(template: str, values: dict[str, str]) -> list[Piece]:
    pieces: list[Piece] = []
    for part in re.split(r"(\{\w+\})", template):
        if not part:
            continue
        if part.startswith("{"):
            slot = part[1:-1]
            pieces.append((values[slot], SLOT_LABEL[slot]))
        else:
            pieces.append((part, None))
    return pieces


def _typo(rng: random.Random, pieces: list[Piece]) -> list[Piece]:
    """Satu salah ketik pada kata non-entitas (hapus huruf atau tukar dua huruf)."""
    candidates = [
        (i, m) for i, (text, label) in enumerate(pieces) if label is None
        for m in re.finditer(r"[A-Za-z]{5,}", text)
    ]
    if not candidates:
        return pieces
    i, m = rng.choice(candidates)
    word = m.group()
    pos = rng.randrange(1, len(word) - 1)
    if rng.random() < 0.5:
        new = word[:pos] + word[pos + 1:]
    else:
        new = word[:pos] + word[pos + 1] + word[pos] + word[pos + 2:]
    text = pieces[i][0]
    out = list(pieces)
    out[i] = (text[:m.start()] + new + text[m.end():], None)
    return out


def _make_row(rng: random.Random, split: str) -> dict:
    present = {k: rng.random() < p for k, p in PRESENCE.items()}
    if not any(present.values()):
        return {}

    pool_names, pool_places, pool_diag = NAMES[split], PLACES[split], DIAGNOSES[split]
    gold: dict[str, str | None] = {f: None for f in FIELDS}
    values: dict[str, str] = {}
    groups: list[str] = []

    if present["CHILD_NAME"]:
        values["CHILD_NAME"] = rng.choice(pool_names)
        groups.append("CHILD_NAME")

    if present["BIRTH_DATE"]:
        a, b = date(2012, 1, 1), date(2022, 12, 31)
        dt = date.fromordinal(rng.randint(a.toordinal(), b.toordinal()))
        values["BIRTH_DATE"], gold["birth_date"] = _render_date(rng, dt)
    if present["BIRTH_PLACE"]:
        values["BIRTH_PLACE"] = rng.choice(pool_places)
    if present["BIRTH_DATE"] and present["BIRTH_PLACE"] and rng.random() < 0.5:
        groups.append("BIRTH_BOTH")
    else:
        if present["BIRTH_DATE"]:
            groups.append("BIRTH_DATE")
        if present["BIRTH_PLACE"]:
            groups.append("BIRTH_PLACE")

    if present["DIAGNOSIS"]:
        values["DIAGNOSIS"] = rng.choice(pool_diag)
        groups.append("DIAGNOSIS")

    if present["LIVING_WITH"]:
        surface, official = rng.choice(LIVING)
        values["LIVING_WITH"] = surface.capitalize() if rng.random() < 0.2 else surface
        gold["living_with"] = official
        groups.append("LIVING_WITH")

    if present["PHONE"]:
        n1 = rng.randrange(100)
        first = f"0812000000{n1:02d}"
        values["PHONE"] = _render_phone(rng, first)
        gold["parent_phone"] = first  # bila ada dua nomor, yang pertama di teks
        if rng.random() < 0.08:
            n2 = (n1 + 1 + rng.randrange(98)) % 100
            values["PHONE2"] = _render_phone(rng, f"0812000000{n2:02d}")
            groups.append("PHONE_TWO")
        else:
            groups.append("PHONE")

    rng.shuffle(groups)

    clause_pieces: list[list[Piece]] = []
    clause_ids: list[str] = []
    for group in groups:
        options = _variants(group, split)
        idx = rng.randrange(len(options))
        clause_ids.append(f"{group}.{idx}")
        clause_pieces.append(_fill(options[idx], values))

    pieces: list[Piece] = []
    greeting = rng.choice(GREETINGS)
    if greeting:
        pieces.append((greeting + rng.choice([", ", ". ", "! ", " "]), None))
    for i, clause in enumerate(clause_pieces):
        if rng.random() < 0.7:
            first_text, first_label = clause[0]
            clause = [(first_text[:1].upper() + first_text[1:], first_label)] + clause[1:]
        pieces.extend(clause)
        if i < len(clause_pieces) - 1:
            pieces.append((rng.choice([". ", ", ", ". ", " dan ", "\n", " "]), None))
    pieces.append((rng.choice([".", "", "!"]), None))
    closing = rng.choice(CLOSINGS)
    if closing:
        pieces.append((" " + closing, None))

    if rng.random() < 0.15:
        pieces = _typo(rng, pieces)
    if rng.random() < 0.25:  # gaya santai: semua huruf kecil
        pieces = [(text.lower(), label) for text, label in pieces]

    text_parts: list[str] = []
    spans: list[Span] = []
    cursor = 0
    for piece_text, label in pieces:
        if label:
            spans.append(Span(cursor, cursor + len(piece_text), label))
        text_parts.append(piece_text)
        cursor += len(piece_text)
    raw_text = "".join(text_parts)

    # Nilai emas yang berupa teks apa adanya diambil dari teks akhir (setelah huruf kecil).
    for field, label in (
        ("child_name", "CHILD_NAME"),
        ("birth_place", "BIRTH_PLACE"),
        ("special_needs_diagnosis", "DIAGNOSIS"),
    ):
        first = next((s for s in spans if s.label == label), None)
        gold[field] = raw_text[first.start:first.end] if first else None

    return {
        "raw_text": raw_text,
        **gold,
        "spans": spans,
        "clause_ids": clause_ids,
    }


def generate_rows(n: int, split: str, seed: int = 42) -> list[dict]:
    """Buat n baris unik. split 'train' atau 'test'; seed sama -> hasil sama."""
    if split not in ("train", "test"):
        raise ValueError("split harus 'train' atau 'test'")
    rng = random.Random(f"{seed}:{split}")
    rows: list[dict] = []
    seen: set[str] = set()
    while len(rows) < n:
        row = _make_row(rng, split)
        if not row or row["raw_text"] in seen:
            continue
        seen.add(row["raw_text"])
        rows.append(row)
    return rows


def write_csv(rows: list[dict], path: Path) -> None:
    """Sel kosong = null. spans disimpan sebagai JSON [[start, end, label], ...]."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=CSV_COLUMNS)
        writer.writeheader()
        for row in rows:
            record = {k: ("" if row[k] is None else row[k]) for k in ("raw_text",) + FIELDS}
            record["spans"] = json.dumps([list(s) for s in row["spans"]], ensure_ascii=False)
            record["clause_ids"] = ";".join(row["clause_ids"])
            writer.writerow(record)


def load_dataset(path: Path) -> list[dict]:
    """Baca CSV hasil write_csv atau dataset DS: sel kosong -> None, spans -> daftar Span.

    Kolom clause_ids dan split bersifat opsional.
    """
    rows: list[dict] = []
    with Path(path).open(encoding="utf-8", newline="") as fh:
        for record in csv.DictReader(fh):
            row = {k: (record[k] if record[k] != "" else None) for k in ("raw_text",) + FIELDS}
            row["spans"] = [Span(*s) for s in json.loads(record["spans"] or "[]")]
            row["clause_ids"] = record["clause_ids"].split(";") if record.get("clause_ids") else []
            if record.get("split"):  # data dari tim DS membawa kolom split
                row["split"] = record["split"]
            rows.append(row)
    return rows


def _summary(name: str, rows: list[dict]) -> str:
    total = len(rows)
    parts = [f"{f}={sum(1 for r in rows if r[f] is not None)}" for f in FIELDS]
    ambiguous = sum(
        1 for r in rows
        if any(s.label == "BIRTH_DATE" for s in r["spans"]) and r["birth_date"] is None
    )
    return f"{name}: {total} baris | terisi: {', '.join(parts)} | tanggal ambigu(null)={ambiguous}"


def main() -> None:
    parser = argparse.ArgumentParser(description="Buat data sintetis pendaftaran (fiktif).")
    parser.add_argument("--n-train", type=int, default=300)
    parser.add_argument("--n-test", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--out", type=Path, default=Path("ml/data"))
    args = parser.parse_args()

    train = generate_rows(args.n_train, "train", args.seed)
    test = generate_rows(args.n_test, "test", args.seed)
    write_csv(train, args.out / "synthetic_train.csv")
    write_csv(test, args.out / "synthetic_test.csv")
    print(_summary("train", train))
    print(_summary("test", test))
    print(f"Tersimpan di: {args.out}  (DATA SINTETIS, nomor telepon palsu 0812000000xx)")


if __name__ == "__main__":
    main()