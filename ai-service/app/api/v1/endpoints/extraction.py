"""Endpoint ekstraksi pendaftaran. Hanya bergantung pada interface Predictor."""

import os

from fastapi import APIRouter, Depends

from app.core.errors import OutOfContextError
from app.schemas.extraction import ExtractionRequest, ExtractionResponse
from app.services.base import Predictor
from app.services.factory import build_predictor

router = APIRouter()

# Dipilih lewat env PREDICTOR (bawaan: crf). Lihat app/services/factory.py.
_predictor = build_predictor()

# Minimal jumlah field terisi agar hasil dianggap data pendaftaran. Satu field
# saja (mis. "Bekasi" dari pertanyaan cuaca) terlalu lemah sebagai bukti dan
# sering berasal dari pesan di luar konteks. Atur lewat env MIN_FIELDS
# (1 = hanya tolak bila semua field kosong). Bawaan: 2.
MIN_FIELDS = max(1, int(os.getenv("MIN_FIELDS", "2")))


def get_predictor() -> Predictor:
    return _predictor


@router.post(
    "/extract-registration",
    response_model=ExtractionResponse,
    summary="Ekstrak data pendaftaran dari teks mentah",
    responses={
        422: {"description": "VALIDATION_ERROR (request tidak valid) atau OUT_OF_CONTEXT (tidak ada data pendaftaran dikenali)."},
        503: {"description": "SERVICE_UNAVAILABLE: model atau layanan tidak tersedia."},
    },
)
def extract_registration(
    payload: ExtractionRequest,
    predictor: Predictor = Depends(get_predictor),
) -> ExtractionResponse:
    result = predictor.predict(payload.raw_text)
    # Kurang dari MIN_FIELDS field terisi (termasuk semua kosong) = tidak ada
    # data pendaftaran yang dikenali. Sesuai keputusan Backend dibalas HTTP 422,
    # bukan status "rejected".
    filled = sum(value is not None for value in result.parsed.model_dump().values())
    if filled < MIN_FIELDS:
        raise OutOfContextError()
    return result