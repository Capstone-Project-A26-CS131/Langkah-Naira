"""
Pemilihan predictor lewat konfigurasi (environment variable), bukan hard-code.

  PREDICTOR   : crf (bawaan) | regex | dummy
  MODEL_PATH  : lokasi file .crfsuite (hanya dipakai bila PREDICTOR=crf);
                kosong = ml/models/crf_final_v1.crfsuite

Nama predictor yang tidak dikenal menghentikan startup (gagal cepat), agar
salah ketik tidak diam-diam menjalankan predictor lain.
"""

import os
from collections.abc import Mapping

from app.services.base import Predictor
from app.services.crf_predictor import DEFAULT_MODEL_PATH, CRFPredictor
from app.services.dummy_predictor import DummyPredictor
from app.services.regex_predictor import RegexPredictor

PREDICTOR_NAMES = ("crf", "regex", "dummy")


def build_predictor(env: Mapping[str, str] | None = None) -> Predictor:
    env = os.environ if env is None else env
    choice = (env.get("PREDICTOR") or "crf").strip().lower()
    if choice == "crf":
        return CRFPredictor(env.get("MODEL_PATH") or DEFAULT_MODEL_PATH)
    if choice == "regex":
        return RegexPredictor()
    if choice == "dummy":
        return DummyPredictor()
    raise ValueError(f"PREDICTOR={choice!r} tidak dikenal. Pilihan: {', '.join(PREDICTOR_NAMES)}")
