"""
Tes API ekstraksi. Memakai predictor bawaan (CRF) dan predictor palsu lewat dependency override.
Tes ini menguji ALUR API; kualitas ekstraksi diuji di test_crf_predictor.py.
"""

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.v1.endpoints.extraction import get_predictor
from app.core.errors import ServiceUnavailableError
from app.main import app
from app.schemas.extraction import ExtractionResponse, RegistrationParsed

client = TestClient(app)
URL = "/api/v1/extract-registration"

CONTOH_TEKS = (
    "Halo admin LK Naira, mau daftarin anak saya Rizky lahir 10 Maret 2019 "
    "di Bekasi, tinggal bersama kedua orang tua. Nomor kontak saya 081234567890."
)

ENAM_FIELD = {
    "child_name",
    "birth_place",
    "birth_date",
    "special_needs_diagnosis",
    "living_with",
    "parent_phone",
}


def test_health_melaporkan_model_crf_yang_termuat():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "healthy"
    assert body["predictor"] == "crf-final-v1"
    assert body["is_real_model"] is True


def test_extract_sukses_bentuk_sesuai_kontrak():
    r = client.post(URL, json={"raw_text": CONTOH_TEKS})
    assert r.status_code == 200
    body = r.json()
    assert set(body.keys()) == {"status", "parsed"}
    assert body["status"] == "success"
    assert set(body["parsed"].keys()) == ENAM_FIELD


@pytest.mark.parametrize("teks", ["", "   ", "\n\t "])
def test_raw_text_kosong_ditolak_422(teks):
    r = client.post(URL, json={"raw_text": teks})
    assert r.status_code == 422


def test_raw_text_hilang_ditolak_422():
    r = client.post(URL, json={})
    assert r.status_code == 422


def test_raw_text_bukan_string_ditolak_422():
    r = client.post(URL, json={"raw_text": 12345})
    assert r.status_code == 422


def test_raw_text_terlalu_panjang_ditolak_422():
    r = client.post(URL, json={"raw_text": "a" * 5001})
    assert r.status_code == 422


# --- Penanganan error (keputusan Backend: 422 / 503, bentuk error seragam) ---


class _PredictorKosong:
    name = "kosong"
    is_real_model = False

    def predict(self, raw_text):
        return ExtractionResponse(status="success", parsed=RegistrationParsed())


class _PredictorTidakTersedia:
    name = "tidak-tersedia"
    is_real_model = False

    def predict(self, raw_text):
        raise ServiceUnavailableError()


class _PredictorRusak:
    name = "rusak"
    is_real_model = False

    def predict(self, raw_text):
        raise RuntimeError("detail internal rahasia")


@pytest.fixture
def pakai_predictor():
    def _pakai(predictor):
        app.dependency_overrides[get_predictor] = lambda: predictor

    yield _pakai
    app.dependency_overrides.clear()


def test_input_di_luar_konteks_dibalas_422_out_of_context(pakai_predictor):
    pakai_predictor(_PredictorKosong())
    r = client.post(URL, json={"raw_text": "Tolong buatkan program sorting di Python"})
    assert r.status_code == 422
    body = r.json()
    assert body["success"] is False
    assert body["error"] == "OUT_OF_CONTEXT"
    assert body["message"]


def test_error_validasi_memakai_bentuk_error_yang_sama():
    r = client.post(URL, json={})
    assert r.status_code == 422
    body = r.json()
    assert body["success"] is False
    assert body["error"] == "VALIDATION_ERROR"
    assert body["details"][0]["field"] == "raw_text"
    assert body["details"][0]["message"]


def test_error_validasi_tidak_memantulkan_isi_teks():
    teks = "rahasia" * 1000  # 7000 karakter, melebihi batas
    r = client.post(URL, json={"raw_text": teks})
    assert r.status_code == 422
    assert "rahasia" * 3 not in r.text


def test_layanan_tidak_tersedia_dibalas_503(pakai_predictor):
    pakai_predictor(_PredictorTidakTersedia())
    r = client.post(URL, json={"raw_text": CONTOH_TEKS})
    assert r.status_code == 503
    assert r.json()["error"] == "SERVICE_UNAVAILABLE"
    assert r.json()["success"] is False


def test_kesalahan_tak_terduga_500_tanpa_bocor_detail(pakai_predictor):
    pakai_predictor(_PredictorRusak())
    aman = TestClient(app, raise_server_exceptions=False)
    r = aman.post(URL, json={"raw_text": CONTOH_TEKS})
    assert r.status_code == 500
    assert r.json()["error"] == "INTERNAL_ERROR"
    assert "rahasia" not in r.text


def test_status_rejected_dan_parsed_kosong_tidak_lagi_valid():
    with pytest.raises(ValidationError):
        ExtractionResponse(status="rejected", parsed=RegistrationParsed())
    with pytest.raises(ValidationError):
        ExtractionResponse(status="success", parsed=None)


def test_cors_tertutup_secara_bawaan():
    r = client.post(
        URL,
        json={"raw_text": CONTOH_TEKS},
        headers={"Origin": "http://situs-lain.example"},
    )
    assert "access-control-allow-origin" not in r.headers