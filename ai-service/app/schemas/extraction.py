"""
Schema request/response untuk POST /api/v1/extract-registration.

Mengikuti docs/api-contract.md. Jangan tambah/ubah field tanpa persetujuan
pemilik kontrak. Schema ini netral terhadap model: tidak peduli prediksinya
datang dari dummy, model sendiri, atau yang lain.
"""

from datetime import date

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


class ExtractionRequest(BaseModel):
    raw_text: str = Field(
        ...,
        min_length=1,
        max_length=5000,  # ASUMSI sementara, belum dikonfirmasi tim
        description="Pesan pendaftaran mentah (mis. rekapan chat WhatsApp).",
    )

    @field_validator("raw_text")
    @classmethod
    def raw_text_tidak_boleh_kosong(cls, value: str) -> str:
        # Hanya validasi, isi sengaja tidak diubah (tidak di-strip).
        if not value.strip():
            raise ValueError("raw_text tidak boleh kosong atau hanya spasi.")
        return value

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "raw_text": (
                    "Halo admin LK Naira, mau daftarin anak saya Rizky lahir "
                    "10 Maret 2019 di Bekasi, tinggal bersama kedua orang tua. "
                    "Ada keluhan belum lancar bicara (speech delay). "
                    "Nomor kontak saya 081234567890."
                )
            }
        }
    )


class RegistrationParsed(BaseModel):
    """Enam field kontrak. Field yang tidak disebut orang tua = None (null)."""

    model_config = ConfigDict(extra="forbid")  # cegah field tambahan diam-diam

    child_name: str | None = None
    birth_place: str | None = None
    birth_date: date | None = None  # tampil sebagai "YYYY-MM-DD" di JSON
    special_needs_diagnosis: str | None = None
    living_with: str | None = None
    parent_phone: str | None = None  # string, agar angka 0 di depan aman


class ExtractionResponse(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "example": {
                "status": "success",
                "parsed": {
                    "child_name": "Rizky",
                    "birth_place": "Bekasi",
                    "birth_date": "2019-03-10",
                    "special_needs_diagnosis": "Keluhan: belum lancar bicara",
                    "living_with": "Kedua orang tua",
                    "parent_phone": "081234567890",
                },
            }
        },
    )

    # "rejected" belum ada di api-contract.md (rancangan Week 1).
    status: str = Field(..., pattern="^(success|rejected)$")
    parsed: RegistrationParsed | None = None

    @model_validator(mode="after")
    def status_harus_cocok_dengan_parsed(self):
        if self.status == "success" and self.parsed is None:
            raise ValueError("status 'success' harus memiliki objek parsed.")
        if self.status == "rejected" and self.parsed is not None:
            raise ValueError("status 'rejected' harus memiliki parsed = null.")
        return self