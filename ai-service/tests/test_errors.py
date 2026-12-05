"""Tes bagian murni dari penanganan error (tanpa server)."""

from app.core.errors import (
    AIServiceError,
    OutOfContextError,
    ServiceUnavailableError,
    error_body,
)


def test_bentuk_error_body_tanpa_details():
    assert error_body("X", "pesan") == {"success": False, "error": "X", "message": "pesan"}


def test_error_body_memuat_details_hanya_bila_ada():
    detail = [{"field": "raw_text", "message": "wajib"}]
    assert error_body("X", "pesan", detail)["details"] == detail
    assert "details" not in error_body("X", "pesan", [])


def test_kode_dan_status_tiap_kesalahan():
    assert (OutOfContextError.status_code, OutOfContextError.code) == (422, "OUT_OF_CONTEXT")
    assert (ServiceUnavailableError.status_code, ServiceUnavailableError.code) == (
        503,
        "SERVICE_UNAVAILABLE",
    )
    assert (AIServiceError.status_code, AIServiceError.code) == (500, "INTERNAL_ERROR")


def test_pesan_bawaan_dan_pesan_kustom():
    assert OutOfContextError().message == OutOfContextError.default_message
    assert ServiceUnavailableError("sedang overload").message == "sedang overload"
    assert isinstance(OutOfContextError(), AIServiceError)