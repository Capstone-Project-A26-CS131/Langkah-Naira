import React from "react";
import { CalendarDays, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import BookingHistoryList from "../../booking/components/BookingHistoryList";
import { getEffectiveBookingStatus, useBookings } from "../../booking/lib/bookingStorage";

export default function EmployeePortalPage({ user }) {
  const {
    bookings,
    loading,
    refreshing,
    completeBooking,
    error,
    refreshBookings,
  } = useBookings();

  const activeCount = bookings.filter(
    (booking) => getEffectiveBookingStatus(booking) === "booked",
  ).length;

  return (
    <main className="subpage min-h-screen py-6 px-4 sm:px-6 relative">
      <div
        className="background-image-hero fixed inset-0 pointer-events-none z-0"
        aria-hidden="true"
      />
      <div className="relative z-10 mx-auto w-[min(1120px,100%)] space-y-6">
        <section className="rounded-3xl border border-[#ECE7F6] bg-white/95 p-5 sm:p-7 shadow-sm">
          <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
            Portal Karyawan
          </span>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2A2345]">
                Halo, {user?.name || "Karyawan"}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#665D82]">
                Lihat jadwal terapi yang ditugaskan kepada Anda dan perbarui status sesi.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start rounded-xl border border-[#DCE8F5] bg-[#F5FAFF] px-3.5 py-2.5 text-xs font-bold text-[#524480]">
              <CalendarDays size={15} />
              {activeCount} Jadwal Aktif
            </div>
          </div>
        </section>

        <BookingHistoryList
          bookings={bookings}
          loading={loading}
          refreshing={refreshing}
          title="Jadwal Terapi Saya"
          subtitle="Daftar booking hanya menampilkan jadwal yang ditugaskan kepada akun Anda."
          emptyText="Belum ada jadwal terapi yang ditugaskan kepada Anda."
          showStatusFilter
          onCompleteBooking={completeBooking}
          actionSlot={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || refreshing}
              onClick={() => refreshBookings({ force: true })}
              className="h-7 rounded-full border-[#DDD3F0] px-3 text-[11px] font-bold text-[#524480] hover:bg-[#F3EEFA]"
            >
              <RefreshCw
                size={12}
                className={`mr-1.5 ${loading || refreshing ? "animate-spin" : ""}`}
              />
              <span>{refreshing ? "Menyegarkan..." : "Muat ulang"}</span>
            </Button>
          }
        />
        {error && (
          <p className="text-xs font-semibold text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
