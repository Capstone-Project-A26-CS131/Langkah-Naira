"""
Penangan exception: mengubah kesalahan menjadi respons JSON berbentuk seragam
(lihat app/core/errors.py). Satu bentuk error memudahkan Backend mengurai.

Privasi: pesan error TIDAK memuat isi raw_text (data anak/orang tua) dan tidak
membocorkan pesan exception internal.
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.errors import AIServiceError, error_body

logger = logging.getLogger("ai-service")


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AIServiceError)
    async def handle_service_error(request: Request, exc: AIServiceError):
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body(exc.code, exc.message),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError):
        # Hanya lokasi dan pesan; "input" sengaja tidak disertakan agar teks
        # pengguna tidak ikut terkirim balik atau tercatat.
        details = []
        for err in exc.errors():
            location = [str(part) for part in err.get("loc", ()) if part != "body"]
            details.append(
                {
                    "field": ".".join(location) or "body",
                    "message": err.get("msg", "Nilai tidak valid."),
                }
            )
        return JSONResponse(
            status_code=422,
            content=error_body("VALIDATION_ERROR", "Data yang dikirim tidak valid.", details),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception):
        # Catat hanya jenis kesalahan, bukan isi permintaan.
        logger.error("Kesalahan tak terduga: %s", type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content=error_body("INTERNAL_ERROR", AIServiceError.default_message),
        )