"""
CRF PREDICTOR - model utama (dilatih dari dataset tim).

Memuat file model .crfsuite hasil ml/train_crf.py dan memakai jalur yang SAMA
dengan saat evaluasi (ml.train_crf.make_extractor: tokenisasi -> fitur ->
CRF -> perakitan field), sehingga preprocessing di API identik dengan training.

Bila file model tidak ada atau gagal dimuat, predictor tidak membuat layanan
mati: /health melaporkan is_real_model=False dan predict() melempar
ServiceUnavailableError (HTTP 503). Tidak pernah mengembalikan data tebakan.

Keputusan menolak teks di luar konteks (semua field kosong -> 422) tetap di
endpoint, sama seperti predictor lain.
"""

import logging
from datetime import date
from pathlib import Path

from app.core.errors import ServiceUnavailableError
from app.schemas.extraction import ExtractionResponse, RegistrationParsed
from app.services.base import Predictor
from ml.train_crf import load_tagger, make_extractor

logger = logging.getLogger("ai-service")

# Lokasi bawaan model beku, dihitung dari lokasi file ini (bukan dari folder kerja).
DEFAULT_MODEL_PATH = Path(__file__).resolve().parents[2] / "ml" / "models" / "crf_final_v1.crfsuite"


class CRFPredictor(Predictor):
    name = "crf-final-v1"

    def __init__(self, model_path: str | Path = DEFAULT_MODEL_PATH, use_lexicon: bool = True):
        # use_lexicon harus sama dengan konfigurasi saat model dilatih
        # (crf_final_v1 = fitur dasar + daftar kata + data sintetis).
        self.model_path = Path(model_path)
        self._extract = None
        try:
            self._extract = make_extractor(load_tagger(self.model_path), use_lexicon)
        except Exception as exc:  # file hilang/rusak: tetap hidup, jawab 503
            logger.error("Model CRF tidak dapat dimuat (%s)", type(exc).__name__)

    @property
    def is_real_model(self) -> bool:  # type: ignore[override]
        return self._extract is not None

    def predict(self, raw_text: str) -> ExtractionResponse:
        if self._extract is None:
            raise ServiceUnavailableError()
        fields = self._extract(raw_text)
        if fields["birth_date"] is not None:
            fields["birth_date"] = date.fromisoformat(fields["birth_date"])
        return ExtractionResponse(status="success", parsed=RegistrationParsed(**fields))
