import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  RefreshCw,
  Users,
  Building,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { API_URL, getAuthConfig } from "../../../lib/backendApi";
import { getFriendlyApiError } from "../../../lib/apiError";
import { toLocalIsoDate } from "../../booking/lib/bookingStorage";

export default function BackendAnalyticsSection() {
  const ninetyDaysAgoStr = toLocalIsoDate(new Date(Date.now() - 90 * 86400000));
  const sixtyDaysAheadStr = toLocalIsoDate(new Date(Date.now() + 60 * 86400000));

  const [startDate, setStartDate] = useState(ninetyDaysAgoStr);
  const [endDate, setEndDate] = useState(sixtyDaysAheadStr);
  const [statusFilter, setStatusFilter] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [analyticsData, setAnalyticsData] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        start_date: startDate,
        end_date: endDate,
      });
      if (statusFilter) params.append("status", statusFilter);
      if (serviceFilter) params.append("service_type", serviceFilter);

      const response = await axios.get(
        `${API_URL}/api/analytics/overview?${params.toString()}`,
        getAuthConfig()
      );
      setAnalyticsData(response.data.data);
    } catch (err) {
      setError(getFriendlyApiError(err, "Gagal memuat data analitik."));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, statusFilter, serviceFilter]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  useEffect(() => {
    const handleBookingsUpdated = () => fetchAnalytics();
    window.addEventListener("ln:bookings-updated", handleBookingsUpdated);
    return () => {
      window.removeEventListener("ln:bookings-updated", handleBookingsUpdated);
    };
  }, [fetchAnalytics]);

  const summary = analyticsData?.summary || {};
  const series = analyticsData?.series || {};

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF8FF] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0077B6]">
              <BarChart3 size={12} />
              Analitik Layanan &amp; Sesi Terapi
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#2D2258] mt-2">
              Analitik Operasional &amp; Kinerja Layanan
            </h2>
            <p className="text-xs sm:text-sm text-[#7B7696] mt-1">
              Ringkasan data, grafik kunjungan, okupansi ruangan, dan beban kerja terapis secara real-time.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchAnalytics}
              disabled={loading}
              className="h-9 rounded-full border-[#DCE8F5] px-4 text-xs font-bold text-[#524480] hover:bg-[#F3EEFA] gap-1.5"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              <span>Muat Ulang</span>
            </Button>
          </div>
        </div>

        {/* Filter Form */}
        <div className="mt-5 pt-4 border-t border-[#F4F5FA] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#2D2258] mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-9 rounded-xl border border-[#DCE8F5] bg-[#FAFBFD] px-3 text-xs text-[#2D2258] outline-none focus:border-[#524480]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#2D2258] mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full h-9 rounded-xl border border-[#DCE8F5] bg-[#FAFBFD] px-3 text-xs text-[#2D2258] outline-none focus:border-[#524480]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#2D2258] mb-1">
              Status Sesi Terapi
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full h-9 rounded-xl border border-[#DCE8F5] bg-[#FAFBFD] px-3 text-xs text-[#2D2258] outline-none focus:border-[#524480]"
            >
              <option value="">Semua Status</option>
              <option value="confirmed">Terkonfirmasi</option>
              <option value="completed">Selesai</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button
              type="button"
              onClick={fetchAnalytics}
              className="w-full h-9 rounded-xl bg-[#524480] hover:bg-[#3E3263] text-xs font-bold text-white"
            >
              Terapkan Filter
            </Button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-4 border border-[#EEF0F7] shadow-sm space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-12" />
            </div>
          ))
        ) : (
          <>
            <div className="bg-white rounded-2xl p-4 border border-[#EEF0F7] shadow-sm">
              <span className="text-[11px] font-semibold text-[#8E89A8]">Total Sesi</span>
              <h3 className="text-xl font-bold text-[#2D2258] mt-1">{summary.total_bookings ?? 0}</h3>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-[#EEF0F7] shadow-sm">
              <span className="text-[11px] font-semibold text-[#22B559]">Terkonfirmasi</span>
              <h3 className="text-xl font-bold text-[#2D2258] mt-1">{summary.confirmed_bookings ?? 0}</h3>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-[#EEF0F7] shadow-sm">
              <span className="text-[11px] font-semibold text-[#0077B6]">Selesai</span>
              <h3 className="text-xl font-bold text-[#2D2258] mt-1">{summary.completed_bookings ?? 0}</h3>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-[#EEF0F7] shadow-sm">
              <span className="text-[11px] font-semibold text-red-500">Dibatalkan</span>
              <h3 className="text-xl font-bold text-[#2D2258] mt-1">{summary.cancelled_bookings ?? 0}</h3>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-[#EEF0F7] shadow-sm">
              <span className="text-[11px] font-semibold text-[#524480]">Kapasitas Slot</span>
              <h3 className="text-xl font-bold text-[#2D2258] mt-1">{summary.total_slots ?? 0}</h3>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-[#EEF0F7] shadow-sm">
              <span className="text-[11px] font-semibold text-[#00B4D8]">Slot Kosong</span>
              <h3 className="text-xl font-bold text-[#2D2258] mt-1">{summary.available_slots ?? 0}</h3>
            </div>
          </>
        )}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Bookings by Service */}
        <div className="bg-white rounded-2xl p-5 border border-[#EEF0F7] shadow-sm space-y-4">
          <div>
            <h3 className="font-display text-sm font-bold text-[#2D2258]">
              Distribusi Sesi Berdasarkan Layanan
            </h3>
            <p className="text-[11px] text-[#7B7696]">Proporsi kunjungan terapi berdasarkan kategori layanan</p>
          </div>
          {loading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                  <Skeleton className="h-2.5 w-full rounded-full" />
                </div>
              ))}
            </div>
          ) : !series.bookings_by_service || series.bookings_by_service.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8E89A8]">Belum ada data layanan pada rentang tanggal ini.</div>
          ) : (
            <div className="space-y-3">
              {series.bookings_by_service.map((item) => {
                const maxCount = Math.max(...series.bookings_by_service.map(i => i.count), 1);
                const pct = Math.round((item.count / maxCount) * 100);
                return (
                  <div key={item.service_type} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-[#2D2258]">
                      <span>{item.service_type}</span>
                      <span className="text-[#524480]">{item.count} sesi</span>
                    </div>
                    <div className="h-2.5 w-full bg-[#F3EEFA] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#524480] rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(pct, 5)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bookings by Status */}
        <div className="bg-white rounded-2xl p-5 border border-[#EEF0F7] shadow-sm space-y-4">
          <div>
            <h3 className="font-display text-sm font-bold text-[#2D2258]">
              Status Pelaksanaan Sesi
            </h3>
            <p className="text-[11px] text-[#7B7696]">Perbandingan status terkonfirmasi, selesai, dan dibatalkan</p>
          </div>
          {loading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                  <Skeleton className="h-2.5 w-full rounded-full" />
                </div>
              ))}
            </div>
          ) : !series.bookings_by_status || series.bookings_by_status.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8E89A8]">Belum ada data status pada rentang tanggal ini.</div>
          ) : (
            <div className="space-y-3">
              {series.bookings_by_status.map((item) => {
                const labels = {
                  confirmed: "Terkonfirmasi",
                  completed: "Selesai",
                  cancelled: "Dibatalkan",
                };
                const colors = {
                  confirmed: { bg: "bg-[#22B559]", text: "text-[#22B559]" },
                  completed: { bg: "bg-[#0077B6]", text: "text-[#0077B6]" },
                  cancelled: { bg: "bg-red-500", text: "text-red-500" },
                };
                const maxCount = Math.max(...series.bookings_by_status.map(i => i.count), 1);
                const pct = Math.round((item.count / maxCount) * 100);
                const cfg = colors[item.status] || { bg: "bg-[#524480]", text: "text-[#524480]" };
                const labelText = labels[item.status] || item.status;
                return (
                  <div key={item.status} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-[#2D2258] capitalize">
                      <span>{labelText}</span>
                      <span className={cfg.text}>{item.count} sesi</span>
                    </div>
                    <div className="h-2.5 w-full bg-[#F4F5FA] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${cfg.bg} rounded-full transition-all duration-500`}
                        style={{ width: `${Math.max(pct, 5)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bookings by Room */}
        <div className="bg-white rounded-2xl p-5 border border-[#EEF0F7] shadow-sm space-y-4">
          <div>
            <h3 className="font-display text-sm font-bold text-[#2D2258]">
              Tingkat Okupansi Ruang Terapi
            </h3>
            <p className="text-[11px] text-[#7B7696]">Jumlah sesi penggunaan di setiap ruang terapi</p>
          </div>
          {loading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                  <Skeleton className="h-2.5 w-full rounded-full" />
                </div>
              ))}
            </div>
          ) : !series.bookings_by_room || series.bookings_by_room.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8E89A8]">Belum ada data ruangan pada rentang tanggal ini.</div>
          ) : (
            <div className="space-y-3">
              {series.bookings_by_room.map((item) => {
                const maxCount = Math.max(...series.bookings_by_room.map(i => i.count), 1);
                const pct = Math.round((item.count / maxCount) * 100);
                return (
                  <div key={item.room} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-[#2D2258]">
                      <span>{item.room}</span>
                      <span className="text-[#0077B6]">{item.count} sesi</span>
                    </div>
                    <div className="h-2.5 w-full bg-[#EBF8FF] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0077B6] rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(pct, 5)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bookings by Therapist */}
        <div className="bg-white rounded-2xl p-5 border border-[#EEF0F7] shadow-sm space-y-4">
          <div>
            <h3 className="font-display text-sm font-bold text-[#2D2258]">
              Beban Kerja &amp; Penugasan Terapis
            </h3>
            <p className="text-[11px] text-[#7B7696]">Jumlah sesi penanganan oleh masing-masing tenaga terapis</p>
          </div>
          {loading ? (
            <div className="space-y-3 py-2 max-h-64 overflow-hidden">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex justify-between">
                    <Skeleton className="h-3 w-36" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                  <Skeleton className="h-2.5 w-full rounded-full" />
                </div>
              ))}
            </div>
          ) : !series.bookings_by_therapist || series.bookings_by_therapist.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8E89A8]">Belum ada data terapis pada rentang tanggal ini.</div>
          ) : (
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {series.bookings_by_therapist.map((item) => {
                const maxCount = Math.max(...series.bookings_by_therapist.map(i => i.count), 1);
                const pct = Math.round((item.count / maxCount) .toFixed(1) * 100);
                return (
                  <div key={item.therapist_id} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-[#2D2258]">
                      <span>{item.therapist_name}</span>
                      <span className="text-[#5B4B9A]">{item.count} sesi</span>
                    </div>
                    <div className="h-2.5 w-full bg-[#F3EEFA] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#5B4B9A] rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(pct, 5)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
