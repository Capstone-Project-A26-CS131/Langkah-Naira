"""Endpoint ekstraksi pendaftaran. Hanya bergantung pada interface Predictor."""

from fastapi import APIRouter, Depends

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
)
def extract_registration(
    payload: ExtractionRequest,
    predictor: Predictor = Depends(get_predictor),
) -> ExtractionResponse:
    return predictor.predict(payload.raw_text)