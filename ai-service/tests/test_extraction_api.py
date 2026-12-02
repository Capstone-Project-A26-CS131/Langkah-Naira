"""
Tes API ekstraksi. Memakai DummyPredictor, jadi yang diuji adalah
ALUR API (validasi, status code, bentuk response), BUKAN kualitas ekstraksi.
"""

import pytest
from fastapi.testclient import TestClient

from app.main import app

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


def test_health_melaporkan_dummy():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "healthy"
    assert body["is_real_model"] is False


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