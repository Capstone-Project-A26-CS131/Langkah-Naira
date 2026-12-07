import React, { useState } from "react";
import {
  Building2,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock3,
  UserRound,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getEffectiveBookingStatus } from "../lib/bookingStorage";

export default function BookingHistoryList({
  bookings = [],
  title = "Riwayat Jadwal Terbooking",
  subtitle = "Daftar jadwal sesi terapi yang tersimpan sementara di browser ini (siap disinkronkan saat API booking backend tersedia).",
  emptyText = "Belum ada jadwal terapi yang dibooking.",
  showStatusFilter = false,
  onCancelBooking,
  onCompleteBooking,
  actionSlot = null,
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionError, setActionError] = useState("");

  const activeCount = bookings.filter(
    (b) => getEffectiveBookingStatus(b) === "booked",
  ).length;

  const visibleBookings = showStatusFilter
    ? bookings.filter((b) => {
        const effective = getEffectiveBookingStatus(b);
        if (statusFilter === "active") return effective === "booked";
        if (statusFilter === "completed") return effective === "completed";
        if (statusFilter === "cancelled") return effective === "cancelled";
        return true;
      })
    : bookings;

  const handleAction = async (fn, bookingId) => {
    if (!fn) return;
    setActionError("");
    try {
      await fn(bookingId);
    } catch (error) {
      setActionError(error?.message || "Aksi pada jadwal tidak dapat diproses.");
    }
  };

  return (
    <section className="rounded-3xl border border-[#DCE8F5] bg-white/95 p-5 sm:p-6 shadow-[0_12px_32px_rgba(45,34,88,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F2EEF9]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EEFA] border border-[#DDD3F0] px-2.5 py-0.5 text-[10px] font-bold text-[#524480]">
              <CalendarDays size={12} />
              {activeCount} Jadwal Aktif
            </span>
            <h2 className="font-display text-lg font-bold text-[#2A2345]">
              {title}
            </h2>
          </div>
          <p className="text-xs text-[#78718E] mt-1">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showStatusFilter && (
            <div className="inline-flex rounded-full border border-[#DDD3F0] bg-[#FAF8FE] p-0.5 text-[11px] font-bold">
              {[
                { id: "all", label: "Semua" },
                { id: "active", label: "Terjadwal" },
                { id: "completed", label: "Selesai" },
                { id: "cancelled", label: "Dibatalkan" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    statusFilter === opt.id
                      ? "bg-[#524480] text-white"
                      : "text-[#524480] hover:bg-[#F3EEFA]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          {actionSlot}
        </div>
      </div>

      {actionError && (
        <p
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {visibleBookings.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[#DCE8F5] bg-[#FAF8FE] px-4 py-6 text-center text-xs text-[#78718E]">
          {bookings.length > 0 && showStatusFilter
            ? "Tidak ada jadwal dengan filter status tersebut."
            : emptyText}
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {visibleBookings.map((booking) => {
            const effectiveStatus = getEffectiveBookingStatus(booking);
            const isCancelled = effectiveStatus === "cancelled";
            const isCompleted = effectiveStatus === "completed";
            const isBooked = effectiveStatus === "booked";

            return (
              <article
                key={booking.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  isCancelled
                    ? "border-slate-200 bg-slate-50/80 opacity-80"
                    : isCompleted
                      ? "border-[#DCE8F5] bg-[#F8FBFF]"
                      : "border-[#ECE7F6] bg-white shadow-xs"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[#524480]">
                      {booking.id}
                    </span>
                    {booking.is_dummy && (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        Dummy
                      </span>
                    )}
                  </div>
                  {isCancelled ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-500">
                      <XCircle size={11} /> Dibatalkan
                    </span>
                  ) : isCompleted ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-0.5 text-[10px] font-bold text-[#0369A1]">
                      <CheckCheck size={11} /> Selesai
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#BCEAD0] bg-[#E9F9EF] px-2.5 py-0.5 text-[10px] font-bold text-[#1E974B]">
                      <CheckCircle2 size={11} /> Terjadwal
                    </span>
                  )}
                </div>

                <h3 className="mt-1.5 font-display text-sm font-bold text-[#2A2345] truncate">
                  {booking.student_name}
                  {booking.student_id ? (
                    <span className="ml-1.5 font-mono text-[11px] font-semibold text-[#78718E]">
                      ({booking.student_id})
                    </span>
                  ) : null}
                </h3>

                <div className="mt-2.5 grid gap-1.5 text-xs text-[#5E5678]">
                  <p className="flex items-center gap-1.5">
                    <CalendarDays size={13} className="text-[#524480] shrink-0" />
                    <span>
                      {booking.day}, {booking.short_label || `${booking.date} ${booking.month_label || ""}`}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock3 size={13} className="text-[#524480] shrink-0" />
                    <span>{booking.time}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <UserRound size={13} className="text-[#524480] shrink-0" />
                    <span className="truncate">{booking.therapist}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Building2 size={13} className="text-[#524480] shrink-0" />
                    <span>
                      {booking.room || "Ruang Terapi 01"} · {booking.service || "Terapi Wicara"}
                    </span>
                  </p>
                </div>

                {isBooked && (onCancelBooking || onCompleteBooking) && (
                  <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-[#F4F1FA] pt-2.5">
                    {onCompleteBooking && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAction(onCompleteBooking, booking.id)}
                        className="h-7 rounded-full border-[#BAE6FD] px-3 text-[11px] font-bold text-[#0369A1] hover:bg-[#E0F2FE]"
                      >
                        Tandai Selesai
                      </Button>
                    )}
                    {onCancelBooking && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAction(onCancelBooking, booking.id)}
                        className="h-7 rounded-full border-[#FAD7D7] px-3 text-[11px] font-bold text-[#B33939] hover:bg-[#FDF2F2]"
                      >
                        Batalkan Jadwal
                      </Button>
                    )}
                  </div>
                )}

                {isCompleted && (
                  <p className="mt-3 border-t border-[#E6EEF8] pt-2 text-[11px] font-medium text-[#0369A1]">
                    Sesi terapi telah selesai dan tidak dapat dibatalkan.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
