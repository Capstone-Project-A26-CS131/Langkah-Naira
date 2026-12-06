"""Tes pembungkus RegexPredictor (butuh pydantic, seperti tes API lain)."""

from datetime import date

from app.services.regex_predictor import RegexPredictor

TEXT = (
    "Halo admin, anak saya Kenzo lahir 10 Maret 2019 di Bekasi. "
    "Tinggal dengan ayah dan ibu. Kontak 0812-0000-0012."
)


def test_label_jujur_bukan_model_asli():
    p = RegexPredictor()
    assert p.name == "regex-baseline"
    assert p.is_real_model is False


def test_predict_sesuai_kontrak():
    out = RegexPredictor().predict(TEXT)
    assert out.status == "success"
    assert out.parsed.child_name == "Kenzo"
    assert out.parsed.birth_date == date(2019, 3, 10)
    assert out.parsed.living_with == "Kedua orang tua"
    assert out.parsed.parent_phone == "081200000012"


def test_teks_tanpa_entitas_success_dengan_semua_null():
    out = RegexPredictor().predict("Tolong buatkan program sorting di Python")
    assert out.status == "success"
    assert all(v is None for v in out.parsed.model_dump().values())