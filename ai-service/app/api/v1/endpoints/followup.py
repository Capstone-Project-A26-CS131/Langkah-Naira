"""Endpoint pesan pelengkap data (fitur tambahan generatif, terpisah dari ekstraksi)."""

from fastapi import APIRouter, Depends

from app.schemas.followup import FollowupRequest, FollowupResponse
from app.services.followup import FollowupService, build_followup_service

router = APIRouter()

# Dibangun sekali dari environment. Tanpa kunci Gemini, layanan memakai templat.
_service = build_followup_service()


def get_followup_service() -> FollowupService:
    return _service


@router.post(
    "/suggest-followup",
    response_model=FollowupResponse,
    summary="Susun pesan sopan untuk meminta data pendaftaran yang kurang",
    responses={
        422: {"description": "VALIDATION_ERROR: missing_fields kosong, di luar allowlist, atau lebih dari 6 item."},
    },
)
def suggest_followup(
    payload: FollowupRequest,
    service: FollowupService = Depends(get_followup_service),
) -> FollowupResponse:
    # Tidak pernah gagal karena Gemini: jalur cadangan ada di FollowupService.
    return service.suggest(payload.missing_fields)
