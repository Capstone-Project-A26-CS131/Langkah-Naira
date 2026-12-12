"""
Schema endpoint pesan pelengkap data (fitur tambahan generatif).

Request HANYA berisi NAMA field yang masih kosong, divalidasi terhadap
allowlist enam nama field kontrak ekstraksi. Tidak ada teks bebas, jadi tidak
ada data anak/orang tua dan tidak ada celah prompt injection lewat input.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

FieldName = Literal[
    "child_name",
    "birth_place",
    "birth_date",
    "special_needs_diagnosis",
    "living_with",
    "parent_phone",
]

# Urutan kanonik (sama dengan kontrak ekstraksi), dipakai untuk menyusun pesan.
FIELD_ORDER: tuple[str, ...] = (
    "child_name",
    "birth_place",
    "birth_date",
    "special_needs_diagnosis",
    "living_with",
    "parent_phone",
)


class FollowupRequest(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"example": {"missing_fields": ["birth_date", "living_with"]}},
    )

    # Nilai di luar allowlist, daftar kosong, atau lebih dari 6 item -> 422.
    missing_fields: list[FieldName] = Field(min_length=1, max_length=6)

    @field_validator("missing_fields")
    @classmethod
    def _hapus_duplikat(cls, value: list[str]) -> list[str]:
        """Duplikat dibuang; hasil diurutkan sesuai urutan kontrak."""
        unique = set(value)
        return [name for name in FIELD_ORDER if name in unique]


class FollowupResponse(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "example": {
                "status": "success",
                "message": "Halo Bapak/Ibu, boleh dibantu informasi tanggal lahir anak dan dengan siapa anak tinggal untuk melengkapi pendaftaran di LK Naira Kencana? Terima kasih.",
                "source": "template",
            }
        },
    )

    status: Literal["success"]
    message: str
    # Jujur menunjukkan asal pesan: "ai" = benar-benar dari Gemini,
    # "template" = kalimat tetap buatan kami (jalur cadangan).
    source: Literal["ai", "template"]
