"""
Layanan pesan pelengkap data: menyusun SATU pesan WhatsApp sopan untuk meminta
orang tua melengkapi informasi pendaftaran yang masih kosong.

Ini fitur TAMBAHAN generatif (API Gemini). Bukan pengganti model utama (CRF),
dan tidak menyentuh kontrak ekstraksi.

Privasi: yang dikirim ke Gemini hanya LABEL dari peta tetap di bawah
(mis. "tanggal lahir anak"). Teks pesan orang tua, nama anak, dan nomor telepon
TIDAK PERNAH dikirim.

Jalur cadangan: endpoint tidak boleh gagal karena Gemini. Bila kunci/SDK tidak
ada, kuota habis, jaringan/server error, waktu habis, jawaban kosong/None, atau
jawaban melanggar aturan keluaran, pesan diganti TEMPLAT dan source="template".
Log hanya mencatat status dan durasi, bukan isi pesan dan bukan kunci.
"""

import logging
import re
import time
from collections.abc import Mapping, Sequence
from typing import Any, Protocol

from app.core.config import GeminiSettings, load_gemini_settings
from app.schemas.followup import FIELD_ORDER, FollowupResponse

logger = logging.getLogger("ai-service")

# Peta tetap nama field -> frasa Indonesia. Hanya frasa ini yang boleh sampai ke Gemini.
FIELD_LABELS: dict[str, str] = {
    "child_name": "nama lengkap anak",
    "birth_place": "tempat lahir anak",
    "birth_date": "tanggal lahir anak",
    "special_needs_diagnosis": "keluhan atau kondisi yang dialami anak",
    "living_with": "dengan siapa anak tinggal",
    "parent_phone": "nomor WhatsApp yang bisa dihubungi",
}
assert set(FIELD_LABELS) == set(FIELD_ORDER)

SYSTEM_INSTRUCTION = (
    "Kamu menulis pesan WhatsApp singkat dari admin LK Naira Kencana kepada orang tua "
    "calon murid. Tugasmu hanya meminta orang tua melengkapi informasi pendaftaran yang "
    "disebutkan pengguna. Aturan: gunakan bahasa Indonesia yang sopan dan hangat; "
    "maksimal dua kalimat; hanya minta informasi yang disebutkan; jangan memberi "
    "diagnosis, saran medis, atau saran obat; jangan membuat janji; jangan memuat "
    "tautan, nomor telepon, atau nama orang; jangan memakai tanda kurung siku atau "
    "placeholder. Keluarkan hanya teks pesannya, tanpa tanda kutip dan tanpa penjelasan."
)

MAX_MESSAGE_CHARS = 300
MAX_SENTENCES = 2

_URL = re.compile(r"(https?://|www\.|\b\w+\.(com|id|co|net|org|me|link)\b|@)", re.IGNORECASE)
_PHONE = re.compile(r"\+?\d[\d\s\-]{6,}\d")
_PLACEHOLDER = re.compile(r"[\[\]{}<>]")
# Potongan kata (bukan kata utuh) agar variasi imbuhan ikut tertolak.
_FORBIDDEN = (
    "diagnos", "obat", "resep", "dosis", "terapi", "sembuh", "autis", "adhd",
    "cerebral", "speech delay", "gratis", "diskon", "dijamin", "garansi",
)


def labels_for(fields: Sequence[str]) -> list[str]:
    """Nama field (sudah divalidasi allowlist) -> frasa label, urutan kanonik."""
    wanted = set(fields)
    return [FIELD_LABELS[name] for name in FIELD_ORDER if name in wanted]


def _join(labels: Sequence[str]) -> str:
    if len(labels) == 1:
        return labels[0]
    return ", ".join(labels[:-1]) + " dan " + labels[-1]


def build_template(fields: Sequence[str]) -> str:
    """Pesan cadangan: kalimat tetap dirakit dari label field."""
    return (
        f"Halo Bapak/Ibu, boleh dibantu informasi {_join(labels_for(fields))} "
        "untuk melengkapi pendaftaran di LK Naira Kencana? Terima kasih."
    )


def build_prompt(fields: Sequence[str]) -> str:
    """Isi permintaan ke Gemini. HANYA label; tidak ada data apa pun dari orang tua."""
    return f"Informasi yang perlu diminta: {_join(labels_for(fields))}."


def validate_message(text: str | None) -> tuple[str | None, str | None]:
    """Periksa keluaran Gemini. Kembali (pesan_bersih, None) atau (None, kode_alasan)."""
    if text is None or not text.strip():
        return None, "kosong"
    cleaned = " ".join(text.split()).strip().strip("\"'`*_ ")
    if not cleaned:
        return None, "kosong"
    if len(cleaned) > MAX_MESSAGE_CHARS:
        return None, "terlalu_panjang"
    sentences = [s for s in re.split(r"(?<=[.!?])\s+", cleaned) if s.strip()]
    if len(sentences) > MAX_SENTENCES:
        return None, "terlalu_banyak_kalimat"
    if _URL.search(cleaned):
        return None, "memuat_tautan"
    if _PHONE.search(cleaned):
        return None, "memuat_nomor"
    if _PLACEHOLDER.search(cleaned):
        return None, "memuat_placeholder"
    lowered = cleaned.lower()
    if any(word in lowered for word in _FORBIDDEN):
        return None, "kata_terlarang"
    return cleaned, None


class TextGenerator(Protocol):
    """Antarmuka kecil agar klien Gemini mudah diganti klien palsu di tes."""

    def generate(self, system_instruction: str, prompt: str) -> str | None: ...


class GeminiTextGenerator:
    """Pembungkus tipis SDK google-genai. Satu panggilan, tanpa retry otomatis."""

    def __init__(self, settings: GeminiSettings, client: Any | None = None):
        if not settings.model:
            raise ValueError("GEMINI_MODEL belum diisi")
        self._model = settings.model
        if client is None:
            from google import genai  # impor di sini: SDK tidak wajib untuk jalur templat

            client = genai.Client(
                api_key=settings.api_key,
                # timeout dalam milidetik; attempts=1 = tanpa retry, supaya total
                # waktu tidak melewati batas Backend (8 detik).
                http_options={"timeout": max(settings.timeout_ms, 10000), "retry_options": {"attempts": 1}},
            )
        self._client = client

    def generate(self, system_instruction: str, prompt: str) -> str | None:
        response = self._client.models.generate_content(
            model=self._model,
            contents=prompt,
            # system_instruction harus dikirim pada SETIAP panggilan.
            config={"system_instruction": system_instruction, "temperature": 0.3},
        )
        return response.text  # bisa None bila diblokir/kosong; ditangani pemanggil


class FollowupService:
    def __init__(self, generator: TextGenerator | None):
        self._generator = generator

    def suggest(self, fields: Sequence[str]) -> FollowupResponse:
        template = FollowupResponse(status="success", message=build_template(fields), source="template")
        if self._generator is None:
            return template
        started = time.monotonic()
        try:
            raw = self._generator.generate(SYSTEM_INSTRUCTION, build_prompt(fields))
        except Exception as exc:  # kuota 429, jaringan, server, timeout, dll.
            logger.warning(
                "followup: gagal (%s) %.0f ms -> templat", type(exc).__name__, (time.monotonic() - started) * 1000
            )
            return template
        message, reason = validate_message(raw)
        elapsed = (time.monotonic() - started) * 1000
        if message is None:
            logger.warning("followup: keluaran ditolak (%s) %.0f ms -> templat", reason, elapsed)
            return template
        logger.info("followup: ok sumber=ai %.0f ms", elapsed)
        return FollowupResponse(status="success", message=message, source="ai")


def build_followup_service(env: Mapping[str, str] | None = None) -> FollowupService:
    """Bangun layanan dari konfigurasi. Tanpa kunci/model/SDK -> hanya templat."""
    settings = load_gemini_settings(env)
    if not settings.configured:
        return FollowupService(None)
    try:
        return FollowupService(GeminiTextGenerator(settings))
    except Exception as exc:  # SDK belum terpasang atau konfigurasi tidak valid
        logger.error("followup: klien Gemini tidak dapat dibuat (%s) -> templat saja", type(exc).__name__)
        return FollowupService(None)
