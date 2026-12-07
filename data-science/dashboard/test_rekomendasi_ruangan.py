"""Tes untuk rekomendasi_ruangan.py. Semua data FIKTIF."""
import pandas as pd
import pytest

from rekomendasi_ruangan import LAYANAN_MULTI, rekomendasi_untuk_bentrok

RUANGAN = pd.DataFrame([
    {"ruangan_id": "R-A", "nama_ruangan": "Ruang A", "jenis_layanan_utama": "X", "kapasitas_anak": 1},
    {"ruangan_id": "R-B", "nama_ruangan": "Ruang B", "jenis_layanan_utama": "Y", "kapasitas_anak": 1},
    {"ruangan_id": "R-M", "nama_ruangan": "Ruang Multi", "jenis_layanan_utama": LAYANAN_MULTI, "kapasitas_anak": 1},
])


def sesi(sid, ruang, mulai="08:00", selesai="08:45", terapis=None, layanan="X", tgl="2026-01-05"):
    return {"sesi_id": sid, "tanggal_sesi": tgl, "jam_mulai": mulai, "jam_selesai": selesai,
            "terapis_id": terapis or f"T-{sid}", "ruangan_id": ruang, "jenis_terapi": layanan}


def test_tanpa_kelebihan_hasil_kosong():
    hasil = rekomendasi_untuk_bentrok(pd.DataFrame([sesi("S1", "R-A")]), RUANGAN)
    assert hasil.empty and "rekomendasi_ruangan_id" in hasil.columns


def test_kelebihan_diarahkan_ke_multi_bukan_ruang_layanan_lain():
    df = pd.DataFrame([sesi("S1", "R-A"), sesi("S2", "R-A")])
    hasil = rekomendasi_untuk_bentrok(df, RUANGAN)
    assert list(hasil["sesi_id"]) == ["S2"]            # S1 dipertahankan
    assert hasil.iloc[0]["rekomendasi_ruangan_id"] == "R-M"  # R-B khusus layanan Y, ditolak


def test_tumpang_tindih_sebagian_tetap_dianggap_bentrok():
    df = pd.DataFrame([sesi("S1", "R-A", "08:00", "08:45"), sesi("S2", "R-A", "08:30", "09:10")])
    assert len(rekomendasi_untuk_bentrok(df, RUANGAN)) == 1


def test_sesi_berurutan_tanpa_tumpang_tindih_bukan_bentrok():
    df = pd.DataFrame([sesi("S1", "R-A", "08:00", "08:45"), sesi("S2", "R-A", "08:45", "09:30")])
    assert rekomendasi_untuk_bentrok(df, RUANGAN).empty


def test_dua_kelebihan_tidak_ditaruh_di_ruangan_kapasitas_satu_yang_sama():
    df = pd.DataFrame([sesi("S1", "R-A"), sesi("S2", "R-A"), sesi("S3", "R-A")])
    hasil = rekomendasi_untuk_bentrok(df, RUANGAN)
    assert list(hasil["rekomendasi_ruangan_id"].fillna("NONE")) == ["R-M", "NONE"]


def test_tidak_ada_ruangan_cocok_diberi_pesan_bukan_tebakan():
    df = pd.DataFrame([sesi("S1", "R-A"), sesi("S2", "R-A"), sesi("S3", "R-M", layanan="X")])
    hasil = rekomendasi_untuk_bentrok(df, RUANGAN)
    assert hasil.iloc[0]["rekomendasi_ruangan_id"] is None
    assert "jam lain" in hasil.iloc[0]["alasan"]


def test_bentrok_terapis_diberi_catatan():
    df = pd.DataFrame([sesi("S1", "R-A", terapis="T-1"), sesi("S2", "R-A", terapis="T-1")])
    assert "Terapis" in rekomendasi_untuk_bentrok(df, RUANGAN).iloc[0]["catatan"]


def test_beda_hari_tidak_bentrok():
    df = pd.DataFrame([sesi("S1", "R-A", tgl="2026-01-05"), sesi("S2", "R-A", tgl="2026-01-06")])
    assert rekomendasi_untuk_bentrok(df, RUANGAN).empty


def test_format_jam_titik_diterima():
    df = pd.DataFrame([sesi("S1", "R-A", "08.00", "08.45"), sesi("S2", "R-A", "08.00", "08.45")])
    assert len(rekomendasi_untuk_bentrok(df, RUANGAN)) == 1


def test_ruangan_tidak_dikenal_ditandai():
    df = pd.DataFrame([sesi("S1", "R-ZZZ")])
    assert len(rekomendasi_untuk_bentrok(df, RUANGAN)) == 1


def test_kolom_wajib_hilang_memberi_error_jelas():
    with pytest.raises(ValueError, match="Kolom wajib"):
        rekomendasi_untuk_bentrok(pd.DataFrame([{"sesi_id": "S1"}]), RUANGAN)


def test_data_masukan_tidak_diubah():
    df = pd.DataFrame([sesi("S1", "R-A"), sesi("S2", "R-A")])
    salinan = df.copy(deep=True)
    rekomendasi_untuk_bentrok(df, RUANGAN)
    pd.testing.assert_frame_equal(df, salinan)
