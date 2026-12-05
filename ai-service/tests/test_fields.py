"""Tes perakitan field. Semua data fiktif."""

from ml.fields import (
    assemble_fields,
    normalize_date,
    normalize_living_with,
    normalize_phone,
)
from ml.preprocessing import Span, bio_to_spans, spans_to_bio

SIX_FIELDS = {
    "child_name", "birth_place", "birth_date",
    "special_needs_diagnosis", "living_with", "parent_phone",
}


def span_of(text, value, label, nth=0):
    start = -1
    for _ in range(nth + 1):
        start = text.index(value, start + 1)
    return Span(start, start + len(value), label)


def test_telepon_berbagai_format_jadi_08():
    assert normalize_phone("0812-0000-0012") == "081200000012"
    assert normalize_phone("0812 0000 0012") == "081200000012"
    assert normalize_phone("+62 812-0000-0012") == "081200000012"
    assert normalize_phone("6281200000012") == "081200000012"


def test_telepon_tidak_valid_jadi_none():
    assert normalize_phone("0812") is None
    assert normalize_phone("021-5551234") is None
    assert normalize_phone("08120000001234567") is None
    assert normalize_phone("abc") is None


def test_tanggal_teks():
    assert normalize_date("10 Maret 2019") == "2019-03-10"
    assert normalize_date("1 jan 2020") == "2020-01-01"
    assert normalize_date("5 Agustus 2018") == "2018-08-05"


def test_tanggal_numerik_pasti_dan_ambigu():
    assert normalize_date("25/12/2018") == "2018-12-25"  # 25 pasti hari
    assert normalize_date("12/25/2018") == "2018-12-25"  # 25 pasti hari
    assert normalize_date("5-5-2019") == "2019-05-05"  # hari = bulan
    assert normalize_date("10/03/2019") is None  # ambigu -> null


def test_tanggal_tidak_lengkap_atau_tidak_valid_jadi_none():
    assert normalize_date("31 Februari 2019") is None
    assert normalize_date("Maret 2019") is None
    assert normalize_date("10 Maret") is None
    assert normalize_date("10 Marto 2019") is None


def test_living_with_ke_pilihan_resmi():
    assert normalize_living_with("kedua orang tua") == "Kedua orang tua"
    assert normalize_living_with("ayah dan ibu") == "Kedua orang tua"
    assert normalize_living_with("Bapak dan Ibu") == "Kedua orang tua"
    assert normalize_living_with("ibu") == "Ibu"
    assert normalize_living_with("Ayah") == "Ayah"
    assert normalize_living_with("nenek") == "Nenek"
    assert normalize_living_with("orang tua angkat") == "Orang tua angkat"
    assert normalize_living_with("tante") == "Bibi"


def test_living_with_tidak_jelas_jadi_none():
    assert normalize_living_with("orang tua") is None
    assert normalize_living_with("teman") is None


def test_hanya_cocok_kata_utuh():
    assert normalize_living_with("kakaknya") is None  # bukan kata utuh 'kakak'


TEXT = (
    "Halo admin, anak saya Budi lahir 10 Maret 2019 di Bekasi. "
    "Belum lancar bicara. Tinggal dengan ayah dan ibu. Kontak 0812-0000-0012."
)


def test_assemble_enam_field():
    spans = [
        span_of(TEXT, "Budi", "CHILD_NAME"),
        span_of(TEXT, "10 Maret 2019", "BIRTH_DATE"),
        span_of(TEXT, "Bekasi", "BIRTH_PLACE"),
        span_of(TEXT, "Belum lancar bicara", "DIAGNOSIS"),
        span_of(TEXT, "ayah dan ibu", "LIVING_WITH"),
        span_of(TEXT, "0812-0000-0012", "PHONE"),
    ]
    out = assemble_fields(TEXT, spans)
    assert set(out) == SIX_FIELDS
    assert out["child_name"] == "Budi"
    assert out["birth_date"] == "2019-03-10"
    assert out["birth_place"] == "Bekasi"
    assert out["special_needs_diagnosis"] == "Belum lancar bicara"
    assert out["living_with"] == "Kedua orang tua"
    assert out["parent_phone"] == "081200000012"


def test_field_tidak_disebut_jadi_none():
    out = assemble_fields(TEXT, [span_of(TEXT, "Budi", "CHILD_NAME")])
    assert set(out) == SIX_FIELDS
    assert out["child_name"] == "Budi"
    assert all(v is None for k, v in out.items() if k != "child_name")


def test_tanpa_span_semua_none():
    assert all(v is None for v in assemble_fields(TEXT, []).values())


def test_dua_telepon_pakai_valid_pertama():
    text = "hubungi 0812 atau 0813-0000-0034 atau 0814-0000-0056"
    spans = [
        span_of(text, "0812", "PHONE"),  # tidak valid, dilewati
        span_of(text, "0813-0000-0034", "PHONE"),
        span_of(text, "0814-0000-0056", "PHONE"),
    ]
    assert assemble_fields(text, spans)["parent_phone"] == "081300000034"


def test_jalur_lengkap_bio_ke_field():
    spans = [span_of(TEXT, "Budi", "CHILD_NAME"), span_of(TEXT, "0812-0000-0012", "PHONE")]
    tokens, labels = spans_to_bio(TEXT, spans)
    out = assemble_fields(TEXT, bio_to_spans(tokens, labels))
    assert out["child_name"] == "Budi" and out["parent_phone"] == "081200000012"