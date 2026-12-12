"""
UJI MANUAL fitur pesan pelengkap dengan Gemini SUNGGUHAN. Bukan tes otomatis
(namanya tidak diawali test_, jadi tidak ikut pytest) karena memakai internet,
kunci, dan kuota.

Pemakaian (dari ai-service/, venv aktif, .env berisi GEMINI_API_KEY dan GEMINI_MODEL):
    python -m tests.manual_followup_gemini

Yang dikirim ke Gemini hanya label field. Skrip ini hanya mencetak sumber
("ai"/"template") dan pesan; kunci tidak pernah dicetak. Catat hasilnya untuk README.
"""

import time

from app.core.config import load_gemini_settings
from app.services.followup import build_followup_service

KOMBINASI = [
    ["birth_date"],
    ["child_name"],
    ["parent_phone"],
    ["living_with"],
    ["special_needs_diagnosis"],
    ["birth_date", "living_with"],
    ["child_name", "birth_place"],
    ["birth_place", "birth_date", "parent_phone"],
    ["child_name", "special_needs_diagnosis", "living_with"],
    ["child_name", "birth_place", "birth_date", "special_needs_diagnosis", "living_with", "parent_phone"],
    ["parent_phone", "living_with"],
    ["birth_date", "special_needs_diagnosis"],
]


def main() -> None:
    settings = load_gemini_settings()
    print(f"Kunci terisi: {bool(settings.api_key)} | model: {settings.model} | timeout: {settings.timeout_ms} ms")
    if not settings.configured:
        print("GEMINI_API_KEY atau GEMINI_MODEL belum diisi di .env; semua hasil akan 'template'.")
    service = build_followup_service()
    jumlah = {"ai": 0, "template": 0}
    for i, fields in enumerate(KOMBINASI, 1):
        t0 = time.monotonic()
        res = service.suggest(fields)
        ms = (time.monotonic() - t0) * 1000
        jumlah[res.source] += 1
        print(f"\n[{i:02d}] {fields}\n     sumber={res.source} | {ms:.0f} ms\n     {res.message}")
    print(f"\nRingkasan: ai={jumlah['ai']}  template={jumlah['template']}  dari {len(KOMBINASI)} kombinasi")


if __name__ == "__main__":
    main()
