import React from "react";
import { Bell, CalendarDays, Menu, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminTopbar({
  adminName = "Admin Naira",
  sidebarOpen,
  onToggleMobileSidebar,
  query = "",
  onSearchChange,
  onSearchSubmit,
  onQuickRegister,
  onQuickSchedule,
  unreadPendingStudentsCount = 0,
  onOpenPendingStudents,
}) {
  return (
    <header className="min-h-16 bg-white/95 backdrop-blur-md border-b border-[#EBEDF5] px-3 sm:px-7 py-2 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleMobileSidebar}
          className="lg:hidden text-[#2D2258] hover:bg-[#F4F5FA] h-9 w-9 rounded-lg shrink-0"
          aria-label={sidebarOpen ? "Tutup menu" : "Buka menu"}
          aria-expanded={sidebarOpen}
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </Button>
        <span className="hidden sm:inline text-xs sm:text-sm font-semibold text-[#5E587A] truncate">
          Selamat Datang, <strong className="text-[#2D2258] font-bold">{adminName}</strong>
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit?.();
        }}
        role="search"
        className="flex min-w-0 flex-1 items-center gap-1 w-full max-w-sm bg-[#F4F5FA] rounded-full p-1 pl-3 sm:pl-4 border border-[#EBEDF5] focus-within:border-[#5B4B9A]/40 focus-within:bg-white transition-colors"
      >
        <input
          type="text"
          placeholder="Cari nama anak, tanggal (YYYY-MM-DD), atau diagnosis (Autism, ADHD, CP, Speech Delay)..."
          value={query}
          onChange={(e) => onSearchChange?.(e.target.value)}
          aria-label="Cari nama anak, tanggal pendaftaran, atau diagnosis"
          className="w-full bg-transparent text-xs text-[#2D2258] placeholder-[#948FB0] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => onSearchChange?.("")}
            aria-label="Hapus pencarian"
            title="Hapus pencarian"
            className="w-6 h-6 rounded-full text-[#7B7696] hover:text-[#2D2258] hover:bg-[#EAE8F5] flex items-center justify-center shrink-0 transition-colors"
          >
            <X size={13} />
          </button>
        )}
        <button
          type="submit"
          aria-label="Cari"
          className="w-8 h-8 rounded-full bg-[#5B4B9A] hover:bg-[#493B80] text-white flex items-center justify-center shrink-0 transition-colors"
        >
          <Search size={14} />
        </button>
      </form>

      <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
        <Button
          type="button"
          onClick={onQuickRegister}
          title="Daftar Siswa"
          aria-label="Daftar Siswa"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#22B559] hover:bg-[#1C9E4C] text-white px-2.5 sm:px-3.5 py-1.5 h-8 text-[11px] font-bold shadow-sm"
        >
          <Plus size={13} />
          <span className="hidden sm:inline">Daftar Siswa</span>
        </Button>

        <button
          type="button"
          onClick={onQuickSchedule}
          aria-label="Jadwal Terapi"
          title="Jadwal Terapi"
          className="relative w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#ECEEF7] text-[#5E587A] flex items-center justify-center transition-colors"
        >
          <CalendarDays size={16} />
        </button>

        <button
          type="button"
          onClick={onOpenPendingStudents}
          aria-label={`Pendaftaran belum dibaca: ${unreadPendingStudentsCount}`}
          title="Pendaftaran baru belum dibaca"
          className="relative w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#ECEEF7] text-[#5E587A] flex items-center justify-center transition-colors"
        >
          <Bell size={16} />
          {unreadPendingStudentsCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-4 h-4 rounded-full bg-[#EE726F] px-1 text-[9px] leading-4 text-white font-bold">
              {unreadPendingStudentsCount > 99
                ? "99+"
                : unreadPendingStudentsCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
