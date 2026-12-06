"""Tes baseline regex. Teks fiktif."""

from ml.baseline_regex import extract_fields, extract_spans

SIX = {
    "child_name", "birth_place", "birth_date",
    "special_needs_diagnosis", "living_with", "parent_phone",
}


def test_kalimat_lengkap():
    text = (
        "Halo admin, anak saya Kenzo lahir 10 Maret 2019 di Bekasi. "
        "Tinggal dengan ayah dan ibu. Kontak 0812-0000-0012."
    )
    out = extract_fields(text)
    assert out == {
        "child_name": "Kenzo",
        "birth_place": "Bekasi",
        "birth_date": "2019-03-10",
        "special_needs_diagnosis": None,
        "living_with": "Kedua orang tua",
        "parent_phone": "081200000012",
    }


def test_enam_key_selalu_ada():
    assert set(extract_fields("halo")) == SIX


def test_telepon_berbagai_format():
    for written in (
        "081200000012", "0812-0000-0012", "0812 0000 0012",
        "+62 812-0000-0012", "+6281200000012", "6281200000012",
    ):
        assert extract_fields(f"kontak saya {written}.")["parent_phone"] == "081200000012", written


def test_telepon_tidak_menelan_angka_sesudahnya():
    out = extract_fields("no hp 081200000012 10 Maret 2019 lahirnya")
    assert out["parent_phone"] == "081200000012"


def test_tanggal_tidak_dikira_telepon_dan_sebaliknya():
    spans = extract_spans("lahir 25/12/2018, kontak 0812-0000-0012")
    labels = [s.label for s in spans]
    assert labels == ["BIRTH_DATE", "PHONE"]


def test_tanggal_ambigu_menjadi_none():
    assert extract_fields("lahir 10/03/2019")["birth_date"] is None
    assert extract_fields("lahir 25/12/2018")["birth_date"] == "2018-12-25"


def test_diagnosis_dari_daftar_istilah():
    assert extract_fields("anaknya ADHD")["special_needs_diagnosis"] == "ADHD"
    assert extract_fields("ada keluhan belum lancar bicara")["special_needs_diagnosis"] == "belum lancar bicara"
    assert extract_fields("didiagnosa autisme oleh dokter")["special_needs_diagnosis"] == "autisme"


def test_teks_di_luar_konteks_semua_none():
    out = extract_fields("Tolong buatkan program sorting di Python")
    assert all(v is None for v in out.values())


def test_tempat_dua_kata_dan_pemotongan_kata_pembuka():
    assert extract_fields("lahir di Bekasi Timur tanggal 10 Maret 2019")["birth_place"] == "Bekasi Timur"
    # "Tinggal" adalah pembuka klausa berikutnya, bukan bagian tempat
    assert extract_fields("lahir di Bekasi Tinggal bersama ibu")["birth_place"] == "Bekasi"


def test_kelemahan_yang_diketahui_nama_dua_kata_huruf_kecil_terpotong():
    # Didokumentasikan sebagai kelemahan baseline: kata kedua harus berhuruf kapital.
    assert extract_fields("nama anak nadia salsabila")["child_name"] == "nadia"
    assert extract_fields("nama anak Nadia Salsabila")["child_name"] == "Nadia Salsabila"


def test_frasa_tidak_dikenal_tidak_terdeteksi():
    assert extract_fields("atas nama Gibran")["child_name"] is None


def test_span_tidak_pernah_bertumpuk():
    text = (
        "Anak saya Dimas Aditya lahir di Jakarta Timur 5 Mei 2018, anaknya hiperaktif. "
        "Ikut nenek. WA +62 812-0000-0034"
    )
    spans = extract_spans(text)
    for a, b in zip(spans, spans[1:]):
        assert a.end <= b.start