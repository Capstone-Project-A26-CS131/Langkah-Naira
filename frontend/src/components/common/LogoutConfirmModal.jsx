import React, { useEffect } from "react";
import { LogOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";

function getInitials(name = "Akun Saya") {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return String(name).trim().slice(0, 2).toUpperCase() || "LN";
}

export default function LogoutConfirmModal({
  open,
  onClose,
  onConfirm,
  userName = "Pengguna",
  userEmail = "",
  roleLabel = "Orang Tua / Wali",
  title = "Keluar dari Akun?",
  description = "Pastikan seluruh perubahan data sudah tersimpan sebelum mengakhiri sesi Anda.",
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-confirm-title"
        className="w-full max-w-sm rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup konfirmasi keluar"
          className="absolute top-1 right-2 w-6 h-6 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3 rounded-xl bg-[#FAF8FE] border border-[#ECE7F6] p-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#524480] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
            {getInitials(userName)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-[#2A2345] truncate">
                {userName}
              </p>
              <span className="rounded-full bg-[#FFF6D6] border border-[#FBEEC2] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#7A610A] shrink-0">
                {roleLabel}
              </span>
            </div>
            {userEmail && (
              <p className="text-[11px] text-[#78718E] truncate mt-0.5">
                {userEmail}
              </p>
            )}
          </div>
        </div>

        <h2
          id="logout-confirm-title"
          className="font-display text-lg font-bold text-[#2D2258]"
        >
          {title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#6E6888]">
          {description}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-full text-xs font-bold"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold shadow-sm gap-1.5"
          >
            <LogOut size={14} />
            <span>Keluar Akun</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
