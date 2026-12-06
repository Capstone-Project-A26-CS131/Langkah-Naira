"""
Kesalahan layanan dan bentuk body error AI Service.

Modul ini sengaja tidak mengimpor FastAPI agar bisa diuji tanpa server.

Alur: kode (endpoint/predictor) cukup `raise OutOfContextError()` atau
`raise ServiceUnavailableError()`; app/core/handlers.py yang mengubahnya
menjadi respons HTTP. Predictor yang model/layanannya tidak siap memakai
ServiceUnavailableError, bukan mengembalikan data tebakan.

BENTUK BODY ERROR (SEMENTARA, belum dikonfirmasi Backend):
Saat ini mengikuti api-contract.md (code berupa string datar di key "error").
Backend sempat menulis contoh bersarang (error.code, error.message). Bila
Backend memilih bentuk itu, cukup ubah fungsi error_body() di bawah; tidak ada
tempat lain yang perlu disentuh.
"""


class AIServiceError(Exception):
    """Dasar semua kesalahan layanan yang dikembalikan sebagai respons error."""

    status_code: int = 500
    code: str = "INTERNAL_ERROR"
    default_message: str = "Terjadi kesalahan pada layanan ekstraksi."

    def __init__(self, message: str | None = None):
        self.message = message or self.default_message
        super().__init__(self.message)


class OutOfContextError(AIServiceError):
    """Teks tidak berisi data pendaftaran yang dapat dikenali (HTTP 422)."""

    status_code = 422
    code = "OUT_OF_CONTEXT"
    default_message = (
        "Teks tidak berisi data pendaftaran yang dapat dikenali. "
        "Silakan isi formulir secara manual."
    )


class ServiceUnavailableError(AIServiceError):
    """Model/layanan tidak tersedia atau kelebihan beban (HTTP 503)."""

    status_code = 503
    code = "SERVICE_UNAVAILABLE"
    default_message = (
        "Layanan ekstraksi sedang tidak tersedia. "
        "Silakan coba lagi atau isi formulir secara manual."
    )


def error_body(code: str, message: str, details: list[dict] | None = None) -> dict:
    """Satu-satunya tempat yang menentukan bentuk JSON error."""
    body = {"success": False, "error": code, "message": message}
    if details:
        body["details"] = details
    return body