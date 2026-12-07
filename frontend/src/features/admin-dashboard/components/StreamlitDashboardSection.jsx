import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  ExternalLink,
  Link2,
  MonitorPlay,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";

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
    (import.meta.env.DEV ? "http://localhost:8501" : "");

  const [savedUrl, setSavedUrl] = useState(() => {
    try {
      return localStorage.getItem(DS_URL_STORAGE_KEY) || defaultEnvUrl;
    } catch {
      return defaultEnvUrl;
    }
  });
  const [urlInput, setUrlInput] = useState(savedUrl);
  const [showEmbed, setShowEmbed] = useState(() => Boolean(savedUrl));
  const [frameKey, setFrameKey] = useState(0);
  const [urlNotice, setUrlNotice] = useState("");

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
      setUrlNotice("URL preview Streamlit dikosongkan.");
      return;
    }
    const nextEmbed = buildEmbedUrl(trimmed);
    if (!nextEmbed) {
      setUrlNotice("Format URL tidak valid. Sertakan http:// atau https://");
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
    setUrlNotice("URL Streamlit diterapkan ke panel preview.");
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              <BarChart3 size={12} />
              Integrasi Dashboard Data Science
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#2D2258] mt-2">
              Dashboard Analitik &amp; Streamlit (DS)
            </h1>
            <p className="text-xs sm:text-sm text-[#7B7696] mt-1">
              Tampilkan dashboard Streamlit DS (BQ1–BQ5) di halaman ini. Angka mengikuti sumber data yang sedang digunakan Streamlit.
            </p>
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Streamlit dapat membaca tabel PostgreSQL jika DATABASE_URL tersedia; jika tidak, ia memakai file olahan. Galeri gambar BQ1–BQ5 di bawah selalu berupa snapshot. Periksa “Sumber Data Aktif” di sidebar Streamlit untuk melihat sumber yang sedang digunakan.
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
                {showEmbed ? "Sembunyikan Frame Streamlit" : "Buka Frame Streamlit"}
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

        {/* Form URL Preview Streamlit (Lokal / Streamlit Cloud) */}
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
              placeholder="Tempel URL Streamlit (contoh lokal: http://localhost:8501 atau https://...streamlit.app)"
              className="w-full h-9 rounded-full border border-[#DCE8F5] bg-[#FAFBFD] pl-9 pr-4 text-xs text-[#2D2258] placeholder-[#9A95B5] outline-none focus:border-[#524480] focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              size="sm"
              className="h-9 rounded-full bg-[#0077B6] hover:bg-[#005F94] px-4 text-xs font-bold text-white"
            >
              Terapkan URL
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
                  URL Streamlit belum diset untuk pratinjau live.
                </p>
                <p>
                  Untuk mencoba secara lokal: jalankan{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-[#E5E7F1] text-[#2D2258]">
                    streamlit run data-science/dashboard/app.py
                  </code>{" "}
                  lalu masukkan{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-[#E5E7F1] text-[#2D2258]">
                    http://localhost:8501
                  </code>{" "}
                  pada kolom URL di atas (atau isi link Streamlit Cloud berawalan{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-[#E5E7F1] text-[#2D2258]">
                    https://
                  </code>
                  ).
                </p>
              </div>
            ) : isHttpsPageWithHttpTarget ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 flex items-start gap-2.5">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <div>
                  <strong className="font-bold block">
                    URL lokal HTTP tidak bisa di-embed di halaman HTTPS
                  </strong>
                  <span>
                    Saat membuka web live (`https://...`), masukkan URL Streamlit Cloud yang memakai{" "}
                    <code>https://</code>, atau buka preview lokal lewat `http://localhost:5173`.
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#DCE8F5] overflow-hidden bg-[#F8FAFC]">
                <div className="px-4 py-2 bg-[#F4F5FA] border-b border-[#E5E7F1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5E587A]">
                  <span>
                    Sumber Frame:{" "}
                    <strong className="text-[#2D2258] font-mono">
                      {embedUrl}
                    </strong>
                  </span>
                  <span>
                    Jika frame kosong, pastikan server Streamlit sedang aktif atau sudah di-deploy.
                  </span>
                </div>
                <iframe
                  key={frameKey}
                  src={embedUrl}
                  title="Dashboard Analitik Data Science Langkah Naira"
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
            Visualisasi Grafik Analisis Data Science (BQ1–BQ5)
          </h2>
          <p className="text-xs text-[#7B7696] mt-0.5">
            Grafik resmi dari `data-science/dashboard/charts/` sehingga tetap dapat ditinjau langsung di FE meskipun server Streamlit lokal sedang mati.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {DS_CHARTS.map((chart) => (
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
