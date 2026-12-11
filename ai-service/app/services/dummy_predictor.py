"""
DUMMY PREDICTOR - BUKAN MODEL AI.

Hanya untuk menguji alur REST API (request -> validasi -> response) selama
model asli belum tersedia. Kelas ini TIDAK melakukan ekstraksi sungguhan dan
tidak boleh diklaim sebagai model AI di README, demo, atau laporan.

Perilaku: mengembalikan data contoh tetap (fixed). Satu-satunya "logika":
teks yang jelas kosong dari konteks pendaftaran tidak dipakai di sini,
karena penolakan konteks adalah tugas model asli.
"""

from app.schemas.extraction import ExtractionResponse, RegistrationParsed
from app.services.base import Predictor


class DummyPredictor(Predictor):
    name = "dummy-predictor"
    is_real_model = False

    def predict(self, raw_text: str) -> ExtractionResponse:
        return ExtractionResponse(
            status="success",
            parsed=RegistrationParsed(
                child_name="CONTOH (dummy)",
                birth_place="CONTOH (dummy)",
                birth_date=None,
                special_needs_diagnosis=None,
                living_with=None,
                parent_phone=None,
            ),
        )