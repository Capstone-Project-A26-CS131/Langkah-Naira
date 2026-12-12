"""
Konfigurasi fitur pesan pelengkap data (Gemini) dari environment variable.

Nilai rahasia (kunci API) hanya dibaca dari environment atau file .env LOKAL
yang tidak ikut Git. File ini tidak berisi nilai rahasia apa pun.

  GEMINI_API_KEY     : kunci dari Google AI Studio. Kosong = fitur memakai templat saja.
  GEMINI_MODEL       : nama model. SENGAJA tanpa nilai bawaan karena nama model dan
                       kuotanya sering berubah; pilih dari AI Studio lalu isi di .env.
  GEMINI_TIMEOUT_MS  : batas waktu panggilan Gemini (ms). Bawaan 5000, dibatasi
                       500-7000 karena Backend memutus di 8 detik.
"""

import os
from collections.abc import Mapping
from dataclasses import dataclass

from dotenv import load_dotenv

# Membaca file .env bila ada. Tidak menimpa variabel yang sudah diset di sistem
# (di platform deploy, kunci datang dari environment variables platform).
load_dotenv()

DEFAULT_TIMEOUT_MS = 5000
MIN_TIMEOUT_MS = 500
MAX_TIMEOUT_MS = 7000


@dataclass(frozen=True)
class GeminiSettings:
    api_key: str | None
    model: str | None
    timeout_ms: int

    @property
    def configured(self) -> bool:
        """True bila kunci dan nama model sama-sama terisi."""
        return bool(self.api_key and self.model)


def load_gemini_settings(env: Mapping[str, str] | None = None) -> GeminiSettings:
    env = os.environ if env is None else env
    try:
        timeout_ms = int((env.get("GEMINI_TIMEOUT_MS") or DEFAULT_TIMEOUT_MS))
    except ValueError:
        timeout_ms = DEFAULT_TIMEOUT_MS
    timeout_ms = min(max(timeout_ms, MIN_TIMEOUT_MS), MAX_TIMEOUT_MS)
    return GeminiSettings(
        api_key=(env.get("GEMINI_API_KEY") or "").strip() or None,
        model=(env.get("GEMINI_MODEL") or "").strip() or None,
        timeout_ms=timeout_ms,
    )
