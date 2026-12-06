"""
Inference Service Module - LK Naira Kencana
Menyediakan Fungsi Prediksi Risiko Intervensi Sesi (HistGradientBoostingClassifier)
dan Forecasting Permintaan Sesi Mingguan (Ridge Regression) untuk Integrasi API Full-Stack.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

# Resolusi path relatif terhadap folder root data-science/
BASE_DIR = Path(__file__).resolve().parent.parent
CLF_MODEL_PATH = BASE_DIR / "models" / "switch_risk_pipeline.joblib"
REG_MODEL_PATH = BASE_DIR / "models" / "weekly_demand_forecaster.joblib"
SUMMARY_JSON_PATH = BASE_DIR / "data" / "processed" / "ml_predictions_langkah_naira.json"

DEFAULT_CAT_FEATURES = ["jenis_terapi", "ruangan_id", "kategori_abk"]
DEFAULT_NUM_FEATURES = [
    "hari_ke",
    "jam_angka",
    "is_jam_sibuk",
    "hist_sesi_siswa",
    "hist_intervensi_siswa",
    "beban_harian_terapis_sebelumnya",
    "selisih_hari_sesi_terakhir",
]
REG_FEATURES = [
    "lag_1_sesi",
    "lag_2_sesi",
    "rolling_mean_2_pekan",
    "lag_1_siswa_aktif",
    "lag_1_terapis_aktif",
]


class LangkahNairaInferenceService:
    """Layanan Inference Terpadu untuk Prediksi Risiko Jadwal dan Kapasitas Mingguan."""

    def __init__(
        self,
        clf_path: Path = CLF_MODEL_PATH,
        reg_path: Path = REG_MODEL_PATH,
        summary_path: Path = SUMMARY_JSON_PATH,
    ) -> None:
        if not clf_path.exists():
            raise FileNotFoundError(f"Artefak Model Klasifikasi Tidak Ditemukan: {clf_path}")
        if not reg_path.exists():
            raise FileNotFoundError(f"Artefak Model Forecasting Tidak Ditemukan: {reg_path}")

        self.clf_pipeline = joblib.load(clf_path)
        self.reg_pipeline = joblib.load(reg_path)
        self.summary_path = summary_path

        # Baca metadata fitur dari JSON integrasi jika tersedia
        self.cat_features = DEFAULT_CAT_FEATURES
        self.num_features = DEFAULT_NUM_FEATURES
        if summary_path.exists():
            with open(summary_path, "r", encoding="utf-8") as f:
                meta = json.load(f).get("selected_classification_model", {})
                self.cat_features = meta.get("features_categorical", DEFAULT_CAT_FEATURES)
                self.num_features = meta.get("features_numerical", DEFAULT_NUM_FEATURES)

    @staticmethod
    def _classify_tier(prob: float) -> tuple[str, str]:
        if prob > 0.60:
            return (
                "Tinggi",
                "Prioritas Utama: Kirim Konfirmasi Kehadiran H-1 dan Siapkan Terapis/ Ruangan Cadangan.",
            )
        if prob > 0.35:
            return (
                "Sedang",
                "Kirim Pengingat Jadwal H-1 kepada Orang Tua/ Wali untuk Memastikan Kehadiran.",
            )
        return (
            "Rendah",
            "Jadwal Stabil; Jalankan Prosedur Operasional Standar.",
        )

    def predict_session_risk(self, session_payload: dict[str, Any]) -> dict[str, Any]:
        """Memprediksi Probabilitas Risiko Intervensi/Switch untuk Satu Sesi Terapi."""
        feature_cols = self.cat_features + self.num_features
        row = {col: session_payload.get(col) for col in feature_cols}

        # Hitung otomatis is_jam_sibuk jika tidak dikirim oleh backend
        if row.get("is_jam_sibuk") is None and row.get("jam_angka") is not None:
            row["is_jam_sibuk"] = int(int(row["jam_angka"]) in (9, 10))

        df_input = pd.DataFrame([row])[feature_cols]
        prob = float(self.clf_pipeline.predict_proba(df_input)[0, 1])
        tier, action = self._classify_tier(prob)

        return {
            "risk_probability": round(prob, 4),
            "risk_tier": tier,
            "recommended_action": action,
        }

    def forecast_weekly_demand(
        self,
        lag_1_sesi: float,
        lag_2_sesi: float,
        lag_1_siswa_aktif: float,
        lag_1_terapis_aktif: float,
    ) -> dict[str, Any]:
        """Memproyeksikan Total Kebutuhan Slot Terapi untuk 1 Pekan ke Depan."""
        rolling_mean = (float(lag_1_sesi) + float(lag_2_sesi)) / 2.0
        df_input = pd.DataFrame(
            [
                {
                    "lag_1_sesi": float(lag_1_sesi),
                    "lag_2_sesi": float(lag_2_sesi),
                    "rolling_mean_2_pekan": rolling_mean,
                    "lag_1_siswa_aktif": float(lag_1_siswa_aktif),
                    "lag_1_terapis_aktif": float(lag_1_terapis_aktif),
                }
            ]
        )[REG_FEATURES]

        pred_sessions = float(self.reg_pipeline.predict(df_input)[0])
        return {
            "predicted_total_sessions": round(pred_sessions, 2),
            "recommended_slot_capacity": int(round(pred_sessions)),
        }

    def get_batch_summary(self) -> dict[str, Any]:
        """Mengembalikan Ringkasan Evaluasi ML dan Daftar Sesi Prioritas dari JSON."""
        if not self.summary_path.exists():
            raise FileNotFoundError(f"File Ringkasan JSON Tidak Ditemukan: {self.summary_path}")
        with open(self.summary_path, "r", encoding="utf-8") as f:
            return json.load(f)


if __name__ == "__main__":
    service = LangkahNairaInferenceService()

    sample_session = {
        "jenis_terapi": "Terapi Wicara",
        "ruangan_id": "R01",
        "kategori_abk": "Autisme",
        "hari_ke": 2,
        "jam_angka": 9,
        "hist_sesi_siswa": 6,
        "hist_intervensi_siswa": 0.16,
        "beban_harian_terapis_sebelumnya": 3,
        "selisih_hari_sesi_terakhir": 14.0,
    }

    risk_output = service.predict_session_risk(sample_session)
    forecast_output = service.forecast_weekly_demand(
        lag_1_sesi=20,
        lag_2_sesi=20,
        lag_1_siswa_aktif=18,
        lag_1_terapis_aktif=5,
    )
    summary_data = service.get_batch_summary()

    print("UJI INFERENCE SERVICE LANGKAH-NAIRA")
    print("1. Prediksi Risiko Sesi :", json.dumps(risk_output, ensure_ascii=False))
    print("2. Proyeksi Pekan Depan:", json.dumps(forecast_output, ensure_ascii=False))
    print("3. Proyeksi JSON Tersimpan (Pekan ke-13):", summary_data.get("next_week_projection"))