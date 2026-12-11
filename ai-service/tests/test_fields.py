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
    assert normalize_date("10 Kamis 2019") is None  # bukan nama bulan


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
    assert normalize_living_with("ibukota") is None  # mengandung 'ibu' tapi bukan kata itu
    assert normalize_living_with("omset") is None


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


def test_tanggal_bulan_salah_ketik_dan_ejaan_lama():
    assert normalize_date("6 septmber 2014") == "2014-09-06"
    assert normalize_date("14 nopember 2011") == "2011-11-14"
    assert normalize_date("12 mret 2013") == "2013-03-12"
    assert normalize_date("3 pebruari 2015") == "2015-02-03"


def test_living_with_akhiran_nya_dan_sinonim():
    assert normalize_living_with("ibunya aja") == "Ibu"
    assert normalize_living_with("sm bundanya") == "Ibu"
    assert normalize_living_with("mamanya saja") == "Ibu"
    assert normalize_living_with("ayahnya aja") == "Ayah"
    assert normalize_living_with("papanya") == "Ayah"
    assert normalize_living_with("tantenya") == "Bibi"
    assert normalize_living_with("sama bulek") == "Bibi"
    assert normalize_living_with("omnya") == "Paman"
    assert normalize_living_with("kakaknya") == "Saudara kandung"
    assert normalize_living_with("sama abangnya") == "Saudara kandung"


def test_living_with_dua_orang_tua_dan_frasa():
    assert normalize_living_with("mama papanya") == "Kedua orang tua"
    assert normalize_living_with("bapak ibunya") == "Kedua orang tua"
    assert normalize_living_with("orang tua lengkap") == "Kedua orang tua"
    assert normalize_living_with("eyang kakung") == "Kakek"
    assert normalize_living_with("eyang putri") == "Nenek"
    assert normalize_living_with("saudara jauh") == "Kerabat jauh"
    assert normalize_living_with("ayah ibu angkat") == "Orang tua angkat"


def test_living_with_pengasuh_non_keluarga_jadi_lainnya():
    assert normalize_living_with("wali murid") == "Lainnya"
    assert normalize_living_with("pengasuh") == "Lainnya"
    assert normalize_living_with("panti asuhan") == "Lainnya"


def test_living_with_ambigu_atau_campuran_jadi_none():
    assert normalize_living_with("eyang") is None  # kakek atau nenek?
    assert normalize_living_with("ibu dan nenek") is None  # dua pihak berbeda
    assert normalize_living_with("kakek nenek") is None


def test_nama_atau_tempat_berisi_angka_dibuang_jadi_none():
    text = "anak 12-03-2016 lahir di Bekasi2"
    for value, label in (("12-03-2016", "CHILD_NAME"), ("Bekasi2", "BIRTH_PLACE")):
        out = assemble_fields(text, [span_of(text, value, label)])
        field = "child_name" if label == "CHILD_NAME" else "birth_place"
        assert out[field] is None


def test_diagnosis_boleh_berisi_angka_dan_nama_biasa_tetap_lolos():
    text = "anak saya Budi, kondisinya tipe 2"
    out = assemble_fields(text, [span_of(text, "Budi", "CHILD_NAME"), span_of(text, "tipe 2", "DIAGNOSIS")])
    assert out["child_name"] == "Budi" and out["special_needs_diagnosis"] == "tipe 2"