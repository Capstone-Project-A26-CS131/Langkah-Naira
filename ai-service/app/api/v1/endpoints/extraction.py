"""Endpoint ekstraksi pendaftaran. Hanya bergantung pada interface Predictor."""

from fastapi import APIRouter, Depends

from app.core.errors import OutOfContextError
from app.schemas.extraction import ExtractionRequest, ExtractionResponse
from app.services.base import Predictor
from app.services.dummy_predictor import DummyPredictor

router = APIRouter()

# SEMENTARA: dummy. Ganti di sini saat model asli siap.
_predictor = DummyPredictor()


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
    # Semua field kosong = tidak ada data pendaftaran yang dikenali. Sesuai
    # keputusan Backend dibalas HTTP 422, bukan status "rejected".
    if all(value is None for value in result.parsed.model_dump().values()):
        raise OutOfContextError()
    return result