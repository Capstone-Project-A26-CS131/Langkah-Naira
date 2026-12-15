import React, { useState } from "react";
import {
  Building2,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock3,
  UserRound,
  XCircle,
  AlertCircle,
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
  const [pendingAction, setPendingAction] = useState(null); // { type: 'cancel'|'complete', booking, bookingId }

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

  const handleAction = (type, booking, bookingId) => {
    setActionError("");
    setPendingAction({ type, booking, bookingId });
  };

  const executePendingAction = async () => {
    if (!pendingAction) return;
    const { type, booking, bookingId } = pendingAction;
    try {
      if (type === 'cancel' && onCancelBooking) {
        await onCancelBooking(bookingId);
      } else if (type === 'complete' && onCompleteBooking) {
        await onCompleteBooking(bookingId);
      }
    } catch (error) {
      setActionError(error?.message || "Aksi pada jadwal tidak dapat diproses.");
    } finally {
      setPendingAction(null);
    }
  };

  const cancelPendingAction = () => {
    setPendingAction(null);
    setActionError("");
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
                        onClick={() => handleAction('complete', booking, booking.id)}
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
                        onClick={() => handleAction('cancel', booking, booking.id)}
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

      {/* Confirmation Modal */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4" role="presentation" onClick={cancelPendingAction}>
          <section className="w-full max-w-md rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="confirm-action-title" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={cancelPendingAction}
              className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center"
              aria-label="Tutup"
            >
              <XCircle size={16} />
            </button>

            <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              {pendingAction.type === 'cancel' ? 'Batalkan Jadwal' : 'Tandai Selesai'}
            </span>
            <h2 id="confirm-action-title" className="mt-2 font-display text-lg font-bold text-[#2D2258]">
              {pendingAction.type === 'cancel' ? 'Batalkan jadwal ini?' : 'Tandai sesi sebagai selesai?'}
            </h2>
            <p className="mt-1 text-xs text-[#6E6888]">
              {pendingAction.type === 'cancel'
                ? 'Jadwal akan dibatalkan dan slot akan tersedia kembali untuk siswa lain.'
                : 'Sesi akan ditandai selesai. Tindakan ini tidak dapat dibatalkan.'}
            </p>

            <div className="mt-4 rounded-xl bg-[#FAF8FE] border border-[#ECE7F6] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-12 rounded-lg bg-[#524480] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {(pendingAction.booking.student_name || "AN").slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#2A2345] truncate">{pendingAction.booking.student_name}</p>
                  <p className="text-[11px] text-[#78718E] truncate">{pendingAction.booking.student_id ? `ID: ${pendingAction.booking.student_id}` : ""}</p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#ECE7F6] pt-3 text-[11px]">
                <div><dt className="text-[#78718E]">Terapis</dt><dd className="font-semibold text-[#2A2345] truncate">{pendingAction.booking.therapist}</dd></div>
                <div><dt className="text-[#78718E]">Layanan</dt><dd className="font-semibold text-[#2A2345] truncate">{pendingAction.booking.service || "Terapi Wicara"}</dd></div>
                <div><dt className="text-[#78718E]">Tanggal</dt><dd className="font-semibold text-[#2A2345] truncate">{pendingAction.booking.day}, {pendingAction.booking.short_label || `${pendingAction.booking.date} ${pendingAction.booking.month_label || ""}`}</dd></div>
                <div><dt className="text-[#78718E]">Waktu</dt><dd className="font-semibold text-[#2A2345] truncate">{pendingAction.booking.time}</dd></div>
                <div className="col-span-2"><dt className="text-[#78718E]">Ruang</dt><dd className="font-semibold text-[#2A2345] whitespace-normal break-words">{pendingAction.booking.room || "Ruang Terapi"}</dd></div>
              </dl>
            </div>

            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
              <Button type="button" variant="outline" onClick={cancelPendingAction} className="rounded-full text-xs font-bold">
                Batal
              </Button>
              <Button
                type="button"
                onClick={executePendingAction}
                className={`rounded-full text-xs font-bold shadow-sm gap-1.5 ${pendingAction.type === 'cancel'
                  ? 'bg-[#D93838] hover:bg-[#B32828] text-white'
                  : 'bg-[#22B559] hover:bg-[#1C9E4C] text-white'}`}
              >
                {pendingAction.type === 'cancel' ? (
                  <>
                    <XCircle size={14} />
                    <span>Ya, Batalkan</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>Ya, Selesai</span>
                  </>
                )}
              </Button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
