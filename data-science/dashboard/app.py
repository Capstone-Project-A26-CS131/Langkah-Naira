import base64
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
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap');

    /* Token desain yang diselaraskan dengan theme.css & component.css */
    :root {{
        color-scheme: light !important;
        --page-bg: #F0E8FF;
        --page-blue: #0077B6;
        --page-blue-dark: #005F92;
        --surface-card: #FFFFFF;
        --surface-border: #DCE8F5;
        --action-green: #22B559;
        --action-green-hover: #1C9E4C;
        --action-yellow: #FFF2BC;
        --action-yellow-border: #F2E3A9;
        --action-yellow-text: #6A571B;
        --plum-heading: #2A2345;
        --plum-accent: #524480;
        --plum-soft: #F3EEFA;
    }}

    /* Kanvas utama bernuansa Soft Lavender (#F0E8FF) sesuai .dashboard-content */
    html, body, .stApp, [data-testid="stAppViewContainer"], [data-testid="stMain"] {{
        background-color: var(--page-bg) !important;
        color: #334155 !important;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
    }}

    h1, h2, h3, h4, .ln-title {{
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        letter-spacing: -0.02em;
    }}

    /* Sidebar bergaya .admin-sidebar (#0077B6) dari theme.css */
    section[data-testid="stSidebar"] {{
        background-color: var(--page-blue) !important;
        border-right: 1px solid rgba(255, 255, 255, 0.16) !important;
    }}
    section[data-testid="stSidebar"] h1,
    section[data-testid="stSidebar"] h2,
    section[data-testid="stSidebar"] h3,
    section[data-testid="stSidebar"] h4,
    section[data-testid="stSidebar"] p,
    section[data-testid="stSidebar"] label,
    section[data-testid="stSidebar"] div[data-testid="stMarkdownContainer"] {{
        color: #FFFFFF !important;
    }}
    section[data-testid="stSidebar"] div[data-testid="stCaptionContainer"],
    section[data-testid="stSidebar"] div[data-testid="stCaptionContainer"] p,
    section[data-testid="stSidebar"] small {{
        color: rgba(255, 255, 255, 0.85) !important;
        opacity: 1 !important;
    }}
    section[data-testid="stSidebar"] hr {{
        border-color: rgba(255, 255, 255, 0.2) !important;
        margin: 1rem 0 !important;
    }}

    /* Kartu identitas merek di bagian atas Sidebar (.admin-brand) */
    .ln-sidebar-brand {{
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.35rem 0 0.75rem 0;
        margin-bottom: 0.5rem;
        border-bottom: 1px solid rgba(255, 255, 255, 0.18);
    }}
    .ln-logo-mark {{
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border-radius: 12px;
        background-color: rgba(255, 255, 255, 0.22);
        color: #FFFFFF;
        font-family: 'Plus Jakarta Sans', sans-serif;
        font-weight: 800;
        font-size: 0.95rem;
        flex-shrink: 0;
    }}
    .ln-logo-img {{
        width: 44px;
        height: 44px;
        border-radius: 50%;
        object-fit: cover;
        background-color: transparent;
        flex-shrink: 0;
        display: block;
    }}
    .ln-sidebar-brand strong {{
        display: block;
        font-family: 'Plus Jakarta Sans', sans-serif;
        font-size: 0.92rem;
        font-weight: 700;
        color: #FFFFFF;
        line-height: 1.2;
    }}
    .ln-sidebar-brand small {{
        display: block;
        margin-top: 2px;
        font-size: 0.65rem;
        font-weight: 600;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.78) !important;
    }}

    /* Kotak informasi sumber data aktif di Sidebar (.sidebar-tip) */
    .ln-sidebar-tip {{
        background-color: rgba(255, 255, 255, 0.15);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 12px;
        padding: 0.75rem 0.85rem;
        font-size: 0.75rem;
        line-height: 1.5;
        color: rgba(255, 255, 255, 0.92);
        margin-bottom: 0.75rem;
    }}
    .ln-sidebar-tip strong {{
        display: block;
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: rgba(255, 255, 255, 0.75);
        margin-bottom: 2px;
    }}

    /* Widget DateInput & MultiSelect di Sidebar tampil bersih putih (#FFFFFF) */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] > div > div,
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"],
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] > div > div,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div,
    section[data-testid="stSidebar"] div[data-baseweb="input"],
    section[data-testid="stSidebar"] div[data-baseweb="select"] > div {{
        background-color: #FFFFFF !important;
        background: #FFFFFF !important;
        border: 1px solid var(--surface-border) !important;
        border-radius: 10px !important;
        color: #1E293B !important;
    }}

    /* Label judul "Rentang Tanggal" tetap putih seperti "Hari Operasional" */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] label,
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-testid="stWidgetLabel"],
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-testid="stWidgetLabel"] * {{
        color: #FFFFFF !important;
        -webkit-text-fill-color: #FFFFFF !important;
        opacity: 1 !important;
    }}

    /* Teks tanggal di dalam kotak input putih tetap gelap agar kontras */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"] *,
    section[data-testid="stSidebar"] [data-testid="stDateInput"] input {{
        color: #1E293B !important;
        -webkit-text-fill-color: #1E293B !important;
        opacity: 1 !important;
        font-weight: 500 !important;
    }}

    /* Bersihkan pembungkus & border ikon kalender serta chevron multiselect */
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"] > div:not(:first-child),
    section[data-testid="stSidebar"] [data-testid="stDateInput"] [data-baseweb="input"] > div:not(:first-child) *,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child *,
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

    section[data-testid="stSidebar"] [data-testid="stDateInput"] svg {{
        fill: var(--page-blue) !important;
        stroke: none !important;
        color: var(--page-blue) !important;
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
        fill: var(--page-blue) !important;
        stroke: none !important;
    }}

    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg {{
        fill: none !important;
        stroke: #475569 !important;
        color: #475569 !important;
        opacity: 1 !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg path,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg rect,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg circle,
    section[data-testid="stSidebar"] [data-testid="stMultiSelect"] [data-baseweb="select"] > div > div:last-child svg line {{
        stroke: #475569 !important;
    }}

    /* Chip MultiSelect di Sidebar dengan warna Ocean Blue (#0077B6) & teks putih kontras */
    section[data-testid="stSidebar"] .st-emotion-cache-1inq5oo,
    section[data-testid="stSidebar"] div[data-baseweb="select"] [data-baseweb="tag"],
    section[data-testid="stSidebar"] [data-baseweb="tag"] {{
        background-color: var(--page-blue) !important;
        background: var(--page-blue) !important;
        color: #FFFFFF !important;
        border: 1px solid var(--page-blue) !important;
        border-radius: 6px !important;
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

    /* Popover dropdown & kalender selalu terang agar terbaca jelas */
    div[data-baseweb="popover"],
    div[data-baseweb="popover"] > div,
    ul[role="listbox"] {{
        background-color: #FFFFFF !important;
        color: #1E293B !important;
        border: 1px solid var(--surface-border) !important;
        border-radius: 12px !important;
    }}
    ul[role="listbox"] li {{
        color: #1E293B !important;
    }}
    ul[role="listbox"] li:hover {{
        background-color: #F0F9FF !important;
        color: var(--page-blue) !important;
    }}

    /* Tombol aksi utama (.primary-button / .theme-action: #22B559) */
    .stButton > button,
    .stDownloadButton > button {{
        background-color: var(--action-green) !important;
        color: #FFFFFF !important;
        border: none !important;
        border-radius: 10px !important;
        font-weight: 700 !important;
        font-size: 0.85rem !important;
        padding: 0.55rem 1.15rem !important;
        box-shadow: 0 6px 16px rgba(34, 181, 89, 0.22) !important;
        transition: background-color 0.2s ease, transform 0.15s ease;
    }}
    .stButton > button:hover,
    .stDownloadButton > button:hover {{
        background-color: var(--action-green-hover) !important;
        color: #FFFFFF !important;
    }}
    .stButton > button p,
    .stDownloadButton > button p {{
        color: #FFFFFF !important;
        font-weight: 700 !important;
    }}

    /* File Uploader di Sidebar selaras dengan tema biru & tombol hijau */
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] {{
        background-color: rgba(255, 255, 255, 0.12) !important;
        border: 1.5px dashed rgba(255, 255, 255, 0.55) !important;
        border-radius: 12px !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"]:hover {{
        background-color: rgba(255, 255, 255, 0.2) !important;
        border-color: #FFFFFF !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] button {{
        background-color: var(--action-green) !important;
        color: #FFFFFF !important;
        border: none !important;
        border-radius: 8px !important;
        font-weight: 700 !important;
        padding: 0.45rem 1rem !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] button:hover {{
        background-color: var(--action-green-hover) !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] button *,
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] button svg {{
        color: #FFFFFF !important;
        fill: #FFFFFF !important;
        stroke: #FFFFFF !important;
    }}
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] small,
    section[data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] span {{
        color: rgba(255, 255, 255, 0.9) !important;
    }}

    /* Header halaman bergaya .dashboard-card & .dashboard-heading */
    .ln-header {{
        background-color: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 16px;
        padding: 1.25rem 1.5rem;
        margin-bottom: 1.2rem;
        box-shadow: 0 12px 32px rgba(45, 34, 88, 0.06);
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.75rem;
    }}
    .ln-overline {{
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.16em;
        color: var(--page-blue);
        margin-bottom: 0.25rem;
    }}
    .ln-header h2 {{
        margin: 0;
        font-size: 1.38rem;
        font-weight: 800;
        color: var(--plum-heading) !important;
        letter-spacing: -0.02em;
    }}
    .ln-header p {{
        margin: 0.25rem 0 0 0;
        font-size: 0.85rem;
        color: #64748B !important;
    }}
    .ln-header-badge {{
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        background-color: #E9F9EF;
        border: 1px solid #BCEAD0;
        color: #1E974B;
        font-size: 0.74rem;
        font-weight: 700;
        padding: 0.38rem 0.85rem;
        border-radius: 9999px;
    }}

    /* Kartu KPI bergaya .admin-stat-grid > div (rounded-2xl, border #DCE8F5) */
    div[data-testid="stMetric"] {{
        background-color: var(--surface-card) !important;
        border: 1px solid var(--surface-border) !important;
        border-top: 3px solid var(--page-blue) !important;
        border-radius: 16px !important;
        padding: 14px 16px !important;
        box-shadow: 0 8px 25px rgba(92, 88, 120, 0.04) !important;
    }}
    div[data-testid="stMetric"] label,
    div[data-testid="stMetric"] label p {{
        color: #64748B !important;
        font-weight: 700 !important;
        font-size: 0.73rem !important;
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }}
    div[data-testid="stMetric"] div[data-testid="stMetricValue"],
    div[data-testid="stMetric"] div[data-testid="stMetricValue"] > div {{
        color: var(--plum-heading) !important;
        font-family: 'Plus Jakarta Sans', sans-serif !important;
        font-weight: 800 !important;
        font-size: 1.48rem !important;
    }}
    div[data-testid="stMetricDelta"] {{
        font-size: 0.74rem !important;
        font-weight: 600 !important;
    }}

    /* Tab navigasi full-width bergaya pill-bar modern (kompatibel Streamlit 1.59+ & lama) */
    div[data-testid="stTabs"] [role="tablist"],
    div[data-baseweb="tab-list"] {{
        display: flex !important;
        width: 100% !important;
        gap: 6px !important;
        background-color: rgba(255, 255, 255, 0.94) !important;
        border: 1px solid var(--surface-border) !important;
        border-radius: 14px !important;
        padding: 6px !important;
        box-shadow: 0 8px 24px rgba(45, 34, 88, 0.06) !important;
        margin-bottom: 0.75rem !important;
        overflow-x: auto !important;
        height: auto !important;
    }}

    div[data-testid="stTabs"] [data-testid="stTab"],
    div[data-testid="stTabs"] [role="tab"],
    button[data-baseweb="tab"] {{
        flex: 1 1 auto !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        background-color: transparent !important;
        color: #475569 !important;
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-size: 0.84rem !important;
        font-weight: 600 !important;
        border: none !important;
        border-bottom: none !important;
        border-radius: 10px !important;
        padding: 0.6rem 0.9rem !important;
        margin: 0 !important;
        height: auto !important;
        white-space: nowrap !important;
        transition: all 0.2s ease !important;
        cursor: pointer !important;
    }}

    div[data-testid="stTabs"] [data-testid="stTab"] p,
    div[data-testid="stTabs"] [role="tab"] p,
    button[data-baseweb="tab"] p {{
        font-family: inherit !important;
        font-size: inherit !important;
        font-weight: inherit !important;
        color: inherit !important;
        margin: 0 !important;
    }}

    div[data-testid="stTabs"] [data-testid="stTab"]:hover,
    div[data-testid="stTabs"] [role="tab"]:hover,
    button[data-baseweb="tab"]:hover {{
        background-color: #E0F2FE !important;
        color: var(--page-blue) !important;
    }}

    div[data-testid="stTabs"] [data-testid="stTab"][aria-selected="true"],
    div[data-testid="stTabs"] [role="tab"][aria-selected="true"],
    div[data-testid="stTabs"] [role="tab"][data-selected="true"],
    button[data-baseweb="tab"][aria-selected="true"] {{
        background: linear-gradient(135deg, #0077B6 0%, #0096D6 100%) !important;
        color: #FFFFFF !important;
        box-shadow: 0 4px 12px rgba(0, 119, 182, 0.28) !important;
    }}

    div[data-testid="stTabs"] [data-testid="stTab"][aria-selected="true"] *,
    div[data-testid="stTabs"] [role="tab"][aria-selected="true"] *,
    div[data-testid="stTabs"] [role="tab"][data-selected="true"] *,
    button[data-baseweb="tab"][aria-selected="true"] * {{
        color: #FFFFFF !important;
        -webkit-text-fill-color: #FFFFFF !important;
        font-weight: 700 !important;
    }}

    /* Sembunyikan garis bawah indikator aktif & garis tepi bawah bawaan */
    div[data-testid="stTabs"] .react-aria-SelectionIndicator,
    div[data-baseweb="tab-highlight"],
    div[data-baseweb="tab-border"] {{
        display: none !important;
    }}
    div[data-testid="stTabs"] [role="tablist"]::after,
    div[data-testid="stTabs"] [role="tablist"]::before,
    div[data-testid="stTabs"] [data-testid="stTab"]::after,
    div[data-testid="stTabs"] [role="tab"]::after {{
        display: none !important;
        border: none !important;
    }}

    /* Pembungkus kartu grafik Plotly (.dashboard-card) */
    div[data-testid="stPlotlyChart"] {{
        background-color: var(--surface-card) !important;
        border: 1px solid var(--surface-border) !important;
        border-radius: 16px !important;
        padding: 10px 12px !important;
        box-shadow: 0 8px 30px rgba(92, 88, 120, 0.035) !important;
    }}

    /* Kotak peringatan/info bergaya theme.css */
    div[data-testid="stAlert"] {{
        background-color: var(--surface-card) !important;
        border: 1px solid var(--surface-border) !important;
        border-left: 4px solid var(--page-blue) !important;
        border-radius: 12px !important;
        color: var(--plum-heading) !important;
        box-shadow: 0 6px 20px rgba(45, 34, 88, 0.04) !important;
    }}
    div[data-testid="stAlert"] p,
    div[data-testid="stAlert"] div {{
        color: var(--plum-heading) !important;
        font-size: 0.86rem !important;
    }}
    div[data-testid="stAlert"] svg {{
        fill: var(--page-blue) !important;
    }}

    /* Kartu header bagian (Audit & Rekomendasi) selaras .ln-header */
    .st-key-audit_section_card,
    .ln-section-card {{
        background-color: var(--surface-card) !important;
        border: 1px solid var(--surface-border) !important;
        border-left: 4px solid var(--page-blue) !important;
        border-radius: 16px !important;
        padding: 16px 20px !important;
        box-shadow: 0 8px 24px rgba(45, 34, 88, 0.05) !important;
    }}
    .st-key-audit_section_card {{
        margin-top: 0.85rem !important;
        margin-bottom: 0.25rem !important;
        gap: 0.7rem !important;
    }}
    .ln-section-card {{
        margin: 1rem 0 0.75rem 0;
        color: #334155;
        font-size: 0.86rem;
        line-height: 1.6;
    }}
    .ln-section-head {{
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.65rem;
        padding-bottom: 0.75rem;
        border-bottom: 1px solid #EEF2F6;
    }}
    .ln-section-overline {{
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.14em;
        color: var(--page-blue);
        margin-bottom: 0.18rem;
    }}
    .ln-section-title {{
        margin: 0 !important;
        padding: 0 !important;
        font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
        font-size: 1.05rem !important;
        font-weight: 800 !important;
        color: var(--plum-heading) !important;
        line-height: 1.3 !important;
    }}
    .ln-section-sub {{
        margin: 0.2rem 0 0 0 !important;
        font-size: 0.8rem !important;
        color: #64748B !important;
        line-height: 1.45 !important;
    }}

    /* Radio button audit jadwal */
    div[data-testid="stRadio"] > label {{
        color: var(--plum-heading) !important;
        font-weight: 700 !important;
        font-size: 0.8rem !important;
        margin-bottom: 0.25rem !important;
    }}
    div[data-testid="stRadio"] div[role="radiogroup"] {{
        gap: 0.45rem !important;
    }}
    div[data-testid="stRadio"] div[role="radiogroup"] label {{
        background-color: #F8FAFC !important;
        border: 1px solid var(--surface-border) !important;
        border-radius: 9999px !important;
        padding: 0.34rem 0.9rem !important;
        color: #334155 !important;
        font-weight: 600 !important;
        transition: all 0.15s ease !important;
    }}
    div[data-testid="stRadio"] div[role="radiogroup"] label:hover {{
        background-color: #F0F9FF !important;
        border-color: #93C5FD !important;
        color: var(--page-blue) !important;
    }}
    div[data-testid="stRadio"] div[role="radiogroup"] label:has(input:checked) {{
        background-color: #E0F2FE !important;
        border-color: var(--page-blue) !important;
        color: var(--page-blue) !important;
        font-weight: 700 !important;
    }}

    /* Tabel HTML statis bergaya .registration-history & .admin-table */
    .clean-table-wrap {{
        width: 100%;
        overflow-x: auto;
        background-color: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 16px;
        margin-top: 0.6rem;
        margin-bottom: 1rem;
        box-shadow: 0 8px 30px rgba(92, 88, 120, 0.035);
    }}
    table.clean-table {{
        width: 100%;
        border-collapse: collapse;
        font-size: 0.83rem;
        color: #334155;
    }}
    table.clean-table th {{
        background-color: #F8FAFC;
        color: var(--plum-heading);
        font-weight: 700;
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        text-align: left;
        padding: 12px 14px;
        border-bottom: 1px solid var(--surface-border);
        white-space: nowrap;
    }}
    table.clean-table td {{
        padding: 11px 14px;
        border-bottom: 1px solid #F1F5F9;
        color: #334155;
    }}
    table.clean-table tr:last-child td {{
        border-bottom: none;
    }}
    table.clean-table tr:hover td {{
        background-color: #F8FAFC;
    }}

    /* Pill Badge Status sesuai component.css & theme.css */
    .badge-high {{
        display: inline-block;
        background-color: #FEF2F2;
        border: 1px solid #FEE2E2;
        color: #DC2626;
        padding: 3px 10px;
        border-radius: 9999px;
        font-weight: 700;
        font-size: 0.74rem;
        white-space: nowrap;
    }}
    .badge-med {{
        display: inline-block;
        background-color: var(--action-yellow);
        border: 1px solid var(--action-yellow-border);
        color: var(--action-yellow-text);
        padding: 3px 10px;
        border-radius: 9999px;
        font-weight: 700;
        font-size: 0.74rem;
        white-space: nowrap;
    }}
    .badge-ok {{
        display: inline-block;
        background-color: #E9F9EF;
        border: 1px solid #BCEAD0;
        color: #1E974B;
        padding: 3px 10px;
        border-radius: 9999px;
        font-weight: 700;
        font-size: 0.74rem;
        white-space: nowrap;
    }}

    /* Kartu Insight & Rekomendasi Tindakan (selaras .dashboard-card & theme.css) */
    .ln-insight-grid {{
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
        margin-top: 0.85rem;
        margin-bottom: 1.15rem;
    }}
    @media (max-width: 900px) {{
        .ln-insight-grid {{
            grid-template-columns: minmax(0, 1fr);
        }}
    }}
    .ln-insight-card,
    .ln-action-card {{
        background-color: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 16px;
        padding: 16px 20px;
        box-shadow: 0 8px 30px rgba(92, 88, 120, 0.035);
    }}
    .ln-insight-card {{
        border-top: 3px solid var(--page-blue);
    }}
    .ln-action-card {{
        border-top: 3px solid var(--action-green);
    }}
    .ln-action-card.urgent {{
        border-top: 3px solid #DC2626;
    }}
    .ln-card-pill {{
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        padding: 3px 10px;
        border-radius: 9999px;
        margin-bottom: 0.65rem;
    }}
    .ln-pill-blue {{
        background-color: #E0F2FE;
        color: var(--page-blue);
    }}
    .ln-pill-green {{
        background-color: #E9F9EF;
        color: #1E974B;
    }}
    .ln-pill-red {{
        background-color: #FEF2F2;
        color: #DC2626;
    }}
    .ln-insight-list {{
        margin: 0;
        padding-left: 1.15rem;
        color: #334155;
        font-size: 0.85rem;
        line-height: 1.62;
    }}
    .ln-insight-list li {{
        margin-bottom: 0.38rem;
    }}
    .ln-insight-list li:last-child {{
        margin-bottom: 0;
    }}
    .ln-insight-list strong {{
        color: var(--plum-heading);
    }}

    /* Menyembunyikan elemen bawaan Streamlit saat di-embed di React (?embed=true) */
    {"#MainMenu, header, footer, div[data-testid='stToolbar'], div[data-testid='stDecoration'] {display: none !important;}" if is_embedded else ""}
    {".block-container {padding-top: 1rem !important; padding-bottom: 1rem !important; max-width: 100% !important;}" if is_embedded else ""}
</style>
"""
st.markdown(CUSTOM_CSS, unsafe_allow_html=True)

# Palet warna terpadu yang diselaraskan dengan theme.css & component.css
BRAND_BLUE = "#0077B6"
BRAND_PLUM = "#524480"
COLOR_HADIR = "#22B559"
COLOR_IZIN = "#D97706"
COLOR_ALPHA = "#DC2626"
PALETTE_CLEAN = ["#0077B6", "#22B559", "#524480", "#7C6FA3", "#D97706", "#66A3BF"]
PLOT_CONFIG = {"displayModeBar": False}

BASE_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = BASE_DIR / "data" / "processed"
LOGO_PATH = Path(__file__).resolve().parent / "assets" / "logo-naira-kencana.webp"


@st.cache_data(show_spinner=False)
def load_logo_data_uri(path_str: str) -> str:
    path = Path(path_str)
    if not path.exists():
        return ""
    encoded = base64.b64encode(path.read_bytes()).decode("utf-8")
    return f"data:image/webp;base64,{encoded}"

ASSETS_DIR = Path(__file__).resolve().parent / "assets"
BG_NAME = "bg-naira-1"  # ganti ke "bg-naira-2" jika ingin nuansa krem/kuning


def find_asset_file(assets_dir: Path, stem: str) -> Path | None:
    for ext in (".webp", ".png", ".jpg", ".jpeg", ".svg"):
        candidate = assets_dir / f"{stem}{ext}"
        if candidate.exists():
            return candidate
    return None


@st.cache_data(show_spinner=False)
def load_asset_data_uri(path_str: str) -> str:
    path = Path(path_str)
    if not path.exists():
        return ""
    ext = path.suffix.lower().lstrip(".")
    mime_map = {
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "svg": "image/svg+xml",
    }
    mime = mime_map.get(ext, "image/png")
    encoded = base64.b64encode(path.read_bytes()).decode("utf-8")
    return f"data:{mime};base64,{encoded}"


bg_path = find_asset_file(ASSETS_DIR, BG_NAME)
bg_uri = load_asset_data_uri(str(bg_path)) if bg_path else ""
if bg_uri:
    st.markdown(
        f"""
        <style>
            /* Pasang background di area utama (sebelah kanan sidebar biru) */
            [data-testid="stMain"] {{
                background-color: var(--page-bg) !important;
                background-image: linear-gradient(rgba(245, 243, 255, 0.30), rgba(245, 243, 255, 0.30)), url("{bg_uri}") !important;
                background-size: cover !important;
                background-position: center bottom !important;
                background-repeat: no-repeat !important;
                background-attachment: scroll !important;
            }}
            /* Header atas transparan agar awan/pelangi menyatu sampai tepi atas */
            header[data-testid="stHeader"] {{
                background: transparent !important;
            }}
            
        </style>
        """,
        unsafe_allow_html=True,
    )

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
        source_label = "Data Terolah (fact_sesi_terapi_clean.csv)"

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


# 3. SIDEBAR FILTER INTERAKTIF (SELARAS DENGAN .admin-sidebar #0077B6)
with st.sidebar:
    logo_uri = load_logo_data_uri(str(LOGO_PATH))
    logo_html = (
        f'<img src="{logo_uri}" alt="LK Naira Kencana" class="ln-logo-img" />'
        if logo_uri
        else '<div class="ln-logo-mark">LN</div>'
    )
    st.markdown(
        f"""
        <div class="ln-sidebar-brand">
            {logo_html}
            <div>
                <strong>LK Naira Kencana</strong>
                <small>Analitik &amp; Operasional</small>
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )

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
    st.caption("Pilih Rentang Waktu, Ruangan, Layanan, dan Label Data untuk Menyesuaikan Tampilan Analitik.")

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
    st.markdown(
        f"""
        <div class="ln-sidebar-tip">
            <strong>Sumber Data Aktif</strong>
            {data_source_label}
        </div>
        """,
        unsafe_allow_html=True,
    )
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
        <div>
            <div class="ln-overline">DASHBOARD ANALITIK • LK NAIRA KENCANA</div>
            <h2>Analitik Operasional &amp; Kehadiran Siswa</h2>
            <p>Monitoring Layanan Terapi, Okupansi Ruangan &amp; Audit Jadwal Terintegrasi</p>
        </div>
        <div class="ln-header-badge">● Sistem Terhubung</div>
    </div>
    """,
    unsafe_allow_html=True,
)

if df.empty:
    st.warning("Tidak ada Data Sesi yang Sesuai dengan Filter Terpilih. Silakan sesuaikan Filter pada Panel Kiri.")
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
        font=dict(family="Inter, sans-serif", color="#334155", size=12),
        title=dict(
            font=dict(family="Plus Jakarta Sans, Inter, sans-serif", size=14, color="#2A2345"),
            x=0.01,
            xanchor="left",
            y=0.965,
            yref="container",
            yanchor="top",
        ),
        legend=dict(
            font=dict(color="#334155", size=10.5),
            title=dict(font=dict(color="#2A2345", size=11)),
        ),
        height=height,
        margin=dict(l=24, r=28, t=58, b=48),
    )
    fig.update_xaxes(
        automargin=True,
        showgrid=False,
        linecolor="#DCE8F5",
        title_font=dict(color="#2A2345", size=12),
        tickfont=dict(color="#475569", size=11),
    )
    fig.update_yaxes(
        automargin=True,
        gridcolor="#F1F5F9",
        linecolor="#DCE8F5",
        title_font=dict(color="#2A2345", size=12),
        tickfont=dict(color="#475569", size=11),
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
                if val in ("Perlu Tindak Lanjut", "Bentrok / Switch") or str(val).startswith("Bentrok"):
                    cell_html = f'<span class="badge-high">{val}</span>'
                elif val in ("Pantau Berkala", "Switch Sesi"):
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


def _render_insight_action(
    insights: list[str],
    actions: list[str],
    urgent: bool = False,
) -> None:
    """Merender kartu dua kolom berisi Insight Data Real-Time dan Rekomendasi Tindakan."""
    insight_items = "".join(f"<li>{item}</li>" for item in insights)
    action_items = "".join(f"<li>{item}</li>" for item in actions)

    action_card_cls = "ln-action-card urgent" if urgent else "ln-action-card"
    action_pill_cls = "ln-card-pill ln-pill-red" if urgent else "ln-card-pill ln-pill-green"
    action_pill_txt = "PRIORITAS TINDAKAN SEGERA" if urgent else "TINDAKAN YANG DISARANKAN"

    html = f"""
    <div class="ln-insight-grid">
        <div class="ln-insight-card">
            <div class="ln-card-pill ln-pill-blue">INSIGHT DATA AKTIF</div>
            <ul class="ln-insight-list">{insight_items}</ul>
        </div>
        <div class="{action_card_cls}">
            <div class="{action_pill_cls}">{action_pill_txt}</div>
            <ul class="ln-insight-list">{action_items}</ul>
        </div>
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
                line=dict(color=BRAND_BLUE, width=2.8),
                marker=dict(size=7, color=BRAND_BLUE),
            )
        )
        fig_trend.add_trace(
            go.Scatter(
                x=weekly["pekan"],
                y=weekly["pct_alpha"],
                mode="lines+markers",
                name="Tanpa Keterangan (%)",
                line=dict(color=COLOR_ALPHA, width=2.2, dash="dot"),
                marker=dict(size=6, color=COLOR_ALPHA),
            )
        )
        fig_trend.add_hline(
            y=85,
            line_dash="dash",
            line_color=COLOR_HADIR,
            annotation_text="Target Kehadiran (85%)",
            annotation_font=dict(color="#1E974B", size=11),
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
                font=dict(color="#334155", size=11),
            )
        )
        st.plotly_chart(fig_trend, use_container_width=True, config=PLOT_CONFIG)

    with col_right:
        status_dist = df["status_kehadiran"].value_counts().reset_index()
        status_dist.columns = ["Status", "Jumlah Sesi"]
        color_map_status = {
            "Hadir": COLOR_HADIR,
            "Izin (Di-Switch)": BRAND_BLUE,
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

    izin_count = int((df["status_kehadiran"] == "Izin (Di-Switch)").sum())
    izin_rate = (izin_count / total_sesi * 100) if total_sesi else 0.0

    insights_t1 = [
        f"Tingkat Kehadiran Aktual Tercatat <strong>{attendance_rate:.1f}%</strong> ({hadir_count:,} dari {total_sesi:,} sesi), "
        f"berada <strong>{abs(diff_target_hadir):.1f}% {'di atas' if diff_target_hadir >= 0 else 'di bawah'}</strong> Target Minimal {TARGET_KEHADIRAN:.0f}%.",
        f"Tercatat <strong>{alpha_count:,} sesi Tanpa Keterangan ({noshow_rate:.1f}%)</strong> dan <strong>{izin_count:,} Sesi Izin/Switch ({izin_rate:.1f}%)</strong> pada Filter Aktif.",
    ]
    if len(weekly) >= 2:
        last_w = weekly.iloc[-1]
        prev_w = weekly.iloc[-2]
        delta_w = last_w["pct_hadir"] - prev_w["pct_hadir"]
        arah_w = "Meningkat" if delta_w > 0 else ("Menurun" if delta_w < 0 else "Stabil")
        insights_t1.append(
            f"Pada Pekan Terakhir ({last_w['pekan'].strftime('%d %b %Y')}), Kehadiran <strong>{arah_w} {abs(delta_w):.1f}%</strong> "
            f"menjadi <strong>{last_w['pct_hadir']:.1f}%</strong> dibandingkan Pekan Sebelumnya ({prev_w['pct_hadir']:.1f}%)."
        )

    actions_t1 = []
    if attendance_rate < TARGET_KEHADIRAN or alpha_count > 0:
        actions_t1.append(
            f"Kirim Pengingat Jadwal Otomatis Via WhatsApp pada H-1 Sesi untuk menekan <strong>{alpha_count:,} Sesi Tanpa Keterangan</strong> "
            f"dan mengarahkan Orang Tua melakukan Konfirmasi Izin Lebih Awal."
        )
    if izin_count > 0:
        actions_t1.append(
            f"Pastikan seluruh <strong>{izin_count:,} Sesi Izin (Di-Switch)</strong> dijadwalkan Ulang pada Slot Kosong di Pekan yang sama agar Target Terapi Siswa tetap Terpenuhi."
        )
    if not actions_t1:
        actions_t1.append(
            "Pertahankan Alur Konfirmasi H-1 saat ini karena Tingkat Kehadiran telah Melampaui Target 85% tanpa Ketidakhadiran Tanpa Kabar."
        )

    _render_insight_action(insights_t1, actions_t1, urgent=(attendance_rate < 75.0))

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
            color_continuous_scale=["#F0E8FF", "#66A3BF", "#0077B6"],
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
            BRAND_BLUE if val == max_room_val else "#93C5FD"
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
            textfont=dict(color="#2A2345", size=11),
        )
        fig_room = _style_plotly(fig_room, 390)
        fig_room.update_layout(
            showlegend=False,
            yaxis=dict(range=[0, max_room_val * 1.18]),
        )
        st.plotly_chart(fig_room, use_container_width=True, config=PLOT_CONFIG)

    if not pivot_heat.empty:
        stacked_heat = pivot_heat.stack()
        (peak_hour, peak_day), peak_val = stacked_heat.idxmax(), int(stacked_heat.max())
        non_zero_heat = stacked_heat[stacked_heat > 0]
        if not non_zero_heat.empty:
            (low_hour, low_day), low_val = non_zero_heat.idxmin(), int(non_zero_heat.min())
        else:
            (low_hour, low_day), low_val = stacked_heat.idxmin(), int(stacked_heat.min())
    else:
        peak_day, peak_hour, peak_val = "-", "-", 0
        low_day, low_hour, low_val = "-", "-", 0

    top_room = room_df.iloc[0]
    low_room = room_df.iloc[-1]

    insights_t2 = [
        f"Kepadatan Jadwal Tertinggi terjadi pada Hari <strong>{peak_day} Pukul {peak_hour}</strong> dengan <strong>{peak_val} Sesi</strong>, "
        f"sedangkan Slot paling Lengang berada di Hari <strong>{low_day} Pukul {low_hour}</strong> ({low_val} Sesi).",
        f"<strong>{top_room['nama_ruangan']}</strong> memiliki Okupansi Tertinggi (<strong>{int(top_room['total_sesi'])} Sesi</strong>, "
        f"{int(top_room['sesi_bentrok'])} Sesi Bentrok/Switch), sementara <strong>{low_room['nama_ruangan']}</strong> paling Rendah ({int(low_room['total_sesi'])} Sesi).",
    ]

    actions_t2 = [
        f"Arahkan Pendaftaran Siswa Baru atau Sesi Pengganti (<em>switch</em>) dari Jam Padat <strong>{peak_day} {peak_hour}</strong> "
        f"ke Slot Lengang <strong>{low_day} {low_hour}</strong> untuk Meratakan Beban Fasilitas.",
    ]
    if int(top_room["sesi_bentrok"]) > 0 and len(room_df) > 1:
        actions_t2.append(
            f"Evaluasi Pemindahan sebagian Jadwal dari <strong>{top_room['nama_ruangan']}</strong> ke <strong>{low_room['nama_ruangan']}</strong> "
            f"(dengan Memperhatikan Kesesuaian Alat Terapi) guna Mengurangi Risiko Bentrok Ruangan."
        )
    else:
        actions_t2.append(
            "Pertahankan Distribusi Ruangan Saat Ini dan Kunci Slot Puncak agar Tidak Terjadi Penumpukan Antrean di Area Tunggu."
        )

    _render_insight_action(insights_t2, actions_t2, urgent=(int(top_room["sesi_bentrok"]) > 0))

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
            BRAND_BLUE if val == max_srv_sesi else "#93C5FD"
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
            textfont=dict(color="#2A2345", size=11),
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
            COLOR_HADIR if val == max_srv_rate else "#86EFAC"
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
            textfont=dict(color="#2A2345", size=11),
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

    top_srv_vol = srv_summary.iloc[0]
    top_vol_share = (top_srv_vol["total_sesi"] / total_sesi * 100) if total_sesi else 0.0
    srv_by_rate = srv_summary.sort_values("tingkat_hadir", ascending=False)
    best_srv_rate = srv_by_rate.iloc[0]
    low_srv_rate = srv_by_rate.iloc[-1]

    insights_t3 = [
        f"Layanan <strong>{top_srv_vol['jenis_layanan']}</strong> Mendominasi Operasional dengan <strong>{int(top_srv_vol['total_sesi']):,} Sesi "
        f"({top_vol_share:.1f}%)</strong> untuk <strong>{int(top_srv_vol['siswa_unik'])} Siswa</strong>.",
        f"Tingkat Kehadiran Tertinggi dicapai oleh <strong>{best_srv_rate['jenis_layanan']} ({best_srv_rate['tingkat_hadir']:.1f}%)</strong>"
        + (
            f", sedangkan yang Terendah pada <strong>{low_srv_rate['jenis_layanan']} ({low_srv_rate['tingkat_hadir']:.1f}%)</strong>."
            if len(srv_summary) > 1
            else "."
        ),
    ]

    actions_t3 = [
        f"Prioritaskan Ketersediaan Ruangan dan Kesiapan Modul pada Layanan <strong>{top_srv_vol['jenis_layanan']}</strong> sebagai Layanan dengan Permintaan Tertinggi.",
    ]
    if low_srv_rate["tingkat_hadir"] < TARGET_KEHADIRAN:
        actions_t3.append(
            f"Tinjau Ulang Kesesuaian Jam Sesi dan Lakukan Komunikasi Berkala dengan Orang Tua pada Layanan <strong>{low_srv_rate['jenis_layanan']}</strong> "
            f"agar Tingkat Kehadirannya meningkat dari <strong>{low_srv_rate['tingkat_hadir']:.1f}%</strong> menuju Target 85%."
        )
    else:
        actions_t3.append(
            "Seluruh jenis Layanan pada Filter Aktif telah Memenuhi Standar Kehadiran Minimal 85%; Jadikan Pola Penjadwalannya sebagai Acuan Periode Berikutnya."
        )

    _render_insight_action(insights_t3, actions_t3, urgent=(low_srv_rate["tingkat_hadir"] < 75.0))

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

    # Satu warna utama per bidang layanan selaras theme.css; sorotan tertinggi diatur lewat opacity
    SERVICE_BASE_COLORS = {
        "Terapi ABA": "#0077B6",
        "Terapi Wicara": "#524480",
        "Sensory Integration (SI)": "#22B559",
    }
    FALLBACK_COLORS = ["#0077B6", "#524480", "#22B559", "#D97706", "#DC2626"]

    max_per_srv = therapist_df.groupby("jenis_layanan")["total_sesi"].transform("max")
    therapist_df["is_peak"] = therapist_df["total_sesi"] == max_per_srv

    unique_srvs = sorted(therapist_df["jenis_layanan"].unique().tolist())
    srv_color_map = {
        srv: SERVICE_BASE_COLORS.get(srv, FALLBACK_COLORS[i % len(FALLBACK_COLORS)])
        for i, srv in enumerate(unique_srvs)
    }

    bar_colors = [srv_color_map[srv] for srv in therapist_df["jenis_layanan"]]
    bar_opacities = [1.0 if peak else 0.38 for peak in therapist_df["is_peak"]]

    fig_therapist = go.Figure()
    fig_therapist.add_trace(
        go.Bar(
            x=therapist_df["total_sesi"],
            y=therapist_df["nama_terapis"],
            orientation="h",
            text=therapist_df["total_sesi"],
            textposition="outside",
            textfont=dict(color="#2A2345", size=11),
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

    fig_therapist = _style_plotly(fig_therapist, 415)
    fig_therapist.update_layout(
        title=dict(
            text="Distribusi Total Sesi Terjadwal per Terapis",
            x=0.01,
            xanchor="left",
            y=0.965,
            yref="container",
            yanchor="top",
        ),
        xaxis_title="Total Sesi",
        yaxis_title="Nama Terapis",
        barmode="overlay",
        xaxis=dict(range=[0, therapist_df["total_sesi"].max() * 1.15]),
        legend=dict(
            orientation="h",
            yanchor="bottom",
            y=1.02,
            xanchor="left",
            x=0,
            title=dict(text="Bidang Layanan: ", font=dict(color="#2A2345", size=11)),
            font=dict(color="#334155", size=10.5),
        ),
        margin=dict(l=24, r=28, t=92, b=52),
    )
    st.plotly_chart(fig_therapist, use_container_width=True, config=PLOT_CONFIG)

    df_audit = df.copy()
    df_audit["_jml_ruangan"] = df_audit.groupby(["tanggal", "slot_jam", "nama_ruangan"])["tanggal"].transform("count")
    df_audit["_jml_terapis"] = df_audit.groupby(["tanggal", "slot_jam", "nama_terapis"])["tanggal"].transform("count")

    df_bentrok_raw = df_audit[df_audit["is_bentrok_flag"]].copy()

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

    total_temuan_audit = len(df_bentrok_raw)
    badge_cls_audit = "badge-high" if total_temuan_audit > 0 else "badge-ok"
    badge_txt_audit = f"{total_temuan_audit} Temuan Sesi" if total_temuan_audit > 0 else "0 Bentrok"

    with st.container(key="audit_section_card"):
        st.markdown(
            '<div class="ln-section-head">'
            '<div>'
            '<div class="ln-section-overline">AUDIT PENJADWALAN</div>'
            '<h4 class="ln-section-title">Audit Deteksi Bentrok Jadwal &amp; Switch Ruangan</h4>'
            '<p class="ln-section-sub">Pantau Irisan Jadwal Ruangan maupun Terapis berdasarkan Filter Aktif.</p>'
            '</div>'
            f'<span class="{badge_cls_audit}">{badge_txt_audit}</span>'
            '</div>',
            unsafe_allow_html=True,
        )

        if not df_bentrok_raw.empty:
            df_bentrok = df_bentrok_raw.copy()
            df_bentrok["Status Audit"] = df_bentrok.apply(_label_audit, axis=1)
            df_bentrok = df_bentrok.sort_values(by=["tanggal", "slot_jam", "nama_ruangan", "nama_terapis"])

            filter_audit = st.radio(
                "Tampilkan Kategori Audit:",
                ["Semua", "Bentrok Jadwal", "Switch Sesi"],
                horizontal=True,
                key="filter_kategori_audit",
            )
        else:
            df_bentrok = df_bentrok_raw.copy()
            filter_audit = "Semua"

    if df_bentrok.empty:
        st.info("Tidak ditemukan Sesi dengan Status Bentrok/Switch pada Filter Aktif.")
    else:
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

    st.markdown(
        '<div class="ln-section-card">'
        '<div class="ln-section-head">'
        '<div>'
        '<div class="ln-section-overline">OPTIMASI KAPASITAS RUANGAN</div>'
        '<h4 class="ln-section-title">Rekomendasi Pindah Ruangan</h4>'
        '</div>'
        '<span class="ln-card-pill ln-pill-blue" style="margin-bottom:0;">Berbasis Kapasitas</span>'
        '</div>'
        '<div style="font-weight:700; color:#2A2345; margin:12px 0 6px 0; font-size:0.84rem;">Ketentuan Penggunaan Rekomendasi</div>'
        '<ul style="margin:0; padding-left:18px;">'
        '<li style="margin-bottom:4px;"><b>Kapasitas Ruangan:</b> Menyediakan Saran Ruangan Pengganti untuk Sesi yang Melebihi Kapasitas Ruangan saat Ini.</li>'
        '<li style="margin-bottom:4px;"><b>Batasan Bentrok Terapis:</b> Bentrok Jadwal Terapis tidak dapat diselesaikan hanya dengan Pindah Ruangan (perlu Penyesuaian Jam atau Terapis).</li>'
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
        st.info(f"Rekomendasi Ruangan belum dapat dihitung: {exc}")

    if rek is not None:
        if rek.empty:
            st.success("Tidak ada Sesi yang Melebihi Kapasitas Ruangan pada Rentang Tanggal Aktif.")
        else:
            rek_view = (
                rek[[
                    "tanggal_sesi", "jam_mulai", "jam_selesai", "ruangan_asal",
                    "jenis_terapi", "rekomendasi_nama_ruangan", "alternatif_lain",
                    "alasan", "catatan",
                ]]
                .fillna("-")
                .replace("", "-")
                .rename(columns={
                    "tanggal_sesi": "Tanggal", "jam_mulai": "Mulai", "jam_selesai": "Selesai",
                    "ruangan_asal": "Ruangan Saat Ini", "jenis_terapi": "Layanan",
                    "rekomendasi_nama_ruangan": "Rekomendasi Ruangan",
                    "alternatif_lain": "Alternatif (ID)", "alasan": "Alasan", "catatan": "Catatan",
                })
            )
            _render_clean_table(rek_view)

    top_therapist = therapist_df.iloc[-1]
    low_therapist = therapist_df.iloc[0]
    gap_therapist = int(top_therapist["total_sesi"] - low_therapist["total_sesi"])

    df_bentrok_all = df_audit[df_audit["is_bentrok_flag"]].copy()
    if not df_bentrok_all.empty:
        all_labels = df_bentrok_all.apply(_label_audit, axis=1)
        n_bentrok_asli = int(all_labels.str.startswith("Bentrok").sum())
        n_bentrok_terapis = int(all_labels.str.contains("Terapis").sum())
        n_bentrok_ruangan = int(all_labels.str.contains("Ruangan").sum())
        n_switch_sesi = int((all_labels == "Switch Sesi").sum())
    else:
        n_bentrok_asli = n_bentrok_terapis = n_bentrok_ruangan = n_switch_sesi = 0

    insights_t4 = [
        f"Beban Tertinggi dipegang oleh <strong>{top_therapist['nama_terapis']}</strong> ({top_therapist['jenis_layanan']}) sebanyak "
        f"<strong>{int(top_therapist['total_sesi'])} sesi ({top_therapist['rata_sesi_per_pekan']} sesi/pekan)</strong>"
        + (
            f", Terpaut <strong>{gap_therapist} Sesi</strong> dari Beban Terendah (<strong>{low_therapist['nama_terapis']}</strong>, {int(low_therapist['total_sesi'])} Sesi)."
            if len(therapist_df) > 1
            else "."
        ),
        f"Hasil Audit Mendeteksi <strong>{n_bentrok_asli} Sesi Bentrok Jadwal</strong> ({n_bentrok_ruangan} Bentrok Ruangan, "
        f"{n_bentrok_terapis} Bentrok Terapis) serta <strong>{n_switch_sesi} Sesi Switch Ruangan</strong>.",
    ]

    actions_t4 = []
    if n_bentrok_terapis > 0:
        actions_t4.append(
            f"Segera Lakukan Penyesuaian Jam atau Pengalihan Terapis Pengganti pada <strong>{n_bentrok_terapis} Sesi Bentrok Terapis</strong> "
            f"(Tidak dapat diselesaikan hanya dengan Pindah Ruangan)."
        )
    if n_bentrok_ruangan > 0:
        actions_t4.append(
            f"Terapkan Saran Ruangan Pengganti pada Tabel Rekomendasi Pindah Ruangan di atas untuk Menyelesaikan <strong>{n_bentrok_ruangan} Sesi Bentrok Kapasitas Ruangan</strong>."
        )
    if gap_therapist >= 5 and len(therapist_df) > 1:
        actions_t4.append(
            f"Distribusikan Alokasi Siswa Baru dari <strong>{top_therapist['nama_terapis']}</strong> ke Terapis dengan Beban Lebih Ringan "
            f"dalam Spesialisasi yang Sama untuk Mencegah Kelelahan Kerja (<em>burnout</em>)."
        )
    if not actions_t4:
        actions_t4.append(
            "Tidak ditemukan Bentrok Jadwal Aktif dan Distribusi Beban Terapis Terpantau Seimbang; Lanjutkan Validasi Otomatis sebelum Rilis Jadwal Pekanan."
        )

    _render_insight_action(insights_t4, actions_t4, urgent=(n_bentrok_asli > 0))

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
        "Perlu Tindak Lanjut": COLOR_ALPHA,
        "Pantau Berkala": COLOR_IZIN,
        "Stabil": COLOR_HADIR,
    }

    chart_risk_df = risk_df.sort_values(
        ["rasio_hadir_pct", "alpha"], ascending=[True, False]
    ).copy()

    max_pct_per_status = chart_risk_df.groupby("status_monitoring")["rasio_hadir_pct"].transform("max")
    chart_risk_df["is_peak"] = chart_risk_df["rasio_hadir_pct"] == max_pct_per_status

    bar_colors_t5 = [
        STATUS_COLORS_TAB5.get(st, BRAND_BLUE) for st in chart_risk_df["status_monitoring"]
    ]
    bar_opacities_t5 = [1.0 if peak else 0.38 for peak in chart_risk_df["is_peak"]]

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
            textfont=dict(color="#2A2345", size=11),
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
        line_color=BRAND_BLUE,
        line_width=1.6,
        annotation_text="Batas 85%",
        annotation_position="bottom right",
        annotation_font=dict(color=BRAND_BLUE, size=11),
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

    fig_risk = _style_plotly(fig_risk, max(380, len(chart_risk_df) * 34 + 130))
    fig_risk.update_layout(
        title=dict(
            text="Tingkat Kehadiran & Status Risiko per Siswa (Sorotan Tertinggi per Status)",
            x=0.01,
            xanchor="left",
            y=0.975,
            yref="container",
            yanchor="top",
        ),
        xaxis_title="Tingkat Kehadiran (%)",
        yaxis_title="Nama Siswa",
        barmode="overlay",
        xaxis=dict(range=[0, 122]),
        legend=dict(
            orientation="h",
            yanchor="bottom",
            y=1.02,
            xanchor="left",
            x=0,
            title=dict(text="Status Pemantauan: ", font=dict(color="#2A2345", size=11)),
            font=dict(color="#334155", size=10.5),
        ),
        margin=dict(l=24, r=28, t=94, b=54),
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

    n_tindak_lanjut = int((risk_df["status_monitoring"] == "Perlu Tindak Lanjut").sum())
    n_pantau = int((risk_df["status_monitoring"] == "Pantau Berkala").sum())
    n_stabil = int((risk_df["status_monitoring"] == "Stabil").sum())

    top_risk = risk_df.iloc[0]
    insights_t5 = [
        f"Dari <strong>{total_siswa} Siswa Aktif</strong>, terdapat <strong>{n_tindak_lanjut} Siswa</strong> Berstatus <em>Perlu Tindak Lanjut</em>, "
        f"<strong>{n_pantau} Siswa</strong> <em>Pantau Berkala</em>, dan <strong>{n_stabil} Siswa</strong> <em>Stabil</em>.",
        f"Prioritas utama pemantauan saat ini adalah <strong>{top_risk['nama_siswa']} ({top_risk['id_siswa']})</strong> dengan Tingkat Kehadiran "
        f"<strong>{top_risk['rasio_hadir_pct']:.1f}%</strong> ({int(top_risk['alpha'])} Sesi Tanpa Keterangan).",
        f"Digitalisasi Pencatatan Data Siswa Menghasilkan Efisiensi Waktu Input Sebesar <strong>{efisiensi_pct:.1f}% Lebih Cepat</strong> dibandingkan Metode Manual.",
    ]

    actions_t5 = []
    if n_tindak_lanjut > 0:
        actions_t5.append(
            f"Hubungi Orang Tua/Wali dari <strong>{n_tindak_lanjut} Siswa Kategori Perlu Tindak Lanjut</strong> (dimulai dari <strong>{top_risk['nama_siswa']}</strong>) "
            f"untuk Mengevaluasi Kendala Kehadiran dan Menyesuaikan Opsi Jam Terapi."
        )
    if n_pantau > 0:
        actions_t5.append(
            f"Kirimkan Pengingat Jadwal Rutin kepada <strong>{n_pantau} Siswa Kategori Pantau Berkala</strong> agar Rasio Kehadiran Tidak Turun di Bawah Batas 75%."
        )
    actions_t5.append(
        "Unduh File <strong>Laporan Lengkap (Excel)</strong> di Atas sebagai Bahan Evaluasi Mingguan Koordinator Layanan dan Terapis."
    )

    _render_insight_action(insights_t5, actions_t5, urgent=(n_tindak_lanjut > 0))