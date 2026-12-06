import json
import os
from pathlib import Path
from io import BytesIO

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st


# 1. KONFIGURASI HALAMAN & MODE SEMAT (EMBED) REACT
st.set_page_config(
    page_title="Dashboard Analitik - LK Naira Kencana",
    page_icon=None,
    layout="wide",
    initial_sidebar_state="expanded",
)

is_embedded = st.query_params.get("embed", "false").lower() == "true"

CUSTOM_CSS = f"""
<style>
    /* Paksa skema terang secara menyeluruh agar tidak bentrok dengan dark mode OS */
    :root {{
        color-scheme: light !important;
    }}

    html, body, .stApp, [data-testid="stAppViewContainer"], [data-testid="stMain"] {{
        background-color: #F8FAFC !important;
        color: #1E293B !important;
    }}

    /* Sidebar & seluruh label input */
    section[data-testid="stSidebar"] {{
        background-color: #FFFFFF !important;
        border-right: 1px solid #E2E8F0 !important;
    }}
    section[data-testid="stSidebar"] h1,
    section[data-testid="stSidebar"] h2,
    section[data-testid="stSidebar"] h3,
    section[data-testid="stSidebar"] h4,
    section[data-testid="stSidebar"] p,
    section[data-testid="stSidebar"] label,
    section[data-testid="stSidebar"] div[data-testid="stMarkdownContainer"] {{
        color: #1E293B !important;
    }}
    section[data-testid="stSidebar"] div[data-testid="stCaptionContainer"],
    section[data-testid="stSidebar"] div[data-testid="stCaptionContainer"] p,
    section[data-testid="stSidebar"] small {{
        color: #334155 !important;
        opacity: 1 !important;
    }}

    /* Widget DateInput & MultiSelect di Sidebar agar tampil terang bersih */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] > div > div,
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"],
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] > div > div,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div,
    section[data-testid="stSidebar"] div[data-baseweb="input"],
    section[data-testid="stSidebar"] div[data-baseweb="select"] > div {{
        background-color: #F8FAFC !important;
        background: #F8FAFC !important;
        border: 1px solid #CBD5E1 !important;
        color: #1E293B !important;
    }}

    /* 1. Warna teks rentang tanggal di dalam kotak disamakan dengan teks di luar kotak */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] *,
    section[data-testid="stSidebar"] [data-testid="stDateInput"] input {{
        color: #1E293B !important;
        -webkit-text-fill-color: #1E293B !important;
        opacity: 1 !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"],
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"] > div {{
        background-color: #F8FAFC !important;
        background: #F8FAFC !important;
    }}

    /* Bersihkan pembungkus & border pada ikon kalender serta ikon di sisi kanan multiselect */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"] > div:not(:first-child),
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"] > div:not(:first-child) *,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child * {{
        border: none !important;
        border-width: 0 !important;
        outline: none !important;
        box-shadow: none !important;
        background: transparent !important;
        background-color: transparent !important;
    }}
    
   /* Ikon kalender Rentang Tanggal (ikon solid/filled tanpa stroke pada bounding box) */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] svg {{
        fill: #1E293B !important;
        stroke: none !important;
        color: #1E293B !important;
        opacity: 1 !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stDateInput"] svg path {{
        stroke: none !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stDateInput"] svg path[fill="none"] {{
        fill: none !important;
        stroke: none !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stDateInput"] svg path:not([fill="none"]) {{
        fill: #1E293B !important;
        stroke: none !important;
    }}

    /* Ikon di sisi kanan MultiSelect */
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg {{
        fill: none !important;
        stroke: #1E293B !important;
        color: #1E293B !important;
        opacity: 1 !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg path,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg rect,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg circle,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg line {{
        stroke: #1E293B !important;
    }}

    /* Chip MultiSelect di Sidebar dengan latar ungu #2D2258 dan teks putih kontras */
    section[data-testid="stSidebar"] .st-emotion-cache-1inq5oo,
    section[data-testid="stSidebar"] div[data-baseweb="select"] [data-baseweb="tag"],
    section[data-testid="stSidebar"] [data-baseweb="tag"] {{
        background-color: #2D2258 !important;
        background: #2D2258 !important;
        color: #FFFFFF !important;
        border: 1px solid #2D2258 !important;
    }}
    section[data-testid="stSidebar"] .st-emotion-cache-1inq5oo,
    section[data-testid="stSidebar"] .st-emotion-cache-1inq5oo *,
    section[data-testid="stSidebar"] [data-baseweb="tag"],
    section[data-testid="stSidebar"] [data-baseweb="tag"] * {{
        color: #FFFFFF !important;
        -webkit-text-fill-color: #FFFFFF !important;
        font-weight: 500 !important;
        opacity: 1 !important;
    }}

    /* 3. Warna ikon 'x' di dalam chip (nama hari, terapi, ruangan, label) jadi putih */
    section[data-testid="stSidebar"] .st-emotion-cache-1inq5oo svg,
    section[data-testid="stSidebar"] .st-emotion-cache-1inq5oo svg *,
    section[data-testid="stSidebar"] [data-baseweb="tag"] svg,
    section[data-testid="stSidebar"] [data-baseweb="tag"] svg *,
    section[data-testid="stSidebar"] [data-baseweb="tag"] [role="button"],
    section[data-testid="stSidebar"] [data-baseweb="tag"] span:last-child,
    section[data-testid="stSidebar"] [data-baseweb="tag"] div:last-child {{
        color: #FFFFFF !important;
        -webkit-text-fill-color: #FFFFFF !important;
        fill: #FFFFFF !important;
        stroke: #FFFFFF !important;
        border: none !important;
        background: transparent !important;
    }}

    /* Tombol standar & tombol unduh CSV */
    .stButton > button,
    .stDownloadButton > button {{
        background-color: #2D2258 !important;
        color: #FFFFFF !important;
        border: none !important;
        border-radius: 6px !important;
        font-weight: 600 !important;
        padding: 0.45rem 1rem !important;
        transition: background-color 0.2s ease;
    }}
    .stButton > button:hover,
    .stDownloadButton > button:hover {{
        background-color: #3F317A !important;
        color: #FFFFFF !important;
    }}
    .stButton > button p,
    .stDownloadButton > button p {{
        color: #FFFFFF !important;
    }}

    /* Styling File Uploader agar selaras dengan tombol ungu #2D2258 */
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] {{
        background-color: #F8FAFC !important;
        border: 1.5px dashed #A78BFA !important;
        border-radius: 8px !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"]:hover {{
        background-color: #EEF2FF !important;
        border-color: #2D2258 !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] button {{
        background-color: #2D2258 !important;
        color: #FFFFFF !important;
        border: none !important;
        border-radius: 6px !important;
        font-weight: 600 !important;
        padding: 0.45rem 1rem !important;
        transition: background-color 0.2s ease;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] button:hover {{
        background-color: #3F317A !important;
        color: #FFFFFF !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] button *,
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] button svg {{
        color: #FFFFFF !important;
        fill: #FFFFFF !important;
        stroke: #FFFFFF !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] small {{
        color: #475569 !important;
    }}

    /* Header halaman bergaya SaaS modern */
    .ln-header {{
        background-color: #FFFFFF;
        border: 1px solid #E2E8F0;
        border-left: 4px solid #2D2258;
        border-radius: 8px;
        padding: 1.05rem 1.35rem;
        margin-bottom: 1.15rem;
    }}
    .ln-header h2 {{
        margin: 0;
        font-size: 1.25rem;
        font-weight: 700;
        color: #0F172A !important;
        letter-spacing: -0.01em;
    }}
    .ln-header p {{
        margin: 0.25rem 0 0 0;
        font-size: 0.85rem;
        color: #475569 !important;
    }}

    /* Kartu ringkasan KPI tanpa teks terpotong */
    div[data-testid="stMetric"] {{
        background-color: #FFFFFF !important;
        border: 1px solid #E2E8F0 !important;
        border-top: 3px solid #2D2258 !important;
        border-radius: 8px !important;
        padding: 12px 14px !important;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04) !important;
    }}
    div[data-testid="stMetric"] label,
    div[data-testid="stMetric"] label p {{
        color: #475569 !important;
        font-weight: 600 !important;
        font-size: 0.76rem !important;
        text-transform: uppercase;
        letter-spacing: 0.03em;
    }}
    div[data-testid="stMetric"] div[data-testid="stMetricValue"],
    div[data-testid="stMetric"] div[data-testid="stMetricValue"] > div {{
        color: #0F172A !important;
        font-weight: 700 !important;
        font-size: 1.45rem !important;
    }}
    div[data-testid="stMetricDelta"] {{
        font-size: 0.74rem !important;
    }}

    /* Tab navigasi dengan kontras tinggi */
    div[data-baseweb="tab-list"] {{
        border-bottom: 1px solid #CBD5E1 !important;
        gap: 0.5rem;
    }}
    button[data-baseweb="tab"] {{
        color: #475569 !important;
        font-weight: 600 !important;
        font-size: 0.86rem !important;
        background-color: transparent !important;
    }}
    button[data-baseweb="tab"][aria-selected="true"] {{
        color: #2D2258 !important;
        border-bottom-color: #2D2258 !important;
    }}

    /* Kotak ringkasan insight (callout) terang dan terbaca */
    div[data-testid="stAlert"] {{
        background-color: #EEF2FF !important;
        border: 1px solid #C7D2FE !important;
        border-left: 4px solid #2D2258 !important;
        border-radius: 6px !important;
        color: #1E1B4B !important;
    }}
    div[data-testid="stAlert"] p,
    div[data-testid="stAlert"] div {{
        color: #1E1B4B !important;
        font-size: 0.88rem !important;
    }}
    div[data-testid="stAlert"] svg {{
        fill: #2D2258 !important;
    }}

    /* Tabel HTML statis yang bersih dan kontras */
    .clean-table-wrap {{
        width: 100%;
        overflow-x: auto;
        background-color: #FFFFFF;
        border: 1px solid #E2E8F0;
        border-radius: 8px;
        margin-top: 0.5rem;
        margin-bottom: 0.85rem;
    }}
    table.clean-table {{
        width: 100%;
        border-collapse: collapse;
        font-size: 0.84rem;
        color: #1E293B;
    }}
    table.clean-table th {{
        background-color: #F1F5F9;
        color: #0F172A;
        font-weight: 700;
        text-align: left;
        padding: 10px 12px;
        border-bottom: 1px solid #CBD5E1;
        white-space: nowrap;
    }}
    table.clean-table td {{
        padding: 9px 12px;
        border-bottom: 1px solid #E2E8F0;
        color: #1E293B;
    }}
    table.clean-table tr:last-child td {{
        border-bottom: none;
    }}
    table.clean-table tr:hover td {{
        background-color: #F8FAFC;
    }}
    .badge-high {{
        background-color: #FEE2E2;
        color: #991B1B;
        padding: 3px 8px;
        border-radius: 4px;
        font-weight: 600;
        font-size: 0.76rem;
        white-space: nowrap;
    }}
    .badge-med {{
        background-color: #FEF3C7;
        color: #92400E;
        padding: 3px 8px;
        border-radius: 4px;
        font-weight: 600;
        font-size: 0.76rem;
        white-space: nowrap;
    }}
    .badge-ok {{
        background-color: #CCFBF1;
        color: #115E59;
        padding: 3px 8px;
        border-radius: 4px;
        font-weight: 600;
        font-size: 0.76rem;
        white-space: nowrap;
    }}

    /* Hilangkan border pembatas pada ikon/tombol kalender Rentang Tanggal */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] button[data-testid="stDateInputCalendarButton"],
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-testid="stDateInputCalendarButton"],
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-testid="stDateInputCalendarButton"] * {{
        border: none !important;
        border-width: 0 !important;
        outline: none !important;
        box-shadow: none !important;
        background: transparent !important;
        background-color: transparent !important;
    }}

    /* Menyembunyikan elemen bawaan Streamlit saat di-embed di React (?embed=true) */
    {"#MainMenu, header, footer, div[data-testid='stToolbar'], div[data-testid='stDecoration'] {display: none !important;}" if is_embedded else ""}
    {".block-container {padding-top: 1rem !important; padding-bottom: 1rem !important; max-width: 100% !important;}" if is_embedded else ""}
</style>
"""
st.markdown(CUSTOM_CSS, unsafe_allow_html=True)

# Palet warna korporat yang konsisten
BRAND_PRIMARY = "#2D2258"
COLOR_HADIR = "#0D9488"
COLOR_IZIN = "#D97706"
COLOR_ALPHA = "#DC2626"
PALETTE_CLEAN = ["#2D2258", "#5B4B8A", "#0D9488", "#2563EB", "#D97706", "#475569"]
PLOT_CONFIG = {"displayModeBar": False}

BASE_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = BASE_DIR / "data" / "processed"


# 2. PEMUATAN & PENYELARASAN DATASET TERBARU (4 TABEL + KPI SUMMARY)
def _find_col(df: pd.DataFrame, candidates: list[str]) -> str | None:
    lower_map = {c.lower().strip(): c for c in df.columns}
    for cand in candidates:
        if cand.lower() in lower_map:
            return lower_map[cand.lower()]
    return None


def _prepare_star_schema(
    df_fact: pd.DataFrame,
    df_terapis: pd.DataFrame,
    df_siswa: pd.DataFrame,
    df_ruangan: pd.DataFrame,
) -> pd.DataFrame:
    """Menggabungkan tabel fakta dengan tabel dimensi terbaru (terapis, siswa, ruangan)."""
    df = df_fact.copy()

    # 1. Join dim_terapis_clean
    f_tid = _find_col(df, ["terapis_id", "id_terapis"])
    d_tid = _find_col(df_terapis, ["terapis_id", "id_terapis"])
    if f_tid and d_tid and not df_terapis.empty:
        d_tnama = _find_col(df_terapis, ["nama_terapis", "terapis_nama", "nama"])
        d_tspes = _find_col(df_terapis, ["spesialisasi", "bidang_layanan", "jenis_layanan"])
        cols_t = [c for c in [d_tnama, d_tspes] if c and c not in df.columns]
        if cols_t:
            df = df.merge(
                df_terapis[[d_tid] + cols_t].drop_duplicates(subset=[d_tid]),
                left_on=f_tid,
                right_on=d_tid,
                how="left",
            )

    # 2. Join dim_siswa_clean
    f_sid = _find_col(df, ["siswa_id", "id_siswa"])
    d_sid = _find_col(df_siswa, ["siswa_id", "id_siswa"])
    if f_sid and d_sid and not df_siswa.empty:
        d_snama = _find_col(df_siswa, ["nama_siswa", "siswa_nama", "inisial_siswa", "nama"])
        d_skat = _find_col(df_siswa, ["kategori_kebutuhan", "kategori_siswa", "kategori", "kondisi", "diagnosis"])
        d_sdur_dig = _find_col(df_siswa, ["durasi_input_digital_detik", "waktu_input_digital_detik"])
        d_sdur_man = _find_col(df_siswa, ["durasi_input_manual_detik", "waktu_input_manual_detik"])
        cols_s = [c for c in [d_snama, d_skat, d_sdur_dig, d_sdur_man] if c and c not in df.columns]
        if cols_s:
            df = df.merge(
                df_siswa[[d_sid] + cols_s].drop_duplicates(subset=[d_sid]),
                left_on=f_sid,
                right_on=d_sid,
                how="left",
            )

    # 3. Join dim_ruangan_clean
    f_rid = _find_col(df, ["ruangan_id", "id_ruangan"])
    d_rid = _find_col(df_ruangan, ["ruangan_id", "id_ruangan"])
    if f_rid and d_rid and not df_ruangan.empty:
        d_rnama = _find_col(df_ruangan, ["nama_ruangan", "ruangan_nama", "nama"])
        d_rkap = _find_col(df_ruangan, ["kapasitas_anak", "kapasitas"])
        cols_r = [c for c in [d_rnama, d_rkap] if c and c not in df.columns]
        if cols_r:
            df = df.merge(
                df_ruangan[[d_rid] + cols_r].drop_duplicates(subset=[d_rid]),
                left_on=f_rid,
                right_on=d_rid,
                how="left",
            )

    # 4. Standarisasi nama kolom utama
    col_aliases = {
        "sesi_id": ["sesi_id", "id_sesi"],
        "tanggal": ["tanggal_sesi", "tanggal", "date", "tgl_sesi", "session_date"],
        "slot_jam": ["jam_mulai", "slot_jam", "slot_waktu", "jam", "jam_sesi", "waktu_sesi", "waktu"],
        "id_siswa": ["siswa_id", "id_siswa", "kode_siswa"],
        "nama_siswa": ["nama_siswa", "siswa_nama", "inisial_siswa"],
        "kategori_siswa": ["kategori_kebutuhan", "kategori_siswa", "kategori", "kondisi", "diagnosis"],
        "jenis_layanan": ["jenis_layanan", "layanan", "jenis_terapi", "program", "spesialisasi"],
        "nama_terapis": ["nama_terapis", "terapis_nama", "terapis", "terapis_id"],
        "nama_ruangan": ["nama_ruangan", "ruangan_nama", "ruangan", "ruangan_id"],
        "status_kehadiran": ["status_kehadiran", "status_sesi", "status", "kehadiran"],
        "is_bentrok": ["is_bentrok_jadwal", "is_bentrok", "bentrok_jadwal"],
        "label_data": ["label_data"],
    }

    rename_map = {}
    lower_cols = {c.lower().strip(): c for c in df.columns}
    for target, candidates in col_aliases.items():
        if target in df.columns:
            continue
        for cand in candidates:
            if cand.lower() in lower_cols:
                rename_map[lower_cols[cand.lower()]] = target
                break
    df = df.rename(columns=rename_map)

    df["tanggal"] = pd.to_datetime(df["tanggal"], errors="coerce")
    df = df.dropna(subset=["tanggal"]).copy()

    hari_map = {0: "Senin", 1: "Selasa", 2: "Rabu", 3: "Kamis", 4: "Jumat", 5: "Sabtu", 6: "Minggu"}
    df["hari"] = df["tanggal"].dt.dayofweek.map(hari_map)
    df["pekan"] = df["tanggal"].dt.to_period("W").dt.start_time

    df["slot_jam"] = df["slot_jam"].astype(str).str.slice(0, 5) if "slot_jam" in df.columns else "09:00"
    if "id_siswa" not in df.columns:
        df["id_siswa"] = [f"SIS-{i:03d}" for i in range(1, len(df) + 1)]
    if "nama_siswa" not in df.columns:
        df["nama_siswa"] = df["id_siswa"]
    df["kategori_siswa"] = df["kategori_siswa"].fillna("Umum").astype(str) if "kategori_siswa" in df.columns else "Umum"
    df["jenis_layanan"] = df["jenis_layanan"].fillna("Layanan Terapi").astype(str) if "jenis_layanan" in df.columns else "Layanan Terapi"
    df["nama_terapis"] = df["nama_terapis"].fillna("Terapis LK Naira").astype(str) if "nama_terapis" in df.columns else "Terapis LK Naira"
    df["nama_ruangan"] = df["nama_ruangan"].fillna("Ruang Terapi").astype(str) if "nama_ruangan" in df.columns else "Ruang Terapi"
    df["label_data"] = df["label_data"].fillna("JADWAL_ASLI + LOG_DUMMY_SESI_12_PEKAN").astype(str) if "label_data" in df.columns else "JADWAL_ASLI + LOG_DUMMY_SESI_12_PEKAN"

    if "is_bentrok" in df.columns:
        df["is_bentrok_flag"] = df["is_bentrok"].astype(str).str.lower().isin(["true", "1", "ya", "yes"])
    else:
        df["is_bentrok_flag"] = df["label_data"].str.contains("BENTROK", case=False, na=False)

    status_norm = {
        "hadir": "Hadir",
        "selesai": "Hadir",
        "completed": "Hadir",
        "present": "Hadir",
        "izin": "Izin (Di-Switch)",
        "sakit": "Izin (Di-Switch)",
        "izin/sakit": "Izin (Di-Switch)",
        "izin (di-switch)": "Izin (Di-Switch)",
        "reschedule": "Izin (Di-Switch)",
        "alpha": "Tanpa Keterangan",
        "alpa": "Tanpa Keterangan",
        "no_show": "Tanpa Keterangan",
        "no-show": "Tanpa Keterangan",
        "tanpa keterangan": "Tanpa Keterangan",
        "tidak hadir tanpa kabar": "Tanpa Keterangan",
        "absen": "Tanpa Keterangan",
        "batal": "Tanpa Keterangan",
    }
    df["status_kehadiran"] = (
        df["status_kehadiran"]
        .astype(str)
        .str.strip()
        .str.lower()
        .map(lambda x: status_norm.get(x, x.title()))
    )

    return df


@st.cache_data(ttl=600)
def load_dashboard_data():
    """Memuat 4 tabel terproses terbaru + kpi_summary_langkah_naira.json."""
    kpi_summary = None
    kpi_path = PROCESSED_DIR / "kpi_summary_langkah_naira.json"
    if kpi_path.exists():
        try:
            kpi_summary = json.loads(kpi_path.read_text(encoding="utf-8"))
        except Exception:
            kpi_summary = None

    tables = {}
    source_label = "Data Terolah (data/processed)"

    db_url = None
    try:
        db_url = st.secrets.get("DATABASE_URL")
    except Exception:
        db_url = os.getenv("DATABASE_URL")

    if db_url:
        try:
            from sqlalchemy import create_engine

            engine = create_engine(db_url)
            for tbl in ["fact_sesi_terapi_clean", "dim_terapis_clean", "dim_siswa_clean", "dim_ruangan_clean"]:
                tables[tbl] = pd.read_sql_table(tbl, engine)
            source_label = "Database Neon PostgreSQL"
        except Exception:
            tables = {}

    if not tables:
        file_map = {
            "fact_sesi_terapi_clean": "fact_sesi_terapi_clean.csv",
            "dim_terapis_clean": "dim_terapis_clean.csv",
            "dim_siswa_clean": "dim_siswa_clean.csv",
            "dim_ruangan_clean": "dim_ruangan_clean.csv",
        }
        for key, fname in file_map.items():
            fpath = PROCESSED_DIR / fname
            tables[key] = pd.read_csv(fpath) if fpath.exists() else pd.DataFrame()
        source_label = "Data Terolah (data/processed/fact_sesi_terapi_clean.csv)"

    df_fact = tables.get("fact_sesi_terapi_clean", pd.DataFrame())
    if df_fact.empty:
        return pd.DataFrame(), tables, "File fact_sesi_terapi_clean.csv tidak ditemukan", kpi_summary

    df_joined = _prepare_star_schema(
        df_fact,
        tables.get("dim_terapis_clean", pd.DataFrame()),
        tables.get("dim_siswa_clean", pd.DataFrame()),
        tables.get("dim_ruangan_clean", pd.DataFrame()),
    )
    return df_joined, tables, source_label, kpi_summary


df_raw, raw_tables, data_source_label, kpi_json = load_dashboard_data()

if df_raw.empty:
    st.error(f"Dataset tidak ditemukan atau kosong di `{PROCESSED_DIR}`.")
    st.stop()


# 3. SIDEBAR FILTER INTERAKTIF (TERMASUK FILTER LABEL & RUANGAN TERBARU)
with st.sidebar:

    st.markdown("#### Pembaruan Sumber Data")
    uploaded_file = st.file_uploader(
        "Unggah Data Terbaru (CSV / XLSX)",
        type=["csv", "xlsx"],
        help="Unggah file fact_sesi_terapi_clean.csv atau file Excel Multi-Sheet untuk Memperbarui Dasbor.",
    )
    if uploaded_file is not None:
        try:
            updated_tables = {k: v.copy() for k, v in raw_tables.items()}
            if uploaded_file.name.lower().endswith(".csv"):
                df_up = pd.read_csv(uploaded_file)
                if _find_col(df_up, ["tanggal_sesi", "tanggal", "date", "tgl_sesi", "session_date"]) is None:
                    st.error("Kolom tanggal sesi tidak ditemukan pada file CSV.")
                else:
                    updated_tables["fact_sesi_terapi_clean"] = df_up
                    raw_tables = updated_tables
                    df_raw = _prepare_star_schema(
                        raw_tables["fact_sesi_terapi_clean"],
                        raw_tables.get("dim_terapis_clean", pd.DataFrame()),
                        raw_tables.get("dim_siswa_clean", pd.DataFrame()),
                        raw_tables.get("dim_ruangan_clean", pd.DataFrame()),
                    )
                    data_source_label = f"File Unggahan ({uploaded_file.name})"
                    st.success(f"Data berhasil dimuat ({len(df_raw):,} sesi).")
            else:
                xls = pd.ExcelFile(uploaded_file)
                sheet_keys = [
                    "fact_sesi_terapi_clean",
                    "dim_terapis_clean",
                    "dim_siswa_clean",
                    "dim_ruangan_clean",
                ]
                matched = [s for s in sheet_keys if s in xls.sheet_names]
                if matched:
                    for s in matched:
                        updated_tables[s] = pd.read_excel(xls, sheet_name=s)
                else:
                    updated_tables["fact_sesi_terapi_clean"] = pd.read_excel(xls, sheet_name=0)

                if _find_col(
                    updated_tables["fact_sesi_terapi_clean"],
                    ["tanggal_sesi", "tanggal", "date", "tgl_sesi", "session_date"],
                ) is None:
                    st.error("Kolom tanggal sesi tidak ditemukan pada file Excel.")
                else:
                    raw_tables = updated_tables
                    df_raw = _prepare_star_schema(
                        raw_tables["fact_sesi_terapi_clean"],
                        raw_tables.get("dim_terapis_clean", pd.DataFrame()),
                        raw_tables.get("dim_siswa_clean", pd.DataFrame()),
                        raw_tables.get("dim_ruangan_clean", pd.DataFrame()),
                    )
                    data_source_label = f"File Unggahan ({uploaded_file.name})"
                    st.success(f"Data Excel berhasil dimuat ({len(df_raw):,} sesi).")
        except Exception as exc:
            st.error(f"Gagal memproses file unggahan: {exc}")

    st.divider()
    st.markdown("#### Filter Data")
    st.caption("Pilih rentang waktu, ruangan, layanan, dan label data untuk menyesuaikan tampilan analitik.")

    min_date = df_raw["tanggal"].min().date()
    max_date = df_raw["tanggal"].max().date()
    date_range = st.date_input(
        "Rentang Tanggal",
        value=(min_date, max_date),
        min_value=min_date,
        max_value=max_date,
    )

    urutan_hari = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]
    available_days = [h for h in urutan_hari if h in df_raw["hari"].unique()]
    selected_days = st.multiselect(
        "Hari Operasional",
        options=available_days,
        default=available_days,
    )

    available_services = sorted(df_raw["jenis_layanan"].unique().tolist())
    selected_services = st.multiselect(
        "Jenis Layanan Terapi",
        options=available_services,
        default=available_services,
    )

    available_rooms = sorted(df_raw["nama_ruangan"].unique().tolist())
    selected_rooms = st.multiselect(
        "Ruangan Terapi",
        options=available_rooms,
        default=available_rooms,
    )

    available_labels = sorted(df_raw["label_data"].unique().tolist())
    selected_labels = st.multiselect(
        "Label Sumber Sesi",
        options=available_labels,
        default=available_labels,
    )

    st.divider()
    st.caption(f"Sumber Data Aktif:\n{data_source_label}")
    if st.button("Perbarui Data", use_container_width=True):
        st.cache_data.clear()
        st.rerun()

if isinstance(date_range, tuple) and len(date_range) == 2:
    start_dt, end_dt = pd.to_datetime(date_range[0]), pd.to_datetime(date_range[1])
else:
    start_dt, end_dt = pd.to_datetime(min_date), pd.to_datetime(max_date)

df = df_raw[
    (df_raw["tanggal"] >= start_dt)
    & (df_raw["tanggal"] <= end_dt)
    & (df_raw["hari"].isin(selected_days))
    & (df_raw["jenis_layanan"].isin(selected_services))
    & (df_raw["nama_ruangan"].isin(selected_rooms))
    & (df_raw["label_data"].isin(selected_labels))
].copy()


# 4. HEADER & KARTU RINGKASAN KPI
st.markdown(
    """
    <div class="ln-header">
        <h2>Analitik Operasional & Kehadiran Siswa</h2>
        <p>LK Naira Kencana - Monitoring Layanan Terapi, Okupansi Ruangan & Audit Jadwal</p>
    </div>
    """,
    unsafe_allow_html=True,
)

if df.empty:
    st.warning("Tidak ada data sesi yang sesuai dengan filter terpilih. Silakan sesuaikan filter pada panel kiri.")
    st.stop()

total_sesi = len(df)
total_siswa = df["id_siswa"].nunique()
hadir_count = int((df["status_kehadiran"] == "Hadir").sum())
alpha_count = int((df["status_kehadiran"] == "Tanpa Keterangan").sum())
bentrok_count = int(df["is_bentrok_flag"].sum())

attendance_rate = (hadir_count / total_sesi * 100) if total_sesi else 0.0
noshow_rate = (alpha_count / total_sesi * 100) if total_sesi else 0.0

jml_terapis = max(df["nama_terapis"].nunique(), 1)
jml_ruangan = max(df["nama_ruangan"].nunique(), 1)
avg_sesi_terapis = total_sesi / jml_terapis

# Hitung perbandingan paruh periode terkini vs paruh periode sebelumnya
span_days = (end_dt - start_dt).days
if span_days >= 1:
    mid_dt = start_dt + pd.Timedelta(days=span_days / 2)
    df_prev = df[df["tanggal"] <= mid_dt]
    df_curr = df[df["tanggal"] > mid_dt]
else:
    df_prev = pd.DataFrame(columns=df.columns)
    df_curr = df.copy()

prev_sesi = len(df_prev)
curr_sesi = len(df_curr)
pct_sesi = ((curr_sesi - prev_sesi) / prev_sesi * 100) if prev_sesi > 0 else 0.0

prev_beban = (prev_sesi / max(df_prev["nama_terapis"].nunique(), 1)) if prev_sesi > 0 else 0.0
curr_beban = (curr_sesi / max(df_curr["nama_terapis"].nunique(), 1)) if curr_sesi > 0 else 0.0
diff_beban = curr_beban - prev_beban
pct_beban = ((curr_beban - prev_beban) / prev_beban * 100) if prev_beban > 0 else 0.0

TARGET_KEHADIRAN = 85.0
diff_target_hadir = attendance_rate - TARGET_KEHADIRAN

df_siswa_tbl = raw_tables.get("dim_siswa_clean", pd.DataFrame())
col_dig = _find_col(df_siswa_tbl, ["durasi_input_digital_detik", "waktu_input_digital_detik"]) if not df_siswa_tbl.empty else None
col_man = _find_col(df_siswa_tbl, ["durasi_input_manual_detik", "waktu_input_manual_detik"]) if not df_siswa_tbl.empty else None
if col_dig and col_man:
    avg_dig = pd.to_numeric(df_siswa_tbl[col_dig], errors="coerce").mean()
    avg_man = pd.to_numeric(df_siswa_tbl[col_man], errors="coerce").mean()
    efisiensi_pct = ((avg_man - avg_dig) / avg_man * 100) if pd.notna(avg_man) and avg_man > 0 else 0.0
else:
    efisiensi_pct = float(kpi_json.get("bq5_efisiensi_persen", 72.5)) if isinstance(kpi_json, dict) else 72.5

k1, k2, k3, k4, k5 = st.columns(5)
k1.metric(
    "Total Sesi & Siswa",
    f"{total_sesi:,} Sesi",
    f"{pct_sesi:+.1f}% vs Periode Lalu ({total_siswa} siswa)",
)
k2.metric(
    "Tingkat Kehadiran",
    f"{attendance_rate:.1f}%",
    f"{diff_target_hadir:+.1f}% vs Target {TARGET_KEHADIRAN:.0f}%",
)
k3.metric(
    "Beban Terapis",
    f"{avg_sesi_terapis:.1f} Sesi",
    f"{pct_beban:+.1f}% ({diff_beban:+.1f} Sesi) vs Periode Lalu",
)
k4.metric(
    "Audit Bentrok Jadwal",
    f"{bentrok_count} Sesi",
    "0 Bentrok (Target tercapai)" if bentrok_count == 0 else f"+{bentrok_count} dari Batas Target (0)",
    delta_color="normal" if bentrok_count == 0 else "inverse",
)
k5.metric(
    "Efisiensi Pencatatan",
    f"{efisiensi_pct:.1f}%",
    f"+{efisiensi_pct:.1f}% Lebih Cepat vs Manual",
)
st.markdown("")


# 5. FUNGSI BANTU GRAFIK & TABEL TERANG
def _style_plotly(fig: go.Figure, height: int = 380) -> go.Figure:
    fig.update_layout(
        template="plotly_white",
        paper_bgcolor="#FFFFFF",
        plot_bgcolor="#FFFFFF",
        font=dict(color="#1E293B", size=12),
        title_font=dict(size=14, color="#0F172A"),
        legend=dict(
            font=dict(color="#1E293B", size=11),
            title=dict(font=dict(color="#0F172A", size=12)),
        ),
        height=height,
        margin=dict(l=20, r=20, t=52, b=20),
    )
    fig.update_xaxes(
        showgrid=False,
        linecolor="#CBD5E1",
        title_font=dict(color="#1E293B", size=12),
        tickfont=dict(color="#334155", size=11),
    )
    fig.update_yaxes(
        gridcolor="#F1F5F9",
        linecolor="#CBD5E1",
        title_font=dict(color="#1E293B", size=12),
        tickfont=dict(color="#334155", size=11),
    )
    return fig


def _render_clean_table(df_table: pd.DataFrame, status_col: str | None = None) -> None:
    headers = "".join(f"<th>{col}</th>" for col in df_table.columns)
    rows_html = []
    for _, row in df_table.iterrows():
        cells = []
        for col in df_table.columns:
            val = row[col]
            if status_col and col == status_col:
                if val in ("Perlu Tindak Lanjut", "Bentrok / Switch"):
                    cell_html = f'<span class="badge-high">{val}</span>'
                elif val == "Pantau Berkala":
                    cell_html = f'<span class="badge-med">{val}</span>'
                else:
                    cell_html = f'<span class="badge-ok">{val}</span>'
                cells.append(f"<td>{cell_html}</td>")
            else:
                cells.append(f"<td>{val}</td>")
        rows_html.append(f"<tr>{''.join(cells)}</tr>")

    html = f"""
    <div class="clean-table-wrap">
        <table class="clean-table">
            <thead><tr>{headers}</tr></thead>
            <tbody>{''.join(rows_html)}</tbody>
        </table>
    </div>
    """
    st.markdown(html, unsafe_allow_html=True)


# 6. TAB ANALISIS PERTANYAAN BISNIS
tab1, tab2, tab3, tab4, tab5 = st.tabs(
    [
        "Tren Kehadiran",
        "Kepadatan Jadwal & Ruangan",
        "Performa Layanan",
        "Beban Terapis & Audit Bentrok",
        "Pemantauan Siswa & Efisiensi",
    ]
)

with tab1:
    col_left, col_right = st.columns([2.1, 1])

    with col_left:
        weekly = (
            df.groupby("pekan")
            .agg(
                total=("id_siswa", "count"),
                hadir=("status_kehadiran", lambda s: (s == "Hadir").sum()),
                alpha=("status_kehadiran", lambda s: (s == "Tanpa Keterangan").sum()),
            )
            .reset_index()
        )
        weekly["pct_hadir"] = (weekly["hadir"] / weekly["total"] * 100).round(1)
        weekly["pct_alpha"] = (weekly["alpha"] / weekly["total"] * 100).round(1)

        fig_trend = go.Figure()
        fig_trend.add_trace(
            go.Scatter(
                x=weekly["pekan"],
                y=weekly["pct_hadir"],
                mode="lines+markers",
                name="Hadir (%)",
                line=dict(color=BRAND_PRIMARY, width=2.5),
                marker=dict(size=6, color=BRAND_PRIMARY),
            )
        )
        fig_trend.add_trace(
            go.Scatter(
                x=weekly["pekan"],
                y=weekly["pct_alpha"],
                mode="lines+markers",
                name="Tanpa Keterangan (%)",
                line=dict(color=COLOR_ALPHA, width=2, dash="dot"),
                marker=dict(size=5, color=COLOR_ALPHA),
            )
        )
        fig_trend.add_hline(
            y=85,
            line_dash="dash",
            line_color="#94A3B8",
            annotation_text="Target Kehadiran (85%)",
            annotation_font=dict(color="#475569", size=11),
            annotation_position="bottom right",
        )
        fig_trend.update_layout(
            title="Tren Mingguan Tingkat Kehadiran & Tanpa Keterangan (%)",
            xaxis_title="Pekan Layanan",
            yaxis_title="Persentase (%)",
            yaxis=dict(range=[0, 105]),
            hovermode="x unified",
        )
        fig_trend = _style_plotly(fig_trend, 380)
        fig_trend.update_layout(
            legend=dict(
                orientation="h",
                yanchor="bottom",
                y=1.02,
                xanchor="right",
                x=1,
                font=dict(color="#1E293B", size=11),
            )
        )
        st.plotly_chart(fig_trend, use_container_width=True, config=PLOT_CONFIG)

    with col_right:
        status_dist = df["status_kehadiran"].value_counts().reset_index()
        status_dist.columns = ["Status", "Jumlah Sesi"]
        color_map_status = {
            "Hadir": BRAND_PRIMARY,
            "Izin (Di-Switch)": "#A78BFA",
            "Tanpa Keterangan": COLOR_ALPHA,
        }
        fig_donut = px.pie(
            status_dist,
            names="Status",
            values="Jumlah Sesi",
            hole=0.58,
            color="Status",
            color_discrete_map=color_map_status,
            title="Proporsi Total Status Kehadiran",
        )
        fig_donut.update_traces(
            textposition="inside",
            textinfo="percent+label",
            textfont=dict(color="#FFFFFF", size=11),
        )
        fig_donut = _style_plotly(fig_donut, 380)
        fig_donut.update_layout(showlegend=False)
        st.plotly_chart(fig_donut, use_container_width=True, config=PLOT_CONFIG)

    
with tab2:
    c_heat, c_room = st.columns([1.45, 1])

    with c_heat:
        pivot_heat = (
            df.pivot_table(
                index="slot_jam",
                columns="hari",
                values="id_siswa",
                aggfunc="count",
                fill_value=0,
            )
            .reindex(columns=[h for h in urutan_hari if h in df["hari"].unique()])
            .sort_index()
        )
        fig_heat = px.imshow(
            pivot_heat,
            text_auto=True,
            aspect="auto",
            color_continuous_scale=["#F1F5F9", "#9F91CC", "#2D2258"],
            labels=dict(x="Hari Operasional", y="Slot Jam", color="Jumlah Sesi"),
            title="Kepadatan Sesi Berdasarkan Hari dan Slot Jam",
        )
        fig_heat = _style_plotly(fig_heat, 390)
        st.plotly_chart(fig_heat, use_container_width=True, config=PLOT_CONFIG)

    with c_room:
        room_df = (
            df.groupby("nama_ruangan")
            .agg(
                total_sesi=("id_siswa", "count"),
                sesi_bentrok=("is_bentrok_flag", "sum"),
            )
            .reset_index()
            .sort_values("total_sesi", ascending=False)
        )
        max_room_val = room_df["total_sesi"].max()
        room_colors = [
            BRAND_PRIMARY if val == max_room_val else "#C4B5FD"
            for val in room_df["total_sesi"]
        ]

        fig_room = px.bar(
            room_df,
            x="nama_ruangan",
            y="total_sesi",
            text="total_sesi",
            title="Okupansi Penggunaan per Ruangan",
            labels={"nama_ruangan": "Ruangan", "total_sesi": "Total Sesi"},
        )
        fig_room.update_traces(
            marker_color=room_colors,
            textposition="outside",
            textfont=dict(color="#0F172A", size=11),
        )
        fig_room = _style_plotly(fig_room, 390)
        fig_room.update_layout(
            showlegend=False,
            yaxis=dict(range=[0, max_room_val * 1.18]),
        )
        st.plotly_chart(fig_room, use_container_width=True, config=PLOT_CONFIG)

with tab3:
    srv_summary = (
        df.groupby("jenis_layanan")
        .agg(
            total_sesi=("id_siswa", "count"),
            siswa_unik=("id_siswa", "nunique"),
            tingkat_hadir=("status_kehadiran", lambda s: round((s == "Hadir").mean() * 100, 1)),
        )
        .reset_index()
        .sort_values("total_sesi", ascending=False)
    )

    c_srv1, c_srv2 = st.columns(2)
    with c_srv1:
        max_srv_sesi = srv_summary["total_sesi"].max()
        srv_sesi_colors = [
            BRAND_PRIMARY if val == max_srv_sesi else "#C4B5FD"
            for val in srv_summary["total_sesi"]
        ]
        fig_srv_bar = px.bar(
            srv_summary,
            x="jenis_layanan",
            y="total_sesi",
            text="total_sesi",
            title="Volume Sesi Berdasarkan Jenis Layanan",
            labels={"jenis_layanan": "Jenis Layanan", "total_sesi": "Total Sesi"},
        )
        fig_srv_bar.update_traces(
            marker_color=srv_sesi_colors,
            textposition="outside",
            textfont=dict(color="#0F172A", size=11),
        )
        fig_srv_bar = _style_plotly(fig_srv_bar, 360)
        fig_srv_bar.update_layout(
            showlegend=False,
            yaxis=dict(range=[0, max_srv_sesi * 1.15]),
        )
        st.plotly_chart(fig_srv_bar, use_container_width=True, config=PLOT_CONFIG)

    with c_srv2:
        max_srv_rate = srv_summary["tingkat_hadir"].max()
        srv_rate_colors = [
            BRAND_PRIMARY if val == max_srv_rate else "#C4B5FD"
            for val in srv_summary["tingkat_hadir"]
        ]
        fig_srv_rate = px.bar(
            srv_summary,
            x="jenis_layanan",
            y="tingkat_hadir",
            text="tingkat_hadir",
            title="Tingkat Kehadiran (%) per Jenis Layanan",
            labels={"jenis_layanan": "Jenis Layanan", "tingkat_hadir": "Kehadiran (%)"},
        )
        fig_srv_rate.update_traces(
            marker_color=srv_rate_colors,
            textposition="outside",
            textfont=dict(color="#0F172A", size=11),
        )
        fig_srv_rate = _style_plotly(fig_srv_rate, 360)
        fig_srv_rate.update_layout(
            showlegend=False,
            yaxis=dict(range=[0, 112]),
        )
        st.plotly_chart(fig_srv_rate, use_container_width=True, config=PLOT_CONFIG)

    srv_display = srv_summary.rename(
        columns={
            "jenis_layanan": "Jenis Layanan",
            "total_sesi": "Total Sesi",
            "siswa_unik": "Jumlah Siswa",
            "tingkat_hadir": "Tingkat Kehadiran (%)",
        }
    )
    _render_clean_table(srv_display)

with tab4:
    jml_pekan = max(df["pekan"].nunique(), 1)
    therapist_df = (
        df.groupby(["nama_terapis", "jenis_layanan"])
        .agg(
            total_sesi=("id_siswa", "count"),
            sesi_hadir=("status_kehadiran", lambda s: (s == "Hadir").sum()),
            siswa_ditangani=("id_siswa", "nunique"),
        )
        .reset_index()
    )
    therapist_df["rata_sesi_per_pekan"] = (therapist_df["total_sesi"] / jml_pekan).round(1)
    therapist_df = therapist_df.sort_values("total_sesi", ascending=True)

    # Satu warna utama per bidang layanan; sorotan tertinggi diatur lewat opacity
    SERVICE_BASE_COLORS = {
        "Terapi ABA": "#2D2258",
        "Terapi Wicara": "#1D4ED8",
        "Sensory Integration (SI)": "#0D9488",
    }
    FALLBACK_COLORS = ["#2D2258", "#1D4ED8", "#0D9488", "#D97706", "#DC2626"]

    max_per_srv = therapist_df.groupby("jenis_layanan")["total_sesi"].transform("max")
    therapist_df["is_peak"] = therapist_df["total_sesi"] == max_per_srv

    unique_srvs = sorted(therapist_df["jenis_layanan"].unique().tolist())
    srv_color_map = {
        srv: SERVICE_BASE_COLORS.get(srv, FALLBACK_COLORS[i % len(FALLBACK_COLORS)])
        for i, srv in enumerate(unique_srvs)
    }

    bar_colors = [srv_color_map[srv] for srv in therapist_df["jenis_layanan"]]
    bar_opacities = [1.0 if peak else 0.35 for peak in therapist_df["is_peak"]]

    fig_therapist = go.Figure()
    fig_therapist.add_trace(
        go.Bar(
            x=therapist_df["total_sesi"],
            y=therapist_df["nama_terapis"],
            orientation="h",
            text=therapist_df["total_sesi"],
            textposition="outside",
            textfont=dict(color="#0F172A", size=11),
            marker=dict(color=bar_colors, opacity=bar_opacities),
            customdata=therapist_df[["jenis_layanan", "rata_sesi_per_pekan", "siswa_ditangani"]].values,
            hovertemplate=(
                "<b>%{y}</b><br>"
                "Bidang Layanan: %{customdata[0]}<br>"
                "Total Sesi: %{x} sesi (%{customdata[1]} sesi/pekan)<br>"
                "Siswa Ditangani: %{customdata[2]} siswa<extra></extra>"
            ),
            showlegend=False,
        )
    )

    # Legenda bidang layanan dengan warna solid asli (opacity 1.0)
    for srv in unique_srvs:
        fig_therapist.add_trace(
            go.Bar(
                x=[None],
                y=[None],
                orientation="h",
                name=srv,
                marker=dict(color=srv_color_map[srv], opacity=1.0),
                showlegend=True,
            )
        )

    fig_therapist = _style_plotly(fig_therapist, 380)
    fig_therapist.update_layout(
        title="Distribusi Total Sesi Terjadwal per Terapis",
        xaxis_title="Total Sesi",
        yaxis_title="Nama Terapis",
        barmode="overlay",
        xaxis=dict(range=[0, therapist_df["total_sesi"].max() * 1.15]),
        legend=dict(
            title=dict(text="Bidang Layanan", font=dict(color="#0F172A", size=12)),
            font=dict(color="#1E293B", size=11),
        ),
        margin=dict(l=20, r=35, t=52, b=20),
    )
    st.plotly_chart(fig_therapist, use_container_width=True, config=PLOT_CONFIG)

    st.markdown("#### Audit Deteksi Bentrok Jadwal & Switch Ruangan")

    df_audit = df.copy()
    df_audit["_jml_ruangan"] = df_audit.groupby(["tanggal", "slot_jam", "nama_ruangan"])["tanggal"].transform("count")
    df_audit["_jml_terapis"] = df_audit.groupby(["tanggal", "slot_jam", "nama_terapis"])["tanggal"].transform("count")

    df_bentrok = df_audit[df_audit["is_bentrok_flag"]].copy()

    def _label_audit(row):
        bentrok_r = row["_jml_ruangan"] > 1
        bentrok_t = row["_jml_terapis"] > 1
        if bentrok_r and bentrok_t:
            return "Bentrok Ruangan & Terapis"
        if bentrok_r:
            return "Bentrok Ruangan"
        if bentrok_t:
            return "Bentrok Terapis"
        return "Switch Sesi"

    if df_bentrok.empty:
        st.info("Tidak ditemukan Sesi dengan Status Bentrok/Switch pada Filter Aktif.")
    else:
        df_bentrok["Status Audit"] = df_bentrok.apply(_label_audit, axis=1)
        df_bentrok = df_bentrok.sort_values(by=["tanggal", "slot_jam", "nama_ruangan", "nama_terapis"])

        filter_audit = st.radio(
            "Tampilkan Kategori Audit:",
            ["Semua", "Bentrok Jadwal", "Switch Sesi"],
            horizontal=True,
            key="filter_kategori_audit",
        )
        if filter_audit == "Bentrok Jadwal":
            df_bentrok = df_bentrok[df_bentrok["Status Audit"].str.startswith("Bentrok")]
        elif filter_audit == "Switch Sesi":
            df_bentrok = df_bentrok[df_bentrok["Status Audit"] == "Switch Sesi"]

        if df_bentrok.empty:
            st.info(f"Tidak ada data untuk kategori '{filter_audit}' pada filter saat ini.")
        else:
            col_siswa = next((c for c in ["nama_siswa", "siswa_id", "id_siswa"] if c in df_bentrok.columns), None)
            data_tabel = {
                "Tanggal": df_bentrok["tanggal"].dt.strftime("%Y-%m-%d"),
                "Hari & Jam": df_bentrok["hari"] + " (" + df_bentrok["slot_jam"] + ")",
            }
            if col_siswa:
                data_tabel["Siswa"] = df_bentrok[col_siswa]
            data_tabel.update({
                "Terapis": df_bentrok["nama_terapis"],
                "Ruangan": df_bentrok["nama_ruangan"],
                "Layanan": df_bentrok["jenis_layanan"],
                "Tag Data": df_bentrok["label_data"],
                "Status Audit": df_bentrok["Status Audit"],
            })

            bentrok_view = pd.DataFrame(data_tabel)
            _render_clean_table(bentrok_view, status_col="Status Audit")


    st.markdown("#### Rekomendasi Pindah Ruangan")
    st.markdown(
        '<div style="background-color:#FFFFFF; border:1px solid #E2E8F0; border-left:4px solid #2D2258; '
        'border-radius:8px; padding:14px 18px; margin:6px 0 14px 0; color:#334155; font-size:0.86rem; line-height:1.6;">'
        '<div style="font-weight:600; color:#0F172A; margin-bottom:6px;">Ketentuan Penggunaan Rekomendasi</div>'
        '<ul style="margin:0; padding-left:18px;">'
        '<li style="margin-bottom:4px;"><b>Kapasitas Ruangan:</b> Menyediakan Saran Ruangan Pengganti untuk Sesi yang Melebihi Kapasitas Ruangan saat Ini.</li>'
        '<li style="margin-bottom:4px;"><b>Batasan Bentrok Terapis:</b> Bentrok Jadwal Terapis tidak dapat diselesaikan hanya dengan Pindah Ruangan (perlu penyesuaian jam atau terapis).</li>'
        '<li><b>Wewenang Admin:</b> Rekomendasi dihitung berdasarkan Sumber Data Aktif dan Keputusan Akhir tetap berada di tangan Admin.</li>'
        '</ul>'
        '</div>',
        unsafe_allow_html=True,
    )
    rek = None
    try:
        from rekomendasi_ruangan import rekomendasi_untuk_bentrok

        rek = rekomendasi_untuk_bentrok(
            raw_tables["fact_sesi_terapi_clean"],
            raw_tables["dim_ruangan_clean"],
        )
        if not rek.empty:
            nama_ruang = raw_tables["dim_ruangan_clean"].set_index("ruangan_id")["nama_ruangan"]
            rek["ruangan_asal"] = rek["ruangan_id"].map(nama_ruang).fillna(rek["ruangan_id"])
            tgl_rek = pd.to_datetime(rek["tanggal_sesi"])
            rek = rek[(tgl_rek >= df["tanggal"].min()) & (tgl_rek <= df["tanggal"].max())]
    except Exception as exc:
        st.info(f"Rekomendasi ruangan belum dapat dihitung: {exc}")

    if rek is not None:
        if rek.empty:
            st.success("Tidak ada sesi yang melebihi kapasitas ruangan pada rentang tanggal aktif.")
        else:
            st.dataframe(
                rek[[
                    "tanggal_sesi", "jam_mulai", "jam_selesai", "ruangan_asal",
                    "jenis_terapi", "rekomendasi_nama_ruangan", "alternatif_lain",
                    "alasan", "catatan",
                ]].rename(columns={
                    "tanggal_sesi": "Tanggal", "jam_mulai": "Mulai", "jam_selesai": "Selesai",
                    "ruangan_asal": "Ruangan Saat Ini", "jenis_terapi": "Layanan",
                    "rekomendasi_nama_ruangan": "Rekomendasi Ruangan",
                    "alternatif_lain": "Alternatif (ID)", "alasan": "Alasan", "catatan": "Catatan",
                }),
                use_container_width=True,
                hide_index=True,
            )


with tab5:
    risk_df = (
        df.groupby(["id_siswa", "nama_siswa", "kategori_siswa"])
        .agg(
            layanan_diikuti=("jenis_layanan", lambda s: ", ".join(sorted(s.unique()))),
            total_jadwal=("tanggal", "count"),
            hadir=("status_kehadiran", lambda s: (s == "Hadir").sum()),
            alpha=("status_kehadiran", lambda s: (s == "Tanpa Keterangan").sum()),
        )
        .reset_index()
    )
    risk_df["rasio_hadir_pct"] = (risk_df["hadir"] / risk_df["total_jadwal"] * 100).round(1)

    def _label_risiko(row: pd.Series) -> str:
        if row["alpha"] >= 3 or row["rasio_hadir_pct"] < 75:
            return "Perlu Tindak Lanjut"
        if row["alpha"] >= 1 or row["rasio_hadir_pct"] < 85:
            return "Pantau Berkala"
        return "Stabil"

    risk_df["status_monitoring"] = risk_df.apply(_label_risiko, axis=1)
    risk_df = risk_df.sort_values(["alpha", "rasio_hadir_pct"], ascending=[False, True])

    STATUS_COLORS_TAB5 = {
        "Perlu Tindak Lanjut": "#DC2626",
        "Pantau Berkala": "#D97706",
        "Stabil": "#0D9488",
    }

    # Paling memenuhi (kehadiran tertinggi, alpha terendah) berada di baris akhir -> tampil paling atas
    chart_risk_df = risk_df.sort_values(
        ["rasio_hadir_pct", "alpha"], ascending=[True, False]
    ).copy()

    max_pct_per_status = chart_risk_df.groupby("status_monitoring")["rasio_hadir_pct"].transform("max")
    chart_risk_df["is_peak"] = chart_risk_df["rasio_hadir_pct"] == max_pct_per_status

    bar_colors_t5 = [
        STATUS_COLORS_TAB5.get(st, "#2D2258") for st in chart_risk_df["status_monitoring"]
    ]
    bar_opacities_t5 = [1.0 if peak else 0.35 for peak in chart_risk_df["is_peak"]]

    fig_risk = go.Figure()
    fig_risk.add_trace(
        go.Bar(
            x=chart_risk_df["rasio_hadir_pct"],
            y=chart_risk_df["nama_siswa"],
            orientation="h",
            text=chart_risk_df["rasio_hadir_pct"].map(lambda v: f"{v:.1f}%")
            + " ("
            + chart_risk_df["alpha"].astype(str)
            + " alpha)",
            textposition="outside",
            textfont=dict(color="#0F172A", size=11),
            marker=dict(color=bar_colors_t5, opacity=bar_opacities_t5),
            customdata=list(
                zip(
                    chart_risk_df["id_siswa"],
                    chart_risk_df["kategori_siswa"],
                    chart_risk_df["hadir"],
                    chart_risk_df["total_jadwal"],
                    chart_risk_df["alpha"],
                    chart_risk_df["status_monitoring"],
                )
            ),
            hovertemplate=(
                "<b>%{y}</b> (%{customdata[0]} • %{customdata[1]})<br>"
                "Kehadiran: <b>%{x:.1f}%</b> (%{customdata[2]}/%{customdata[3]} sesi)<br>"
                "Tanpa Keterangan: %{customdata[4]} sesi<br>"
                "Status: %{customdata[5]}<extra></extra>"
            ),
            showlegend=False,
        )
    )

    fig_risk.add_vline(
        x=85.0,
        line_dash="dash",
        line_color="#2D2258",
        line_width=1.5,
        annotation_text="Batas 85%",
        annotation_position="top right",
        annotation_font=dict(color="#2D2258", size=11),
    )

    for st_label, st_color in STATUS_COLORS_TAB5.items():
        fig_risk.add_trace(
            go.Bar(
                x=[None],
                y=[None],
                orientation="h",
                name=st_label,
                marker=dict(color=st_color, opacity=1.0),
                showlegend=True,
            )
        )

    fig_risk = _style_plotly(fig_risk, max(320, len(chart_risk_df) * 34 + 85))
    fig_risk.update_layout(
        title="Tingkat Kehadiran & Status Risiko per Siswa (Sorotan Tertinggi per Status)",
        xaxis_title="Tingkat Kehadiran (%)",
        yaxis_title="Nama Siswa",
        barmode="overlay",
        xaxis=dict(range=[0, 122]),
        legend=dict(
            title=dict(text="Status Pemantauan", font=dict(color="#0F172A", size=12)),
            font=dict(color="#1E293B", size=11),
        ),
        margin=dict(l=20, r=35, t=52, b=20),
    )
    st.plotly_chart(fig_risk, use_container_width=True, config=PLOT_CONFIG)

    st.markdown("#### Daftar Pemantauan Kehadiran Siswa")
    st.caption(
        f"Diagregasi per Siswa berdasarkan Data Terbaru ({total_siswa} Siswa Aktif) untuk Prioritas Komunikasi Tindak Lanjut."
    )

    display_risk = risk_df[
        [
            "id_siswa",
            "nama_siswa",
            "kategori_siswa",
            "layanan_diikuti",
            "total_jadwal",
            "hadir",
            "alpha",
            "rasio_hadir_pct",
            "status_monitoring",
        ]
    ].rename(
        columns={
            "id_siswa": "ID Siswa",
            "nama_siswa": "Nama Siswa",
            "kategori_siswa": "Kategori",
            "layanan_diikuti": "Layanan Diikuti",
            "total_jadwal": "Total Sesi",
            "hadir": "Hadir",
            "alpha": "Tanpa Keterangan",
            "rasio_hadir_pct": "Kehadiran (%)",
            "status_monitoring": "Status Pemantauan",
        }
    )

    _render_clean_table(display_risk, status_col="Status Pemantauan")

    def _buat_laporan_excel(df_monitoring: pd.DataFrame, df_sesi: pd.DataFrame) -> bytes:
        output = BytesIO()

        df_sesi_export = df_sesi.copy()
        if "tanggal" in df_sesi_export.columns and pd.api.types.is_datetime64_any_dtype(df_sesi_export["tanggal"]):
            df_sesi_export["tanggal"] = df_sesi_export["tanggal"].dt.strftime("%Y-%m-%d")
        if "pekan" in df_sesi_export.columns and pd.api.types.is_datetime64_any_dtype(df_sesi_export["pekan"]):
            df_sesi_export["pekan"] = df_sesi_export["pekan"].dt.strftime("%Y-%m-%d")

        kolom_bersih = [c for c in df_sesi_export.columns if not str(c).startswith("_")]
        df_sesi_export = df_sesi_export[kolom_bersih]

        df_ringkasan = pd.DataFrame({
            "Metrik Operasional": [
                "Total Sesi Terfilter",
                "Total Siswa Aktif",
                "Tingkat Kehadiran (%)",
                "Total Temuan Bentrok / Switch",
                "Efisiensi Pencatatan (%)",
            ],
            "Nilai": [
                total_sesi,
                total_siswa,
                round(attendance_rate, 1),
                bentrok_count,
                round(efisiensi_pct, 1),
            ],
        })

        with pd.ExcelWriter(output, engine="openpyxl") as writer:
            df_monitoring.to_excel(writer, sheet_name="Monitoring_Siswa", index=False)
            df_ringkasan.to_excel(writer, sheet_name="Ringkasan_KPI", index=False)
            df_sesi_export.to_excel(writer, sheet_name="Data_Sesi_Lengkap", index=False)

            for sheet_name in writer.sheets:
                ws = writer.sheets[sheet_name]
                for col in ws.columns:
                    max_len = max(len(str(cell.value or "")) for cell in col)
                    ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 42)

        return output.getvalue()

    excel_export = _buat_laporan_excel(display_risk, df)
    st.download_button(
        label="Unduh Laporan Lengkap (Excel)",
        data=excel_export,
        file_name="laporan_operasional_langkah_naira.xlsx",
        mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )