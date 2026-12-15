"""
Kesalahan layanan dan bentuk body error AI Service.

Modul ini sengaja tidak mengimpor FastAPI agar bisa diuji tanpa server.

Alur: kode (endpoint/predictor) cukup `raise OutOfContextError()` atau
`raise ServiceUnavailableError()`; app/core/handlers.py yang mengubahnya
menjadi respons HTTP. Predictor yang model/layanannya tidak siap memakai
ServiceUnavailableError, bukan mengembalikan data tebakan.

BENTUK BODY ERROR (sudah dikonfirmasi Backend): datar, code berupa string di key
"error", plus "message" yang ramah pengguna. Satu-satunya tempat yang menentukan
bentuknya adalah error_body() di bawah.

PESAN RAMAH PENGGUNA: pengguna AI Service bisa admin maupun orang tua, dan admin
tidak memiliki data anak sendiri (datanya ada pada orang tua). Karena itu pesan
tidak menyuruh "isi manual" begitu saja, tetapi menjelaskan data apa yang
dibutuhkan dan meminta data yang kurang dari orang tua. Pesan tidak memuat isi
teks pengguna.
"""


class AIServiceError(Exception):
    """Dasar semua kesalahan layanan yang dikembalikan sebagai respons error."""

    status_code: int = 500
    code: str = "INTERNAL_ERROR"
    default_message: str = (
        "Terjadi kendala pada fitur pengisian otomatis. "
        "Silakan coba lagi beberapa saat lagi."
    )

    def __init__(self, message: str | None = None):
        self.message = message or self.default_message
        super().__init__(self.message)


class OutOfContextError(AIServiceError):
    """Teks tidak berisi data pendaftaran yang dapat dikenali (HTTP 422)."""

    status_code = 422
    code = "OUT_OF_CONTEXT"
    default_message = (
        "Pesan belum memuat cukup data pendaftaran untuk diisi otomatis. "
        "Pastikan pesan berisi data anak, misalnya nama, tanggal lahir, atau nomor WhatsApp "
        "orang tua. Jika datanya belum lengkap, mohon minta orang tua untuk mengirimkannya."
    )


class ServiceUnavailableError(AIServiceError):
    """Model/layanan tidak tersedia atau kelebihan beban (HTTP 503)."""

    status_code = 503
    code = "SERVICE_UNAVAILABLE"
    default_message = (
        "Fitur pengisian otomatis sedang tidak dapat digunakan. "
        "Silakan coba lagi beberapa saat lagi, atau isi formulir secara langsung."
    )


def error_body(code: str, message: str, details: list[dict] | None = None) -> dict:
    """Satu-satunya tempat yang menentukan bentuk JSON error."""
    body = {"success": False, "error": code, "message": message}
    if details:
        body["details"] = details
    return body