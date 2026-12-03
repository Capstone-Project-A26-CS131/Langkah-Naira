import React from "react";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Users,
} from "lucide-react";

export default function DataScienceInsightsCard({
  kpiSummary,
  periodLabel = "",
  onOpenSchedule,
  onOpenTherapists,
  onOpenDsAnalytics,
}) {
  if (!kpiSummary) return null;

  const bq1 = kpiSummary.bq1_kehadiran_dan_switch || {};
  const bq2 = kpiSummary.bq2_utilisasi_praktisi || {};
  const bq3 = Array.isArray(kpiSummary.bq3_okupansi_ruangan)
    ? kpiSummary.bq3_okupansi_ruangan
    : [];
  const bq4 = kpiSummary.bq4_deteksi_bentrok || {};
  const bq5 = kpiSummary.bq5_pendaftaran_dan_digitalisasi || {};

  const topPractitioners = (bq2.praktisi_tertinggi || [])
    .filter((item) => Number(item.utilisasi_hari_tugas_pct) > 0)
    .slice(0, 4);

  return (
    <section
      id="analitik-data-science"
      className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)] space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
            <BarChart3 size={12} />
            Analitik Data Science
          </span>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#2D2258] mt-2">
            Ringkasan Operasional &amp; Rekomendasi Kapasitas
          </h2>
          <p className="text-xs text-[#7B7696] mt-0.5">
            Hasil olahan dataset bersih ({periodLabel || kpiSummary.periode_analisis}) untuk pemantauan kehadiran, beban ruang, dan risiko bentrok.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenDsAnalytics && (
            <button
              type="button"
              onClick={onOpenDsAnalytics}
              className="rounded-full border border-[#DDD3F0] bg-[#FAF8FE] px-3 py-1.5 text-[11px] font-bold text-[#524480] hover:bg-[#F3EEFA] transition-colors"
            >
              Buka Grafik &amp; Streamlit
            </button>
          )}
          {onOpenTherapists && (
            <button
              type="button"
              onClick={onOpenTherapists}
              className="rounded-full border border-[#DCE8F5] bg-[#F8FAFD] px-3 py-1.5 text-[11px] font-bold text-[#0077B6] hover:bg-[#EDF5FD] transition-colors"
            >
              Cek Kuota Praktisi
            </button>
          )}
          {onOpenSchedule && (
            <button
              type="button"
              onClick={onOpenSchedule}
              className="rounded-full bg-[#524480] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#3E3263] transition-colors"
            >
              Atur Slot Anti-Bentrok
            </button>
          )}
        </div>
      </div>

      {/* 4 Ringkasan KPI Utama DS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#BCEAD0] bg-[#F4FCF7] p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#1E974B]">
            <span>Keterisian Slot Efektif</span>
            <CheckCircle2 size={14} />
          </div>
          <strong className="font-display text-2xl font-bold text-[#1E974B] block mt-1.5">
            {bq1.tingkat_terisi_efektif_pct ?? 0}%
          </strong>
          <p className="text-[11px] text-[#4C6B58] mt-1">
            Hadir {bq1.tingkat_hadir_murni_pct ?? 0}% + Switch {bq1.kontribusi_switch_pct ?? 0}% ({bq1.total_slot_terisi_efektif ?? 0}/{bq1.total_sesi_terjadwal ?? 0} sesi).
          </p>
        </div>

        <div className="rounded-xl border border-[#FAD7D7] bg-[#FFF6F6] p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#B33939]">
            <span>Konflik Jadwal Historis</span>
            <AlertTriangle size={14} />
          </div>
          <strong className="font-display text-2xl font-bold text-[#B33939] block mt-1.5">
            {bq4.total_sesi_terdampak_konflik ?? 0} Sesi
          </strong>
          <p className="text-[11px] text-[#7D4B4B] mt-1">
            Puncak: {bq4.hari_terpadat || "Senin"}. Dasar penerapan penguncian slot Zero Double-Booking.
          </p>
        </div>

        <div className="rounded-xl border border-[#F5DFA0] bg-[#FFFDF2] p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#9A6B00]">
            <span>Praktisi Aktif &amp; Beban Puncak</span>
            <Users size={14} />
          </div>
          <strong className="font-display text-2xl font-bold text-[#8A5A00] block mt-1.5">
            {bq2.total_praktisi_terapi_pendamping ?? 0} / {bq2.total_karyawan_aktif ?? 0}
          </strong>
          <p className="text-[11px] text-[#7A6A3B] mt-1">
            Utilisasi tertinggi: {topPractitioners[0]?.nama_panggilan || "Firoh"} ({topPractitioners[0]?.utilisasi_hari_tugas_pct ?? 0}%).
          </p>
        </div>

        <div className="rounded-xl border border-[#BAE6FD] bg-[#F3FAFF] p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#0077B6]">
            <span>Efisiensi Formulir Digital</span>
            <Clock size={14} />
          </div>
          <strong className="font-display text-2xl font-bold text-[#0077B6] block mt-1.5">
            {bq5.persentase_efisiensi_waktu_pct ?? 0}%
          </strong>
          <p className="text-[11px] text-[#3F6980] mt-1">
            Hemat {bq5.rata_hemat_waktu_menit ?? 0} menit/siswa ({bq5.rata_durasi_manual_menit ?? 0} mnt &rarr; {bq5.target_durasi_digital_menit ?? 3.5} mnt).
          </p>
        </div>
      </div>

      {/* Okupansi Ruangan & Utilisasi Praktisi */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
        <div className="rounded-xl border border-[#EEF0F7] bg-[#FAFBFD] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#2D2258] flex items-center gap-1.5">
              <Building2 size={14} className="text-[#5B4B9A]" />
              Okupansi Ruangan Terapi (144 Slot/Ruang)
            </h3>
            <span className="text-[10px] font-semibold text-[#7B7696]">BQ3</span>
          </div>
          <div className="space-y-2.5">
            {bq3.map((room) => {
              const pct = Number(room.okupansi_terjadwal_pct || 0);
              const isOverload = pct > 100;
              return (
                <div key={room.ruangan_id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#2D2258] truncate pr-2">
                      {room.nama_ruangan}
                    </span>
                    <span
                      className={`font-bold shrink-0 ${
                        isOverload ? "text-[#B33939]" : "text-[#5E587A]"
                      }`}
                    >
                      {room.total_sesi_terpakai} sesi · {pct}%
                      {isOverload ? " (Overload)" : ""}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#ECEEF6] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isOverload ? "bg-[#EE726F]" : "bg-[#5B4B9A]"
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#EEF0F7] bg-[#FAFBFD] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#2D2258] flex items-center gap-1.5">
              <Users size={14} className="text-[#22B559]" />
              Utilisasi Beban Harian Praktisi Tertinggi
            </h3>
            <span className="text-[10px] font-semibold text-[#7B7696]">BQ2</span>
          </div>
          <div className="space-y-2.5">
            {topPractitioners.map((person) => {
              const pct = Number(person.utilisasi_hari_tugas_pct || 0);
              const isOverload = pct > 100;
              return (
                <div key={person.terapis_id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#2D2258] truncate pr-2">
                      {person.nama_panggilan}{" "}
                      <span className="text-[#7B7696] font-normal">
                        ({person.spesialisasi_layanan})
                      </span>
                    </span>
                    <span
                      className={`font-bold shrink-0 ${
                        isOverload ? "text-[#B33939]" : "text-[#1E974B]"
                      }`}
                    >
                      {pct}%{isOverload ? " (Melebihi kuota)" : ""}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#ECEEF6] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isOverload ? "bg-[#EE726F]" : "bg-[#22B559]"
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
