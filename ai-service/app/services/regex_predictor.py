"""
REGEX BASELINE PREDICTOR - BUKAN MODEL AI YANG DILATIH.

Pembungkus tipis agar baseline aturan (ml/baseline_regex.py) bisa dipakai lewat
interface Predictor, mis. untuk perbandingan atau uji alur. Tidak boleh
diklaim sebagai model utama, dan sengaja TIDAK dipasang ke endpoint.

Teks tanpa entitas yang dikenali menghasilkan semua field null. Predictor
tidak menolak apa pun: keputusan menolak input di luar konteks (HTTP 422, sesuai
jawaban Backend) berada di endpoint, bukan di predictor, agar semua predictor
(dummy, regex, CRF) diperlakukan sama.
"""

from datetime import date

from app.schemas.extraction import ExtractionResponse, RegistrationParsed
from app.services.base import Predictor
from ml.baseline_regex import extract_fields


class RegexPredictor(Predictor):
    name = "regex-baseline"
    is_real_model = False

    def predict(self, raw_text: str) -> ExtractionResponse:
        fields = extract_fields(raw_text)
        if fields["birth_date"] is not None:
            fields["birth_date"] = date.fromisoformat(fields["birth_date"])
        return ExtractionResponse(status="success", parsed=RegistrationParsed(**fields))