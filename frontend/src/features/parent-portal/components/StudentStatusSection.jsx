import React, { useMemo } from "react";
import { CheckCircle2, ClipboardList, Plus, RefreshCw, ShieldCheck, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ChildStatusCard from "./ChildStatusCard";
import { getEffectiveBookingStatus, useBookings } from "../../booking/lib/bookingStorage";

export default function StudentStatusSection({
  mode = "students",
  students,
  loading,
  fetchError,
  actionNotice = "",
  onDismissNotice,
  editingLoadingId = null,
  apiUrl,
  onRefresh,
  onRegisterNew,
  onGoToStatus,
  onViewDetail,
  onEditChild,
  onDeleteChild,
  onSelectSchedule,
}) {
  const { bookings } = useBookings({ autoFetch: false });
  const myBookingsByStudent = useMemo(() => {
    const map = new Map();
    const studentIds = new Set(students.map((s) => s.id));
    for (const b of bookings) {
      if (!studentIds.has(b.student_id)) continue;
      if (getEffectiveBookingStatus(b) !== "booked") continue;
      const list = map.get(b.student_id) || [];
      list.push(b);
      map.set(b.student_id, list);
    }
    return map;
  }, [bookings, students]);
  const registeredStudents = useMemo(
    () =>
      students.filter((s) => s.status === "approved" || s.status === "active"),
    [students],
  );
  const pendingSubmissions = useMemo(
    () =>
      students.filter((s) => s.status !== "approved" && s.status !== "active"),
    [students],
  );

  const isStatusTab = mode === "status";
  const activeList = isStatusTab ? pendingSubmissions : registeredStudents;

  return (
    <section className="rounded-3xl border border-[#ECE7F6] bg-white/95 p-5 sm:p-7 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F2EEF9]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {isStatusTab ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EEFA] border border-[#DDD3F0] px-2.5 py-0.5 text-[10px] font-bold text-[#524480]">
                <ClipboardList size={12} />
                {pendingSubmissions.length} Pengajuan
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F9EF] border border-[#BCEAD0] px-2.5 py-0.5 text-[10px] font-bold text-[#1E974B]">
                <ShieldCheck size={12} />
                {registeredStudents.length} Siswa Terdaftar
              </span>
            )}
            <h2 className="font-display text-lg font-bold text-[#2A2345]">
              {isStatusTab ? "Status Pengajuan Pendaftaran" : "Data Siswa Terdaftar"}
            </h2>
          </div>
          <p className="text-xs text-[#78718E] mt-1">
            {isStatusTab
              ? "Pantau antrean verifikasi admin atau perbaiki formulir jika ada catatan perbaikan."
              : "Profil siswa yang sudah disetujui admin. Gunakan langsung untuk booking jadwal terapi berikutnya tanpa mengisi formulir ulang."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
          className="h-8 rounded-full border-[#DDD3F0] px-3.5 text-xs font-bold text-[#524480] hover:bg-[#F3EEFA] gap-1.5"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          <span>Muat Ulang</span>
        </Button>
      </div>

      {actionNotice && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#BCEAD0] bg-[#E9F9EF] px-4 py-2.5 text-xs font-semibold text-[#1E974B]">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={15} className="shrink-0" />
            <span>{actionNotice}</span>
          </span>
          {onDismissNotice && (
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Tutup pesan"
              className="text-[#1E974B]/70 hover:text-[#1E974B]"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div
          className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4"
          aria-label={
            isStatusTab
              ? "Memuat status pengajuan pendaftaran"
              : "Memuat data siswa terdaftar"
          }
        >
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[#ECE7F6] bg-white p-4 shadow-sm"
            >
              <div className="flex items-start gap-3.5">
                <Skeleton className="h-16 w-12 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-48" />
                  <Skeleton className="h-3 w-36" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#F4F1FA] pt-3">
                <Skeleton className="h-8 w-20 rounded-full" />
                <Skeleton className="h-8 w-28 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : fetchError ? (
        <div className="mt-5 rounded-2xl border border-[#FAD7D7] bg-[#FDF2F2] p-5 text-center space-y-3">
          <p className="text-xs font-semibold text-[#B33939]">{fetchError}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              className="rounded-full text-xs font-bold"
            >
              Coba Lagi
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onRegisterNew}
              className="rounded-full bg-[#524480] hover:bg-[#3E3263] text-white text-xs font-bold"
            >
              Isi Formulir Siswa Baru
            </Button>
          </div>
        </div>
      ) : students.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-[#DDD3F0] bg-[#FAF8FE] p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAE2F7] text-[#524480]">
            <UserRound size={22} />
          </div>
          <h3 className="font-display text-base font-bold text-[#2A2345]">
            {isStatusTab ? "Belum ada pengajuan pendaftaran" : "Belum ada data anak terdaftar"}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#78718E]">
            Silakan lengkapi formulir pendaftaran anak terlebih dahulu untuk memulai proses verifikasi dan pemilihan jadwal terapi.
          </p>
          <Button
            type="button"
            onClick={onRegisterNew}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#524480] hover:bg-[#3E3263] px-5 py-2.5 h-auto text-xs font-bold text-white"
          >
            <Plus size={15} />
            <span>Daftarkan Anak Sekarang</span>
          </Button>
        </div>
      ) : activeList.length === 0 ? (
        isStatusTab ? (
          <div className="mt-5 rounded-2xl border border-dashed border-[#BCEAD0] bg-[#F6FEF9] p-6 text-center text-xs font-medium text-[#1E974B]">
            Seluruh pengajuan pendaftaran anak Anda sudah selesai diverifikasi. Silakan buka tab Data Siswa untuk booking jadwal terapi.
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-[#DCE8F5] bg-[#F8FAFC] p-6 text-center space-y-3">
            <p className="text-xs font-semibold text-[#5E587A]">
              Belum ada siswa berstatus Disetujui.
            </p>
            <p className="text-[11px] text-[#78718E]">
              Begitu pengajuan pendaftaran disetujui admin, profil anak otomatis muncul di sini dan siap dipakai untuk booking jadwal terapi.
            </p>
            {pendingSubmissions.length > 0 && onGoToStatus && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onGoToStatus}
                className="rounded-full border-[#DDD3F0] text-xs font-bold text-[#524480] hover:bg-[#F3EEFA]"
              >
                Lihat Status Pendaftaran ({pendingSubmissions.length})
              </Button>
            )}
          </div>
        )
      ) : (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeList.map((child) => (
            <ChildStatusCard
              key={child.id}
              child={child}
              apiUrl={apiUrl}
              editingLoading={editingLoadingId === child.id}
              bookedSchedules={
                isStatusTab ? [] : myBookingsByStudent.get(child.id) || []
              }
              onViewDetail={onViewDetail}
              onEdit={onEditChild}
              onDelete={onDeleteChild}
              onSelectSchedule={onSelectSchedule}
            />
          ))}
        </div>
      )}
    </section>
  );
}
