import React, { useState, useEffect } from "react";
import axios from "axios";
import { ArrowRight } from "lucide-react";
import { API_URL, getAuthConfig } from "../../../lib/backendApi";

export default function BackendAnalyticsSummaryCard({ onViewFullAnalytics }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const today = new Date().toISOString().split("T")[0];
        const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0];
        const res = await axios.get(
          `${API_URL}/api/analytics/overview?start_date=${thirtyDaysAgo}&end_date=${today}`,
          getAuthConfig()
        );
        setSummary(res.data.data.summary);
      } catch {
        // Fallback silently if offline or not admin
      } finally {
        setLoading(false);
      }
    };
    fetchSummary();
  }, []);

  if (loading) return null;
  if (!summary) return null;

  return (
    <div className="bg-gradient-to-br from-[#2D2258] to-[#524480] rounded-2xl p-5 sm:p-6 text-white shadow-[0_10px_25px_rgba(45,34,88,0.15)] space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            Live API
          </span>
          <h3 className="font-display text-sm sm:p-0 sm:text-base font-bold text-white">
            Ringkasan Analitik Backend (30 Hari Terakhir)
          </h3>
        </div>
        <button
          type="button"
          onClick={onViewFullAnalytics}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#EBF8FF] hover:text-white transition-colors"
        >
          <span>Detail Analitik</span>
          <ArrowRight size={14} />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        <div className="bg-white/10 rounded-xl p-3 backdrop-blur-sm">
          <span className="text-[10px] text-white/70 block">Total Booking</span>
          <span className="text-lg font-bold text-white">{summary.total_bookings ?? 0}</span>
        </div>
        <div className="bg-white/10 rounded-xl p-3 backdrop-blur-sm">
          <span className="text-[10px] text-white/70 block">Confirmed</span>
          <span className="text-lg font-bold text-[#65D88C]">{summary.confirmed_bookings ?? 0}</span>
        </div>
        <div className="bg-white/10 rounded-xl p-3 backdrop-blur-sm">
          <span className="text-[10px] text-white/70 block">Completed</span>
          <span className="text-lg font-bold text-[#4BB5EB]">{summary.completed_bookings ?? 0}</span>
        </div>
        <div className="bg-white/10 rounded-xl p-3 backdrop-blur-sm">
          <span className="text-[10px] text-white/70 block">Cancelled</span>
          <span className="text-lg font-bold text-[#F5A09E]">{summary.cancelled_bookings ?? 0}</span>
        </div>
      </div>
    </div>
  );
}
