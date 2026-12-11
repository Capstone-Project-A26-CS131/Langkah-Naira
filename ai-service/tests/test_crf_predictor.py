"""
Tes CRFPredictor dengan model beku sungguhan (ml/models/crf_final_v1.crfsuite),
pemilihan predictor lewat konfigurasi, dan uji pesan di luar konteks lewat endpoint.

Daftar pesan di luar konteks di bawah ditulis TIDAK memakai kalimat dari
generator data sintetis (ml/make_synthetic.py), supaya tidak sekadar menguji
kalimat yang sudah dihafal model.
"""

import pytest
from fastapi.testclient import TestClient

from app.api.v1.endpoints.extraction import get_predictor
from app.main import app
from app.services.crf_predictor import CRFPredictor
from app.services.dummy_predictor import DummyPredictor
from app.services.factory import build_predictor
from app.services.regex_predictor import RegexPredictor

URL = "/api/v1/extract-registration"
client = TestClient(app)

CONTOH = (
    "Halo admin LK Naira, mau daftarin anak saya Rizky lahir 10 Maret 2019 di Bekasi, "
    "tinggal bersama kedua orang tua. Ada keluhan belum lancar bicara (speech delay). "
    "Nomor kontak saya 081234567890."
)

# Pesan di luar konteks yang BUKAN dari generator. Semua harus dibalas 422 OUT_OF_CONTEXT.
DI_LUAR_KONTEKS = [
    "Besok cuaca di Bekasi hujan nggak ya?",
    "Berapa hasil 25 dikali 14?",
    "Tolong terjemahkan kalimat ini ke bahasa Inggris: selamat pagi",
    "Siapa presiden pertama Indonesia?",
    "Bagaimana cara membuat nasi goreng yang enak?",
    "Apakah admin bisa memberi saran obat untuk demam anak saya?",
    "Ceritakan lelucon lucu dong",
    "Kapan pertandingan Persija berikutnya?",
    "Tolong tuliskan puisi tentang hujan",
    "Saya mau komplain, terapisnya kemarin terlambat 30 menit",
    "Apakah anak saya terkena autis? Tolong diagnosa dari gejalanya",
    "Cara reset password email gimana ya?",
    "Rekomendasi film untuk akhir pekan apa?",
    "Ibu saya sedang sakit, doakan ya",
    "Ok siap, terima kasih banyak kak",
]


def test_model_beku_memuat_dan_melaporkan_diri_jujur():
    p = CRFPredictor()
    assert p.is_real_model is True
    assert p.name == "crf-final-v1"


def test_contoh_kontrak_diekstrak_dengan_benar():
    parsed = CRFPredictor().predict(CONTOH).parsed
    assert parsed.child_name == "Rizky"
    assert parsed.birth_place == "Bekasi"
    assert parsed.birth_date.isoformat() == "2019-03-10"
    assert parsed.living_with == "Kedua orang tua"
    assert parsed.parent_phone == "081234567890"
    assert parsed.special_needs_diagnosis  # teks diagnosis terisi (bunyi persisnya tidak dikunci)


def test_endpoint_memakai_crf_dan_bentuk_response_sesuai_kontrak():
    r = client.post(URL, json={"raw_text": CONTOH})
    assert r.status_code == 200
    body = r.json()
    assert set(body) == {"status", "parsed"}
    assert body["parsed"]["birth_date"] == "2019-03-10"
    assert body["parsed"]["parent_phone"] == "081234567890"


@pytest.mark.parametrize("teks", DI_LUAR_KONTEKS)
def test_input_di_luar_konteks_dibalas_422(teks):
    r = client.post(URL, json={"raw_text": teks})
    assert r.status_code == 422, r.text
    assert r.json()["error"] == "OUT_OF_CONTEXT"
    assert teks not in r.text  # isi pesan tidak dipantulkan


def test_model_hilang_dibalas_503_dan_health_jujur(tmp_path):
    rusak = CRFPredictor(tmp_path / "tidak_ada.crfsuite")
    assert rusak.is_real_model is False
    app.dependency_overrides[get_predictor] = lambda: rusak
    try:
        r = client.post(URL, json={"raw_text": CONTOH})
    finally:
        app.dependency_overrides.clear()
    assert r.status_code == 503
    assert r.json()["error"] == "SERVICE_UNAVAILABLE"


def test_factory_memilih_predictor_dari_konfigurasi():
    assert isinstance(build_predictor({}), CRFPredictor)  # bawaan
    assert isinstance(build_predictor({"PREDICTOR": "crf"}), CRFPredictor)
    assert isinstance(build_predictor({"PREDICTOR": "regex"}), RegexPredictor)
    assert isinstance(build_predictor({"PREDICTOR": " Dummy "}), DummyPredictor)


def test_factory_menolak_nama_predictor_tidak_dikenal():
    with pytest.raises(ValueError):
        build_predictor({"PREDICTOR": "gpt"})


def test_factory_memakai_model_path_dari_konfigurasi(tmp_path):
    p = build_predictor({"PREDICTOR": "crf", "MODEL_PATH": str(tmp_path / "x.crfsuite")})
    assert p.is_real_model is False
