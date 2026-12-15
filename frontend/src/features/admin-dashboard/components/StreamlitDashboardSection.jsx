import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  BarChart3,
  ExternalLink,
  Link2,
  MonitorPlay,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { API_URL, getAuthConfig, getAuthToken } from "../../../lib/backendApi";
import { toLocalIsoDate } from "../../booking/lib/bookingStorage";

import bq1Chart from "../../../assets/ds-charts/bq1_kehadiran_switch.png";
import bq2Chart from "../../../assets/ds-charts/bq2_utilisasi_terapis.png";
import bq3Chart from "../../../assets/ds-charts/bq3_okupansi_ruangan.png";
import bq4Chart from "../../../assets/ds-charts/bq4_bentrok_jam_sibuk.png";
import bq5Chart from "../../../assets/ds-charts/bq5_pendaftaran_efisiensi.png";

const DS_URL_STORAGE_KEY = "ln_ds_streamlit_url_v1";

const DS_CHARTS = [
  {
    id: "bq1",
    badge: "BQ1",
    title: "Tingkat Kehadiran & Kebijakan Switch",
    desc: "Kehadiran murni 87.7% ditambah pengalihan slot (switch) 7.94% menghasilkan keterisian efektif 95.63%.",
    src: bq1Chart,
  },
  {
    id: "bq2",
    badge: "BQ2",
    title: "Utilisasi Beban Kerja Harian Praktisi",
    desc: "Monitoring rasio beban harian 8 praktisi aktif (TRP-004 s.d. TRP-011) terhadap kapasitas maksimal.",
    src: bq2Chart,
  },
  {
    id: "bq3",
    badge: "BQ3",
    title: "Okupansi Ruangan Terapi (144 Slot/Ruang)",
    desc: "Ruang Sensory Integration (RNG-03) tercatat mencapai 106.25% sehingga memerlukan distribusi jadwal.",
    src: bq3Chart,
  },
  {
    id: "bq4",
    badge: "BQ4",
    title: "Pola Jam Sibuk & Audit Bentrok Jadwal",
    desc: "Terdeteksi 24 sesi terdampak konflik jadwal dengan puncak kepadatan pada hari Senin.",
    src: bq4Chart,
  },
  {
    id: "bq5",
    badge: "BQ5",
    title: "Tren Pendaftaran & Efisiensi Formulir Digital",
    desc: "Digitalisasi pendaftaran memangkas waktu catat dari rata-rata 20.95 menit menjadi target 3.5 menit (83.29%).",
    src: bq5Chart,
  },
];

function buildEmbedUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    if (!url.searchParams.has("embed")) {
      url.searchParams.set("embed", "true");
    }
    return url.toString();
  } catch {
    return "";
  }
}

export default function StreamlitDashboardSection() {
  const defaultEnvUrl =
    import.meta.env.VITE_DS_DASHBOARD_URL ||
    "https://langkah-naira-dashboard.streamlit.app/";

  const [savedUrl, setSavedUrl] = useState(() => {
    try {
      const stored = localStorage.getItem(DS_URL_STORAGE_KEY);
      if (
        stored &&
        !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(stored)
      ) {
        return stored;
      }
      return defaultEnvUrl;
    } catch {
      return defaultEnvUrl;
    }
  });
  const [urlInput, setUrlInput] = useState(savedUrl);
  const [showEmbed, setShowEmbed] = useState(() => Boolean(savedUrl));
  const [frameKey, setFrameKey] = useState(0);
  const [urlNotice, setUrlNotice] = useState("");
  const [liveAnalytics, setLiveAnalytics] = useState(null);

  const fetchLiveSummary = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const startDate = toLocalIsoDate(new Date(Date.now() - 90 * 86400000));
      const endDate = toLocalIsoDate(new Date(Date.now() + 60 * 86400000));
      const res = await axios.get(`${API_URL}/api/analytics/overview`, {
        ...getAuthConfig(),
        params: { start_date: startDate, end_date: endDate },
      });
      setLiveAnalytics(res.data?.data || null);
    } catch {
      // keep static fallback descriptions when offline/unavailable
    }
  }, []);

  useEffect(() => {
    fetchLiveSummary();
    window.addEventListener("ln:bookings-updated", fetchLiveSummary);
    return () => {
      window.removeEventListener("ln:bookings-updated", fetchLiveSummary);
    };
  }, [fetchLiveSummary]);

  const dynamicCharts = useMemo(() => {
    const summary = liveAnalytics?.summary;
    const series = liveAnalytics?.series;
    if (!summary) return DS_CHARTS;

    const totalBookings = Number(summary.total_bookings) || 0;
    const confirmed = Number(summary.confirmed_bookings) || 0;
    const completed = Number(summary.completed_bookings) || 0;
    const cancelled = Number(summary.cancelled_bookings) || 0;
    const totalSlots = Number(summary.total_slots) || 0;
    const availableSlots = Number(summary.available_slots) || 0;
    const usedSlots = Math.max(0, totalSlots - availableSlots);
    const occupancyPct = totalSlots > 0 ? Math.round((usedSlots / totalSlots) * 100) : 0;
    const activeRatePct = totalBookings > 0
      ? Math.round(((confirmed + completed) / totalBookings) * 100)
      : 0;
    const peakStart = [...(series?.bookings_by_start_time || [])].sort(
      (a, b) => (Number(b.count) || 0) - (Number(a.count) || 0),
    )[0];

    const liveDescById = {
      bq1: `Real-time: ${totalBookings} sesi tercatat (${confirmed} terkonfirmasi, ${completed} selesai, ${cancelled} dibatalkan) · tingkat keberlangsungan ${activeRatePct}%.`,
      bq2: `Real-time: ${Number(summary.therapists_with_bookings) || 0} terapis aktif menangani sesi pada periode berjalan.`,
      bq3: `Real-time: ${usedSlots} dari ${totalSlots} slot terisi (${occupancyPct}% okupansi) di ${Number(summary.rooms_with_bookings) || 0} ruangan aktif.`,
      bq4: peakStart
        ? `Real-time: Jam tersibuk saat ini pada pukul ${peakStart.start_time} WIB (${peakStart.count} sesi).`
        : DS_CHARTS[3].desc,
      bq5: `Real-time: ${totalBookings} transaksi booking diproses langsung melalui alur pendaftaran & jadwal digital.`,
    };

    return DS_CHARTS.map((chart) => ({
      ...chart,
      desc: liveDescById[chart.id] || chart.desc,
    }));
  }, [liveAnalytics]);

  const embedUrl = useMemo(() => buildEmbedUrl(savedUrl), [savedUrl]);
  const isHttpsPageWithHttpTarget =
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    embedUrl.startsWith("http://");

  const handleApplyUrl = (event) => {
    event.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      localStorage.removeItem(DS_URL_STORAGE_KEY);
      setSavedUrl("");
      setShowEmbed(false);
      setUrlNotice("Alamat tautan laporan dikosongkan.");
      return;
    }
    const nextEmbed = buildEmbedUrl(trimmed);
    if (!nextEmbed) {
      setUrlNotice("Format alamat tidak valid. Pastikan diawali dengan http:// atau https://");
      return;
    }
    try {
      localStorage.setItem(DS_URL_STORAGE_KEY, trimmed);
    } catch {
      // Ignore storage error in restricted mode
    }
    setSavedUrl(trimmed);
    setShowEmbed(true);
    setFrameKey((prev) => prev + 1);
    setUrlNotice("Alamat tautan laporan berhasil diterapkan.");
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              <BarChart3 size={12} />
              Pusat Laporan & Analisis Lanjutan
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#2D2258] mt-2">
              Laporan Hasil Penelitian & Audit Data Analitik
            </h1>
            <p className="text-xs sm:text-sm text-[#7B7696] mt-1">
              Tampilkan halaman interaktif laporan analitik atau tinjau galeri ringkasan grafik di bawah ini.
            </p>
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Sistem laporan dapat menampilkan data otomatis secara langsung atau menggunakan data arsip tersimpan. Galeri grafik di bawah selalu siap dibaca sebagai ringkasan resmi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowEmbed((prev) => !prev)}
              className="h-9 rounded-full border-[#DDD3F0] px-4 text-xs font-bold text-[#524480] hover:bg-[#F3EEFA] gap-1.5"
            >
              <MonitorPlay size={14} />
              <span>
                {showEmbed ? "Sembunyikan Tampilan Interaktif" : "Buka Tampilan Interaktif"}
              </span>
            </Button>
            {embedUrl && (
              <a
                href={savedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-9 rounded-full bg-[#524480] hover:bg-[#3E3263] px-4 text-xs font-bold text-white transition-colors"
              >
                <ExternalLink size={13} />
                <span>Buka Tab Baru</span>
              </a>
            )}
          </div>
        </div>

        {/* Form URL Preview */}
        <form
          onSubmit={handleApplyUrl}
          className="mt-4 pt-4 border-t border-[#F4F5FA] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="relative flex-1">
            <Link2
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E89A8]"
            />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Tempel alamat tautan laporan (contoh: http://localhost:8501)"
              className="w-full h-9 rounded-full border border-[#DCE8F5] bg-[#FAFBFD] pl-9 pr-4 text-xs text-[#2D2258] placeholder-[#9A95B5] outline-none focus:border-[#524480] focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              size="sm"
              className="h-9 rounded-full bg-[#0077B6] hover:bg-[#005F94] px-4 text-xs font-bold text-white"
            >
              Terapkan Tautan
            </Button>
            {embedUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFrameKey((prev) => prev + 1)}
                className="h-9 rounded-full border-[#DCE8F5] px-3 text-xs font-bold text-[#0077B6] hover:bg-[#F0F8FF] gap-1"
              >
                <RefreshCw size={12} />
                <span>Muat Ulang</span>
              </Button>
            )}
          </div>
        </form>

        {urlNotice && (
          <p className="mt-2 text-[11px] font-semibold text-[#0077B6]">
            {urlNotice}
          </p>
        )}

        {showEmbed && (
          <div className="mt-4 space-y-3">
            {!embedUrl ? (
              <div className="rounded-xl border border-dashed border-[#DCE8F5] bg-[#F8FAFD] p-5 text-xs text-[#5E587A] space-y-2">
                <p className="font-bold text-[#2D2258]">
                  Alamat tautan laporan belum diatur.
                </p>
                <p>
                  Masukkan alamat tautan laporan pada kolom di atas untuk menampilkan halaman interaktif secara langsung.
                </p>
              </div>
            ) : isHttpsPageWithHttpTarget ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 flex items-start gap-2.5">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <div>
                  <strong className="font-bold block">
                    Alamat lokal tidak dapat dimuat di halaman web aman
                  </strong>
                  <span>
                    Gunakan alamat tautan berawalan `https://` atau buka melalui tombol tab baru di atas.
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#DCE8F5] overflow-hidden bg-[#F8FAFC]">
                <div className="px-4 py-2 bg-[#F4F5FA] border-b border-[#E5E7F1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5E587A]">
                  <span>
                    Sumber Halaman:{" "}
                    <strong className="text-[#2D2258] font-mono">
                      {embedUrl}
                    </strong>
                  </span>
                  <span>
                    Pastikan program laporan sedang aktif dijalankan.
                  </span>
                </div>
                <iframe
                  key={frameKey}
                  src={embedUrl}
                  title="Dashboard Laporan Analisis Langkah Naira"
                  className="w-full h-[760px] border-0 bg-white"
                  loading="lazy"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Galeri Chart Hasil Output DS (data-science/dashboard/charts) */}
      <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)] space-y-4">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#2D2258]">
            Galeri Grafik Ringkasan Laporan (BQ1–BQ5)
          </h2>
          <p className="text-xs text-[#7B7696] mt-0.5">
            Grafik resmi laporan analitik yang selalu siap dibaca kapan pun sebagai ringkasan visual.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {dynamicCharts.map((chart) => (
            <article
              key={chart.id}
              className="rounded-xl border border-[#EEF0F7] bg-[#FAFBFD] overflow-hidden flex flex-col"
            >
              <div className="p-4 border-b border-[#EEF0F7] bg-white">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#F3EEFA] px-2.5 py-0.5 text-[10px] font-bold text-[#524480]">
                    {chart.badge}
                  </span>
                  <h3 className="font-display text-xs sm:text-sm font-bold text-[#2D2258]">
                    {chart.title}
                  </h3>
                </div>
                <p className="text-[11px] text-[#6E698A] mt-1">{chart.desc}</p>
              </div>
              <div className="p-3 bg-white flex-1 flex items-center justify-center">
                <img
                  src={chart.src}
                  alt={chart.title}
                  className="w-full h-auto rounded-lg object-contain border border-[#F1F2F8]"
                  loading="lazy"
                />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
