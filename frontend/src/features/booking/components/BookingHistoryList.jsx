import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Building2,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit,
  Loader2,
  RefreshCw,
  UserRound,
  UserX,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getEffectiveBookingStatus } from "../lib/bookingStorage";

const DEFAULT_PAGE_SIZE = 12;

export default function BookingHistoryList({
  bookings = [],
  loading = false,
  refreshing = false,
  onRefresh,
  pageSize = DEFAULT_PAGE_SIZE,
  title = "Riwayat Jadwal Terbooking",
  subtitle = "Daftar jadwal sesi terapi yang tersimpan di server.",
  emptyText = "Belum ada jadwal terapi yang dibooking.",
  showStatusFilter = false,
  hideTherapist = false,
  onCancelBooking,
  onCompleteBooking,
  onUpdateBookingDetail,
  teachingEmployees = [],
  actionSlot = null,
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [actionError, setActionError] = useState("");
  const [pendingAction, setPendingAction] = useState(null); // { type: 'cancel'|'complete', booking, bookingId }
  const [submittingAction, setSubmittingAction] = useState(false);
  const [editBooking, setEditBooking] = useState(null);
  const [editForm, setEditForm] = useState({ therapistId: '', serviceType: '' });
  const [editLoading, setEditLoading] = useState(false);

  const activeCount = useMemo(
    () =>
      bookings.filter((b) => getEffectiveBookingStatus(b) === "booked").length,
    [bookings],
  );

  const visibleBookings = useMemo(() => {
    if (!showStatusFilter || statusFilter === "all") return bookings;
    return bookings.filter((b) => {
      const effective = getEffectiveBookingStatus(b);
      if (statusFilter === "active") return effective === "booked";
      if (statusFilter === "completed") return effective === "completed";
      if (statusFilter === "cancelled") return effective === "cancelled";
      return true;
    });
  }, [bookings, showStatusFilter, statusFilter]);

  const effectivePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(
    1,
    Math.ceil(visibleBookings.length / effectivePageSize),
  );
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedBookings = useMemo(() => {
    const start = (safePage - 1) * effectivePageSize;
    return visibleBookings.slice(start, start + effectivePageSize);
  }, [visibleBookings, safePage, effectivePageSize]);

  const rangeStart =
    visibleBookings.length === 0 ? 0 : (safePage - 1) * effectivePageSize + 1;
  const rangeEnd = Math.min(
    safePage * effectivePageSize,
    visibleBookings.length,
  );

  const handleAction = (type, booking, bookingId) => {
    setActionError("");
    setPendingAction({ type, booking, bookingId });
  };

  const executePendingAction = async () => {
    if (!pendingAction || submittingAction) return;
    const { type, bookingId } = pendingAction;
    setSubmittingAction(true);
    try {
      if (type === "cancel" && onCancelBooking) {
        await onCancelBooking(bookingId);
      } else if (type === "complete" && onCompleteBooking) {
        await onCompleteBooking(bookingId);
      }
      setPendingAction(null);
    } catch (error) {
      setActionError(
        error?.message || "Aksi pada jadwal tidak dapat diproses.",
      );
      setPendingAction(null);
    } finally {
      setSubmittingAction(false);
    }
  };

  const cancelPendingAction = () => {
    if (submittingAction) return;
    setPendingAction(null);
    setActionError("");
  };

  const handleEditBooking = (booking) => {
    setEditBooking(booking);
    setEditForm({
      therapistId: booking.therapist_id || '',
      serviceType: booking.service || ''
    });
  };

  const handleEditChange = (field, value) => {
    setEditForm(prev => ({ ...prev, [field]: value }));
  };

const handleEditSubmit = async () => {
    if (!editBooking || !onUpdateBookingDetail) return;
    setActionError("");

    const payload = {};
    if (editForm.therapistId) payload.therapist_id = editForm.therapistId;
    if (editForm.serviceType) payload.service_type = editForm.serviceType;

    if (Object.keys(payload).length === 0) {
      setActionError("Pilih terapis atau layanan terlebih dahulu.");
      return;
    }

    setEditLoading(true);
    try {
      await onUpdateBookingDetail(editBooking.id, payload);
      setEditBooking(null);
    } catch (error) {
      setActionError(error?.message || "Gagal mengubah detail booking.");
    } finally {
      setEditLoading(false);
    }
  };

  const cancelEditBooking = () => {
    setEditBooking(null);
    setEditForm({ therapistId: '', serviceType: '' });
  };

  const showSkeleton = loading && bookings.length === 0;

  return (
    <section className="rounded-3xl border border-[#DCE8F5] bg-white/95 p-5 sm:p-6 shadow-[0_12px_32px_rgba(45,34,88,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F2EEF9]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EEFA] border border-[#DDD3F0] px-2.5 py-0.5 text-[10px] font-bold text-[#524480]">
              <CalendarDays size={12} />
              {showSkeleton ? "Memuat..." : `${activeCount} Jadwal Aktif`}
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
          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={loading || refreshing}
              className="h-7 rounded-full border-[#DDD3F0] px-3 text-[11px] font-bold text-[#524480] hover:bg-[#F3EEFA]"
              aria-label="Muat ulang riwayat booking"
            >
              <RefreshCw
                size={12}
                className={`mr-1.5 ${loading || refreshing ? "animate-spin" : ""}`}
              />
              <span>{refreshing ? "Menyegarkan..." : "Muat ulang"}</span>
            </Button>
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

      {showSkeleton ? (
        <div
          className="mt-4 grid gap-3 md:grid-cols-2"
          aria-busy="true"
          aria-label="Memuat riwayat booking"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={`booking-skeleton-${index}`}
              className="rounded-2xl border border-[#ECE7F6] bg-white p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-4 w-48" />
              <div className="space-y-2 pt-1">
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-3 w-28" />
                {!hideTherapist && <Skeleton className="h-3 w-44" />}
                <Skeleton className="h-3 w-52" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleBookings.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-[#DCE8F5] bg-[#FAF8FE] px-4 py-6 text-center text-xs text-[#78718E]">
          {bookings.length > 0 && showStatusFilter
            ? "Tidak ada jadwal dengan filter status tersebut."
            : emptyText}
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {paginatedBookings.map((booking) => {
              const effectiveStatus = getEffectiveBookingStatus(booking);
              const isCancelled = effectiveStatus === "cancelled";
              const isCompleted = effectiveStatus === "completed";
              const isNoShow = effectiveStatus === "no_show";
              const isSwitched = effectiveStatus === "switched";
              const isBooked = effectiveStatus === "booked";

              return (
                <article
                  key={booking.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    isCancelled || isNoShow || isSwitched
                      ? "border-slate-200 bg-slate-50/80 opacity-85"
                      : isCompleted
                        ? "border-[#DCE8F5] bg-[#F8FBFF]"
                        : "border-[#ECE7F6] bg-white shadow-xs"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[#524480]">
                        {booking.booking_code || booking.id}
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
                    ) : isNoShow ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                        <UserX size={11} /> Tidak Hadir
                      </span>
                    ) : isSwitched ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                        <ArrowLeftRight size={11} /> Dialihkan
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
                    {!hideTherapist && (
                      <p className="flex items-center gap-1.5">
                        <UserRound size={13} className="text-[#524480] shrink-0" />
                        <span className="truncate">{booking.therapist}</span>
                      </p>
                    )}
                    <p className="flex items-center gap-1.5">
                      <Building2 size={13} className="text-[#524480] shrink-0" />
                      <span>
                        {booking.room || "Ruang Terapi 01"} · {booking.service || "Terapi Wicara"}
                      </span>
                    </p>
                  </div>

                  {isBooked && (onCancelBooking || onCompleteBooking || onUpdateBookingDetail) && (
                    <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-[#F4F1FA] pt-2.5">
                      {onCompleteBooking && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleAction("complete", booking, booking.id)}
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
                          onClick={() => handleAction("cancel", booking, booking.id)}
                          className="h-7 rounded-full border-[#FAD7D7] px-3 text-[11px] font-bold text-[#B33939] hover:bg-[#FDF2F2]"
                        >
                          Batalkan Jadwal
                        </Button>
                      )}
                      {onUpdateBookingDetail && !hideTherapist && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditBooking(booking)}
                          className="h-7 rounded-full border-[#DDD3F0] px-3 text-[11px] font-bold text-[#524480] hover:bg-[#F3EEFA]"
                        >
                          <Edit size={12} className="mr-1" />
                          <span>Edit Terapis</span>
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

          {totalPages > 1 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2EEF9] pt-4 text-xs text-[#78718E]">
              <span>
                Menampilkan <strong className="text-[#2A2345]">{rangeStart}–{rangeEnd}</strong> dari{" "}
                <strong className="text-[#2A2345]">{visibleBookings.length}</strong> jadwal
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="h-7 rounded-full border-[#DDD3F0] px-2.5 text-[11px] font-bold text-[#524480] disabled:opacity-40"
                >
                  <ChevronLeft size={13} className="mr-0.5" />
                  Sebelumnya
                </Button>
                <span className="px-2 text-[11px] font-semibold text-[#524480]">
                  Hal. {safePage} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 rounded-full border-[#DDD3F0] px-2.5 text-[11px] font-bold text-[#524480] disabled:opacity-40"
                >
                  Berikutnya
                  <ChevronRight size={13} className="ml-0.5" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Confirmation Modal */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
          role="presentation"
          onClick={cancelPendingAction}
        >
          <section
            className="w-full max-w-md rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-action-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={submittingAction}
              onClick={cancelPendingAction}
              className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center disabled:opacity-40"
              aria-label="Tutup"
            >
              <XCircle size={16} />
            </button>

            <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              {pendingAction.type === "cancel" ? "Batalkan Jadwal" : "Tandai Selesai"}
            </span>
            <h2 id="confirm-action-title" className="mt-2 font-display text-lg font-bold text-[#2D2258]">
              {pendingAction.type === "cancel" ? "Batalkan jadwal ini?" : "Tandai sesi sebagai selesai?"}
            </h2>
            <p className="mt-1 text-xs text-[#6E6888]">
              {pendingAction.type === "cancel"
                ? "Jadwal akan dibatalkan dan slot akan tersedia kembali untuk siswa lain."
                : "Sesi akan ditandai selesai. Tindakan ini tidak dapat dibatalkan."}
            </p>

            <div className="mt-4 rounded-xl bg-[#FAF8FE] border border-[#ECE7F6] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-12 rounded-lg bg-[#524480] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {(pendingAction.booking.student_name || "AN").slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#2A2345] truncate">{pendingAction.booking.student_name}</p>
                  <p className="text-[11px] text-[#78718E] truncate">
                    {pendingAction.booking.student_id ? `ID: ${pendingAction.booking.student_id}` : ""}
                  </p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#ECE7F6] pt-3 text-[11px]">
                {!hideTherapist && (
                  <div>
                    <dt className="text-[#78718E]">Terapis</dt>
                    <dd className="font-semibold text-[#2A2345] truncate">
                      {pendingAction.booking.therapist}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-[#78718E]">Layanan</dt>
                  <dd className="font-semibold text-[#2A2345] truncate">
                    {pendingAction.booking.service || "Terapi Wicara"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#78718E]">Tanggal</dt>
                  <dd className="font-semibold text-[#2A2345] truncate">
                    {pendingAction.booking.day}, {pendingAction.booking.short_label || `${pendingAction.booking.date} ${pendingAction.booking.month_label || ""}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#78718E]">Waktu</dt>
                  <dd className="font-semibold text-[#2A2345] truncate">
                    {pendingAction.booking.time}
                  </dd>
                </div>
                <div className={hideTherapist ? "" : "col-span-2"}>
                  <dt className="text-[#78718E]">Ruang</dt>
                  <dd className="font-semibold text-[#2A2345] whitespace-normal break-words">
                    {pendingAction.booking.room || "Ruang Terapi"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={submittingAction}
                onClick={cancelPendingAction}
                className="rounded-full text-xs font-bold"
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={submittingAction}
                onClick={executePendingAction}
                className={`rounded-full text-xs font-bold shadow-sm gap-1.5 ${pendingAction.type === "cancel"
                  ? "bg-[#D93838] hover:bg-[#B32828] text-white"
                  : "bg-[#22B559] hover:bg-[#1C9E4C] text-white"}`}
              >
                {submittingAction ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : pendingAction.type === "cancel" ? (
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

      {/* Edit Booking Detail Modal */}
      {editBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
          role="presentation"
          onClick={cancelEditBooking}
        >
          <section
            className="w-full max-w-md rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-booking-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={editLoading}
              onClick={cancelEditBooking}
              className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center disabled:opacity-40"
              aria-label="Tutup"
            >
              <X size={16} />
            </button>

            <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              Edit Detail Booking
            </span>
            <h2 id="edit-booking-title" className="mt-2 font-display text-lg font-bold text-[#2D2258]">
              Ubah Terapis & Layanan
            </h2>
            <p className="mt-1 text-xs text-[#6E6888]">
              Hanya admin yang dapat mengubah terapis pada booking yang sudah terjadwal.
            </p>

            <form onSubmit={(e) => { e.preventDefault(); handleEditSubmit(); }} className="mt-4 space-y-3">
              <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                <span>Terapis</span>
                <select
                  value={editForm.therapistId}
                  onChange={(e) => handleEditChange('therapistId', e.target.value)}
                  className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]">
                  <option value="">Pilih terapis (kosongkan untuk hapus)</option>
                  {teachingEmployees
                    .filter(t => t.canTeach !== false)
                    .map(therapist => (
                      <option key={therapist.id} value={therapist.id}>
                        {therapist.name} {therapist.specialty ? `· ${therapist.specialty}` : ''}
                      </option>
                    ))}
                </select>
              </label>

              <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                <span>Jenis Layanan</span>
                <select
                  value={editForm.serviceType}
                  onChange={(e) => handleEditChange('serviceType', e.target.value)}
                  className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]">
                  <option value="">Pilih layanan</option>
                  <option value="Terapi ABA">Terapi ABA</option>
                  <option value="Terapi Wicara">Terapi Wicara</option>
                  <option value="Sensory Integration (SI)">Sensory Integration (SI)</option>
                </select>
              </label>

              {actionError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600" role="alert">
                  {actionError}
                </p>
              )}

              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={editLoading}
                  onClick={cancelEditBooking}
                  className="rounded-full text-xs font-bold">
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={editLoading}
                  className="rounded-full bg-[#524480] hover:bg-[#3E3263] text-white text-xs font-bold shadow-sm">
                  {editLoading ? (
                    <>
                      <Loader2 size={14} className="animate-spin mr-1.5" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    'Simpan Perubahan'
                  )}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}