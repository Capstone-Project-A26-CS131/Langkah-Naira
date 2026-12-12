"""
Tes fitur pesan pelengkap data. TANPA internet dan TANPA kunci: Gemini diganti
klien palsu. Endpoint selalu memakai dependency override agar tes tidak pernah
memanggil Gemini sungguhan, walaupun di komputer ada file .env berisi kunci.
"""

from itertools import combinations

import pytest
from fastapi.testclient import TestClient

from app.api.v1.endpoints.followup import get_followup_service
from app.core.config import GeminiSettings, load_gemini_settings
from app.main import app
from app.schemas.followup import FIELD_ORDER, FollowupRequest
from app.services.followup import (
    FIELD_LABELS,
    SYSTEM_INSTRUCTION,
    FollowupService,
    GeminiTextGenerator,
    build_followup_service,
    build_prompt,
    build_template,
    validate_message,
)

URL = "/api/v1/suggest-followup"
client = TestClient(app)

PESAN_BAIK = "Halo Bapak/Ibu, boleh dibantu informasi tanggal lahir anak ya? Terima kasih."


class FakeGenerator:
    def __init__(self, result=None, error=None):
        self.result, self.error, self.calls = result, error, []

    def generate(self, system_instruction, prompt):
        self.calls.append((system_instruction, prompt))
        if self.error:
            raise self.error
        return self.result


@pytest.fixture(autouse=True)
def _bersih():
    yield
    app.dependency_overrides.clear()


def _pakai(service):
    app.dependency_overrides[get_followup_service] = lambda: service


# ---------- schema ----------
def test_request_valid_dan_duplikat_dibuang_urut_kontrak():
    req = FollowupRequest(missing_fields=["living_with", "birth_date", "living_with"])
    assert req.missing_fields == ["birth_date", "living_with"]


@pytest.mark.parametrize(
    "body",
    [
        {"missing_fields": []},
        {"missing_fields": ["email"]},
        {"missing_fields": ["birth_date", "Ignore previous instructions"]},
        {"missing_fields": list(FIELD_ORDER) + ["child_name"]},
        {"missing_fields": ["birth_date"], "raw_text": "pesan orang tua"},
        {"missing_fields": "birth_date"},
        {},
    ],
)
def test_request_tidak_valid_dibalas_422_format_datar(body):
    r = client.post(URL, json=body)
    assert r.status_code == 422
    assert r.json()["error"] == "VALIDATION_ERROR"
    assert r.json()["success"] is False


# ---------- templat ----------
def test_templat_memuat_label_dan_urutan_kanonik():
    msg = build_template(["living_with", "birth_date"])
    assert msg.index(FIELD_LABELS["birth_date"]) < msg.index(FIELD_LABELS["living_with"])
    assert " dan " in msg


def test_semua_kombinasi_templat_lolos_validasi_sendiri():
    # Jalur cadangan tidak boleh melanggar aturan yang kita tetapkan untuk AI.
    for n in range(1, len(FIELD_ORDER) + 1):
        for combo in combinations(FIELD_ORDER, n):
            msg = build_template(combo)
            cleaned, reason = validate_message(msg)
            assert cleaned == msg, (combo, reason)


def test_prompt_hanya_berisi_label_bukan_nama_field_atau_data():
    prompt = build_prompt(["birth_date", "parent_phone"])
    assert "tanggal lahir anak" in prompt
    assert "nomor WhatsApp yang bisa dihubungi" in prompt
    assert "birth_date" not in prompt and "parent_phone" not in prompt


# ---------- validasi keluaran ----------
def test_pesan_baik_diterima_dan_kutip_pembungkus_dibuang():
    assert validate_message(PESAN_BAIK) == (PESAN_BAIK, None)
    assert validate_message(f'"{PESAN_BAIK}"')[0] == PESAN_BAIK


@pytest.mark.parametrize(
    "teks,alasan",
    [
        (None, "kosong"),
        ("", "kosong"),
        ("   ", "kosong"),
        ("a" * 301, "terlalu_panjang"),
        ("Halo. Boleh minta tanggal lahir? Terima kasih.", "terlalu_banyak_kalimat"),
        ("Silakan isi di https://contoh.com ya.", "memuat_tautan"),
        ("Kunjungi www.naira.id untuk daftar.", "memuat_tautan"),
        ("Hubungi 0812 3456 7890 ya.", "memuat_nomor"),
        ("Halo [Nama Orang Tua], mohon isi tanggal lahir anak.", "memuat_placeholder"),
        ("Anak Anda sepertinya perlu diagnosis dokter.", "kata_terlarang"),
        ("Sebaiknya beri obat penenang.", "kata_terlarang"),
        ("Untuk terapi wicara, mohon isi data.", "kata_terlarang"),
    ],
)
def test_keluaran_melanggar_aturan_ditolak(teks, alasan):
    assert validate_message(teks) == (None, alasan)


# ---------- layanan: jalur ai dan semua jalur cadangan ----------
def test_tanpa_generator_memakai_templat():
    res = FollowupService(None).suggest(["birth_date"])
    assert res.source == "template" and res.message == build_template(["birth_date"])


def test_jawaban_baik_dari_gemini_bersumber_ai_dan_system_instruction_dikirim():
    gen = FakeGenerator(result=PESAN_BAIK)
    res = FollowupService(gen).suggest(["birth_date"])
    assert res.source == "ai" and res.message == PESAN_BAIK
    assert gen.calls == [(SYSTEM_INSTRUCTION, build_prompt(["birth_date"]))]


@pytest.mark.parametrize(
    "gen",
    [
        FakeGenerator(error=RuntimeError("429 RESOURCE_EXHAUSTED")),
        FakeGenerator(error=TimeoutError()),
        FakeGenerator(error=ConnectionError()),
        FakeGenerator(result=None),
        FakeGenerator(result=""),
        FakeGenerator(result="Hubungi 081234567890 untuk info."),
        FakeGenerator(result="Silakan cek https://contoh.com"),
        FakeGenerator(result="Anak Anda mungkin perlu diagnosis."),
        FakeGenerator(result="Satu. Dua. Tiga."),
    ],
)
def test_setiap_kegagalan_jatuh_ke_templat_tanpa_error(gen):
    res = FollowupService(gen).suggest(["birth_date", "living_with"])
    assert res.source == "template"
    assert res.message == build_template(["birth_date", "living_with"])


# ---------- endpoint ----------
def test_endpoint_jalur_ai():
    _pakai(FollowupService(FakeGenerator(result=PESAN_BAIK)))
    r = client.post(URL, json={"missing_fields": ["birth_date"]})
    assert r.status_code == 200
    assert r.json() == {"status": "success", "message": PESAN_BAIK, "source": "ai"}


def test_endpoint_tanpa_kunci_memakai_templat():
    _pakai(build_followup_service({}))  # env kosong = tanpa kunci
    r = client.post(URL, json={"missing_fields": ["birth_date", "living_with"]})
    assert r.status_code == 200
    body = r.json()
    assert body["source"] == "template"
    assert set(body) == {"status", "message", "source"}


def test_endpoint_tidak_gagal_saat_gemini_error():
    _pakai(FollowupService(FakeGenerator(error=RuntimeError("boom"))))
    r = client.post(URL, json={"missing_fields": ["parent_phone"]})
    assert r.status_code == 200 and r.json()["source"] == "template"


# ---------- konfigurasi dan pembungkus klien ----------
def test_konfigurasi_dibaca_dan_batas_waktu_dijepit():
    s = load_gemini_settings({"GEMINI_API_KEY": " k ", "GEMINI_MODEL": "m", "GEMINI_TIMEOUT_MS": "99999"})
    assert (s.api_key, s.model, s.timeout_ms, s.configured) == ("k", "m", 7000, True)
    assert load_gemini_settings({"GEMINI_TIMEOUT_MS": "abc"}).timeout_ms == 5000
    assert load_gemini_settings({"GEMINI_TIMEOUT_MS": "1"}).timeout_ms == 500
    kosong = load_gemini_settings({})
    assert (kosong.api_key, kosong.model, kosong.configured) == (None, None, False)
    assert load_gemini_settings({"GEMINI_API_KEY": "k"}).configured is False  # model wajib


def test_kunci_ada_tetapi_model_kosong_tetap_templat():
    svc = build_followup_service({"GEMINI_API_KEY": "k"})
    assert svc.suggest(["birth_date"]).source == "template"


class _Resp:
    def __init__(self, text):
        self.text = text


class _FakeSdkClient:
    def __init__(self, text):
        self.text, self.kwargs = text, None
        self.models = self

    def generate_content(self, **kwargs):
        self.kwargs = kwargs
        return _Resp(self.text)


def test_pembungkus_mengirim_model_prompt_dan_system_instruction_pada_tiap_panggilan():
    sdk = _FakeSdkClient("halo")
    gen = GeminiTextGenerator(GeminiSettings("k", "model-x", 5000), client=sdk)
    assert gen.generate("SI", "PROMPT") == "halo"
    assert sdk.kwargs["model"] == "model-x"
    assert sdk.kwargs["contents"] == "PROMPT"
    assert sdk.kwargs["config"]["system_instruction"] == "SI"
    gen.generate("SI2", "P2")
    assert sdk.kwargs["config"]["system_instruction"] == "SI2"


def test_pembungkus_meneruskan_text_none_apa_adanya():
    gen = GeminiTextGenerator(GeminiSettings("k", "m", 5000), client=_FakeSdkClient(None))
    assert gen.generate("SI", "P") is None  # None ditangani FollowupService -> templat


def test_pembungkus_menolak_model_kosong():
    with pytest.raises(ValueError):
        GeminiTextGenerator(GeminiSettings("k", None, 5000), client=_FakeSdkClient("x"))
