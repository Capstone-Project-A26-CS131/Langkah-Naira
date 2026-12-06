"""Tes preprocessing. Semua teks di sini fiktif (nama dan nomor karangan)."""

import pytest

from ml.preprocessing import Span, bio_to_spans, spans_to_bio, tokenize

TEXT = (
    "Halo admin, mau daftarin anak saya Budi lahir 10 Maret 2019 di Bekasi. "
    "Tinggal bersama kedua orang tua. Kontak 0812-0000-0012."
)


def span_of(text: str, value: str, label: str) -> Span:
    """Cari posisi nilai di teks supaya tidak menghitung indeks manual."""
    start = text.index(value)
    return Span(start, start + len(value), label)


def test_offset_token_cocok_dengan_teks_asli():
    for tok in tokenize(TEXT):
        assert TEXT[tok.start:tok.end] == tok.text


def test_telepon_dan_tanggal_numerik_tetap_satu_token():
    texts = [t.text for t in tokenize("hubungi 0812-0000-0012 atau lahir 10/03/2019.")]
    assert "0812-0000-0012" in texts
    assert "10/03/2019" in texts
    assert texts[-1] == "."  # titik akhir kalimat terpisah


def test_offset_tetap_benar_dengan_emoji():
    text = "Halo 😊 anak saya Budi"
    for tok in tokenize(text):
        assert text[tok.start:tok.end] == tok.text


def test_spans_to_bio_label_benar():
    spans = [
        span_of(TEXT, "Budi", "CHILD_NAME"),
        span_of(TEXT, "10 Maret 2019", "BIRTH_DATE"),
        span_of(TEXT, "Bekasi", "BIRTH_PLACE"),
        span_of(TEXT, "kedua orang tua", "LIVING_WITH"),
        span_of(TEXT, "0812-0000-0012", "PHONE"),
    ]
    tokens, labels = spans_to_bio(TEXT, spans)
    pair = dict(zip([t.text for t in tokens], labels))
    assert pair["Budi"] == "B-CHILD_NAME"
    assert pair["10"] == "B-BIRTH_DATE"
    assert pair["Maret"] == "I-BIRTH_DATE"
    assert pair["2019"] == "I-BIRTH_DATE"
    assert pair["kedua"] == "B-LIVING_WITH"
    assert pair["tua"] == "I-LIVING_WITH"
    assert pair["0812-0000-0012"] == "B-PHONE"
    assert pair["Halo"] == "O"


def test_round_trip_span_kembali_sama():
    spans = [
        span_of(TEXT, "Budi", "CHILD_NAME"),
        span_of(TEXT, "10 Maret 2019", "BIRTH_DATE"),
        span_of(TEXT, "0812-0000-0012", "PHONE"),
    ]
    tokens, labels = spans_to_bio(TEXT, spans)
    assert bio_to_spans(tokens, labels) == sorted(spans, key=lambda s: s.start)


def test_tanpa_span_semua_O():
    tokens, labels = spans_to_bio("Halo admin", [])
    assert set(labels) == {"O"}


def test_span_memotong_token_ditolak():
    text = "anak saya Budiman"
    start = text.index("Budi")
    with pytest.raises(ValueError):
        spans_to_bio(text, [Span(start, start + 4, "CHILD_NAME")])


def test_span_tumpang_tindih_ditolak():
    a = span_of(TEXT, "10 Maret 2019", "BIRTH_DATE")
    b = span_of(TEXT, "Maret", "BIRTH_PLACE")
    with pytest.raises(ValueError):
        spans_to_bio(TEXT, [a, b])


def test_label_tidak_dikenal_ditolak():
    with pytest.raises(ValueError):
        spans_to_bio(TEXT, [span_of(TEXT, "Budi", "NAMA_AYAH")])


def test_bio_to_spans_toleran_I_tanpa_B():
    tokens = tokenize("Bekasi Timur")
    spans = bio_to_spans(tokens, ["I-BIRTH_PLACE", "I-BIRTH_PLACE"])
    assert len(spans) == 1 and spans[0].label == "BIRTH_PLACE"