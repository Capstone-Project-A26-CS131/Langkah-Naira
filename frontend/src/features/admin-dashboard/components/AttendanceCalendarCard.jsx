import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getEffectiveBookingStatus,
  toLocalIsoDate,
} from "../../booking/lib/bookingStorage";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export default function AttendanceCalendarCard({
  bookings = [],
  onOpenSchedule,
}) {
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => toLocalIsoDate(today), [today]);

  const [viewMonth, setViewMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [selectedIso, setSelectedIso] = useState(todayIso);

  const sessionsByDate = useMemo(() => {
    const map = new Map();
    bookings.forEach((b) => {
      const iso = b?.iso_date;
      if (!iso) return;
      const effectiveStatus = getEffectiveBookingStatus(b);
      if (effectiveStatus === "cancelled") return;
      const prev = map.get(iso) || { active: 0, completed: 0, items: [] };
      if (effectiveStatus === "completed") {
        prev.completed += 1;
      } else {
        prev.active += 1;
      }
      prev.items.push(b);
      map.set(iso, prev);
    });
    return map;
  }, [bookings]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthLastDay = new Date(year, month, 0).getDate();

    const cells = [];
    for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
      const dayNum = prevMonthLastDay - i;
      const d = new Date(year, month - 1, dayNum);
      cells.push({
        day: String(dayNum).padStart(2, "0"),
        iso: toLocalIsoDate(d),
        muted: true,
      });
    }

    for (let dNum = 1; dNum <= daysInMonth; dNum += 1) {
      const d = new Date(year, month, dNum);
      cells.push({
        day: String(dNum).padStart(2, "0"),
        iso: toLocalIsoDate(d),
        muted: false,
      });
    }

    const trailingCount = (7 - (cells.length % 7)) % 7;
    for (let t = 1; t <= trailingCount; t += 1) {
      const d = new Date(year, month + 1, t);
      cells.push({
        day: String(t).padStart(2, "0"),
        iso: toLocalIsoDate(d),
        muted: true,
      });
    }
    return cells;
  }, [viewMonth]);

  const monthLabel = `${MONTH_NAMES[viewMonth.getMonth()]} ${viewMonth.getFullYear()}`;
  const selectedInfo = sessionsByDate.get(selectedIso);
  const selectedDateLabel = useMemo(() => {
    const [y, m, d] = String(selectedIso).split("-").map(Number);
    if (!y || !m || !d) return selectedIso;
    return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
  }, [selectedIso]);

  const handleShiftMonth = (delta) => {
    setViewMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1),
    );
  };

  return (
    <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-sm sm:text-base font-bold text-[#2D2258]">
          Kalender &amp; Kehadiran
        </h2>
        <Button
          type="button"
          variant="link"
          onClick={onOpenSchedule}
          className="text-[11px] font-bold text-[#5B4B9A] p-0 h-auto hover:underline"
        >
          Atur Jadwal &rarr;
        </Button>
      </div>

      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => handleShiftMonth(-1)}
          aria-label="Bulan sebelumnya"
          className="w-7 h-7 rounded-full bg-[#FDECEC] text-[#EE726F] hover:bg-[#FAD6D6] flex items-center justify-center transition-colors"
        >
          <ChevronLeft size={15} />
        </button>
        <strong className="text-xs sm:text-sm font-bold text-[#2D2258]">
          {monthLabel}
        </strong>
        <button
          type="button"
          onClick={() => handleShiftMonth(1)}
          aria-label="Bulan berikutnya"
          className="w-7 h-7 rounded-full bg-[#F3F4F9] text-[#6B6587] hover:bg-[#E7E9F3] flex items-center justify-center transition-colors"
        >
          <ChevronRight size={15} />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center bg-[#F7F8FC] rounded-lg py-2 mb-3 text-[11px] font-bold text-[#5E587A]">
        <span>Min</span>
        <span>Sen</span>
        <span>Sel</span>
        <span>Rab</span>
        <span>Kam</span>
        <span>Jum</span>
        <span>Sab</span>
      </div>

      <div className="grid grid-cols-7 gap-y-1.5 text-center text-xs font-semibold">
        {calendarCells.map((item) => {
          const info = sessionsByDate.get(item.iso);
          const hasActive = (info?.active || 0) > 0;
          const hasCompleted = (info?.completed || 0) > 0;
          const isToday = item.iso === todayIso;
          const isSelected = item.iso === selectedIso;

          let cellStyle = "text-[#3E375C] hover:bg-[#F3F4F9]";
          if (item.muted) {
            cellStyle = "text-slate-300";
          } else if (hasActive) {
            cellStyle = "bg-[#22B559] text-white font-bold shadow-sm";
          } else if (hasCompleted) {
            cellStyle = "bg-[#F5BE1A] text-white font-bold shadow-sm";
          }

          return (
            <div
              key={item.iso}
              className="h-8 flex items-center justify-center"
            >
              <button
                type="button"
                onClick={() => setSelectedIso(item.iso)}
                className={`w-7 h-7 flex items-center justify-center rounded-full transition-all ${cellStyle} ${
                  isToday && !hasActive && !hasCompleted
                    ? "ring-2 ring-[#5B4B9A]/40 font-bold text-[#2D2258]"
                    : ""
                } ${isSelected ? "ring-2 ring-offset-1 ring-[#5B4B9A]" : ""}`}
                title={
                  info
                    ? `${item.iso}: ${info.active} aktif, ${info.completed} selesai`
                    : item.iso
                }
              >
                {item.day}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pt-3 border-t border-[#F4F5FA] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-3 text-[#6E698A]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22B559]" />
            Terjadwal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F5BE1A]" />
            Selesai
          </span>
        </div>
        <span className="font-semibold text-[#2D2258]">
          {selectedDateLabel}:{" "}
          {selectedInfo
            ? `${selectedInfo.active} aktif · ${selectedInfo.completed} selesai`
            : "Belum ada sesi"}
        </span>
      </div>
    </section>
  );
}
