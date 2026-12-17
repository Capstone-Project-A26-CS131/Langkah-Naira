"""
Rekomendasi Ruangan Pengganti untuk Sesi Terapi yang Melebihi Kapasitas Ruangan.

Dibuat untuk tab "Beban Terapis & Audit Bentrok" pada dashboard Streamlit
(permintaan Mas Royyan). Modul ini TIDAK memakai Streamlit dan TIDAK
memakai model AI: ini aturan sederhana (cari ruangan yang masih punya
kapasitas pada rentang jam yang sama). Keputusan akhir tetap di admin.

KOLOM YANG DIBUTUHKAN (nama sama dengan fact_sesi_terapi_clean.csv)
  df_sesi   : sesi_id, tanggal_sesi, jam_mulai, jam_selesai, terapis_id,
              ruangan_id, jenis_terapi
  df_ruangan: ruangan_id, nama_ruangan, jenis_layanan_utama, kapasitas_anak
Modul ini sengaja tidak membaca nama siswa, NIS, maupun diagnosis.

ATURAN (ASUMSI dari dim_ruangan di notebook, perlu dikonfirmasi LK Naira):
  1. Ruangan yang Layanan utamanya sama dengan jenis terapi sesi diutamakan.
  2. Ruangan "Multi-Layanan / Switch" boleh menampung layanan apa pun.
  3. Ruangan khusus layanan lain tidak direkomendasikan.
  4. Ruangan harus masih punya kapasitas pada seluruh rentang jam sesi.
  5. Urutan: ruangan layanan sama dulu, lalu paling sedikit terpakai hari itu.

BATASAN
  - Hanya menangani kelebihan kapasitas RUANGAN. Bentrok TERAPIS tidak bisa
    diselesaikan dengan pindah ruangan; sesi seperti itu diberi catatan.
  - Sesi dihitung bentrok bila rentang jamnya tumpang tindih (bukan hanya
    jam_mulai yang sama), jadi angkanya bisa berbeda dari kolom
    is_bentrok_ruangan di notebook.
  - Sesi yang dianggap "kelebihan" dipilih berurutan menurut jam_mulai lalu
    sesi_id (yang muncul lebih awal dipertahankan). Ini asumsi.
"""

from __future__ import annotations

import pandas as pd

LAYANAN_MULTI = "Multi-Layanan / Switch"

KOLOM_SESI = [
    "sesi_id", "tanggal_sesi", "jam_mulai", "jam_selesai",
    "terapis_id", "ruangan_id", "jenis_terapi",
]
KOLOM_RUANGAN = ["ruangan_id", "nama_ruangan", "jenis_layanan_utama", "kapasitas_anak"]


def _menit(jam: str) -> int:
    """'08:45' -> 525. Menerima juga format '08.45'."""
    jam = str(jam).strip().replace(".", ":")
    h, m = jam.split(":")[:2]
    return int(h) * 60 + int(m)


def _tumpang_tindih(a: tuple[int, int], b: tuple[int, int]) -> bool:
    return a[0] < b[1] and b[0] < a[1]


def _cek_kolom(df: pd.DataFrame, wajib: list[str], nama: str) -> None:
    hilang = [k for k in wajib if k not in df.columns]
    if hilang:
        raise ValueError(f"Kolom wajib tidak ada di {nama}: {hilang}")


def _siapkan(df_sesi: pd.DataFrame) -> pd.DataFrame:
    d = df_sesi[KOLOM_SESI].copy()
    for k in KOLOM_SESI:
        if k not in ("jam_mulai", "jam_selesai"):
            d[k] = d[k].astype(str).str.strip()
    d["_mulai"] = d["jam_mulai"].map(_menit)
    d["_selesai"] = d["jam_selesai"].map(_menit)
    return d.sort_values(["tanggal_sesi", "_mulai", "sesi_id"]).reset_index(drop=True)


def _layanan_cocok(jenis_terapi: str, ruang: pd.Series) -> bool:
    util = str(ruang["jenis_layanan_utama"]).strip()
    return util == jenis_terapi or util == LAYANAN_MULTI


def rekomendasi_untuk_bentrok(
    df_sesi: pd.DataFrame,
    df_ruangan: pd.DataFrame,
    maks_alternatif: int = 3,
) -> pd.DataFrame:
    """
    Cari sesi yang melebihi kapasitas ruangannya, lalu beri ruangan pengganti.

    Mengembalikan satu baris per sesi "kelebihan" dengan kolom:
      sesi_id, tanggal_sesi, jam_mulai, jam_selesai, terapis_id,
      ruangan_id (asal), jenis_terapi, rekomendasi_ruangan_id,
      rekomendasi_nama_ruangan, alternatif_lain, alasan, catatan
    DataFrame kosong (dengan kolom yang sama) bila tidak ada kelebihan.
    """
    _cek_kolom(df_sesi, KOLOM_SESI, "df_sesi")
    _cek_kolom(df_ruangan, KOLOM_RUANGAN, "df_ruangan")

    kolom_hasil = [
        "sesi_id", "tanggal_sesi", "jam_mulai", "jam_selesai", "terapis_id",
        "ruangan_id", "jenis_terapi", "rekomendasi_ruangan_id",
        "rekomendasi_nama_ruangan", "alternatif_lain", "alasan", "catatan",
    ]

    sesi = _siapkan(df_sesi)
    ruang = df_ruangan[KOLOM_RUANGAN].copy()
    ruang["ruangan_id"] = ruang["ruangan_id"].astype(str).str.strip()
    ruang["kapasitas_anak"] = ruang["kapasitas_anak"].astype(int)
    info_ruang = ruang.set_index("ruangan_id")

    # 1) Tentukan sesi yang dipertahankan vs kelebihan, per ruangan per hari.
    #    'terisi' = {(tanggal, ruangan_id): [(mulai, selesai), ...]}
    terisi: dict[tuple[str, str], list[tuple[int, int]]] = {}
    kelebihan: list[int] = []
    for idx, s in sesi.iterrows():
        if s["ruangan_id"] not in info_ruang.index:
            kelebihan.append(idx)  # ruangan tidak dikenal: tandai, jangan diam
            continue
        kunci = (s["tanggal_sesi"], s["ruangan_id"])
        rentang = (s["_mulai"], s["_selesai"])
        kap = int(info_ruang.loc[s["ruangan_id"], "kapasitas_anak"])
        bersamaan = sum(_tumpang_tindih(rentang, r) for r in terisi.get(kunci, []))
        if bersamaan >= kap:
            kelebihan.append(idx)
        else:
            terisi.setdefault(kunci, []).append(rentang)

    if not kelebihan:
        return pd.DataFrame(columns=kolom_hasil)

    # 2) Untuk tiap sesi kelebihan, cari ruangan pengganti.
    baris = []
    for idx in kelebihan:
        s = sesi.loc[idx]
        rentang = (s["_mulai"], s["_selesai"])
        kandidat = []
        for rid, r in info_ruang.iterrows():
            if rid == s["ruangan_id"]:
                continue
            rr = r.copy()
            rr["ruangan_id"] = rid
            if not _layanan_cocok(s["jenis_terapi"], rr):
                continue
            kunci = (s["tanggal_sesi"], rid)
            daftar = terisi.get(kunci, [])
            bersamaan = sum(_tumpang_tindih(rentang, x) for x in daftar)
            if bersamaan >= int(rr["kapasitas_anak"]):
                continue
            sama_layanan = str(rr["jenis_layanan_utama"]).strip() == s["jenis_terapi"]
            kandidat.append((0 if sama_layanan else 1, len(daftar), rid, rr, sama_layanan))
        kandidat.sort(key=lambda x: (x[0], x[1], x[2]))

        # Bentrok terapis? (pindah ruangan tidak menyelesaikannya)
        sesi_hari = sesi[(sesi["tanggal_sesi"] == s["tanggal_sesi"]) & (sesi.index != idx)]
        terapis_ganda = any(
            o["terapis_id"] == s["terapis_id"]
            and _tumpang_tindih(rentang, (o["_mulai"], o["_selesai"]))
            for _, o in sesi_hari.iterrows()
        )
        catatan = (
            "Terapis yang Sama juga Terjadwal Bersamaan, Pindah Ruangan saja "
            "Tidak Cukup, perlu Penyesuaian Jam atau Terapis."
            if terapis_ganda else ""
        )

        if kandidat:
            _, _, rid, rr, sama = kandidat[0]
            alasan = (
                f"Ruangan {'Khusus Layanan yang Sama' if sama else 'Multi-Layanan'} "
                f"masih punya Kapasitas pada {s['jam_mulai']}-{s['jam_selesai']}."
            )
            terisi.setdefault((s["tanggal_sesi"], rid), []).append(rentang)  # cegah dobel rekomendasi
            alternatif = ", ".join(k[2] for k in kandidat[1:1 + maks_alternatif])
            baris.append({
                **{k: s[k] for k in ("sesi_id", "tanggal_sesi", "jam_mulai",
                                     "jam_selesai", "terapis_id", "ruangan_id",
                                     "jenis_terapi")},
                "rekomendasi_ruangan_id": rid,
                "rekomendasi_nama_ruangan": rr["nama_ruangan"],
                "alternatif_lain": alternatif,
                "alasan": alasan,
                "catatan": catatan,
            })
        else:
            baris.append({
                **{k: s[k] for k in ("sesi_id", "tanggal_sesi", "jam_mulai",
                                     "jam_selesai", "terapis_id", "ruangan_id",
                                     "jenis_terapi")},
                "rekomendasi_ruangan_id": None,
                "rekomendasi_nama_ruangan": None,
                "alternatif_lain": "",
                "alasan": "Tidak Ada Ruangan yang Cocok dan Kosong pada Jam Ini; "
                          "Pertimbangan Jam Lain.",
                "catatan": catatan,
            })

    return pd.DataFrame(baris, columns=kolom_hasil)


if __name__ == "__main__":
    # Demo dengan DATA FIKTIF (bukan data LK Naira).
    ruangan = pd.DataFrame([
        {"ruangan_id": "R-A", "nama_ruangan": "Ruang A", "jenis_layanan_utama": "Layanan X", "kapasitas_anak": 1},
        {"ruangan_id": "R-B", "nama_ruangan": "Ruang B", "jenis_layanan_utama": "Layanan Y", "kapasitas_anak": 1},
        {"ruangan_id": "R-M", "nama_ruangan": "Ruang Multi", "jenis_layanan_utama": LAYANAN_MULTI, "kapasitas_anak": 2},
    ])
    sesi = pd.DataFrame([
        {"sesi_id": "S-1", "tanggal_sesi": "2026-01-05", "jam_mulai": "08:00", "jam_selesai": "08:45", "terapis_id": "T-1", "ruangan_id": "R-A", "jenis_terapi": "Layanan X"},
        {"sesi_id": "S-2", "tanggal_sesi": "2026-01-05", "jam_mulai": "08:00", "jam_selesai": "08:45", "terapis_id": "T-2", "ruangan_id": "R-A", "jenis_terapi": "Layanan X"},
    ])
    print(rekomendasi_untuk_bentrok(sesi, ruangan).to_string(index=False))
