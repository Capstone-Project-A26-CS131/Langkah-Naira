"""
Interface Predictor.

Endpoint hanya bergantung pada kelas ini, bukan pada model tertentu.
Saat model asli sudah siap, cukup buat kelas baru yang mengimplementasikan
interface ini, tanpa mengubah endpoint.

BELUM DIKONFIRMASI dengan teman yang mengerjakan preprocessing:
format input model, nama fitur, dan cara inference. Interface di sini
sengaja dibuat sederhana: teks masuk, ExtractionResponse keluar.
"""

from abc import ABC, abstractmethod

from app.schemas.extraction import ExtractionResponse


class Predictor(ABC):
    # Label jujur tentang jenis predictor. Dipakai di /health.
    name: str = "unknown"
    is_real_model: bool = False

    @abstractmethod
    def predict(self, raw_text: str) -> ExtractionResponse:
        """Terima teks pendaftaran mentah, kembalikan hasil ekstraksi."""
        raise NotImplementedError