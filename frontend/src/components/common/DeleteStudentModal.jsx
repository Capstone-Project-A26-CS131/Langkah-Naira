import React, { useEffect } from "react";
import { AlertCircle, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DeleteStudentModal({
  student,
  deleting = false,
  error = "",
  onClose,
  onConfirm,
  description = "Data formulir pendaftaran anak yang dihapus tidak akan tampil lagi di daftar.",
}) {
  useEffect(() => {
    if (!student) return undefined;
    const handleEsc = (e) => {
      if (e.key === "Escape" && !deleting) onClose();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [student, deleting, onClose]);

  if (!student) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
      role="presentation"
      onClick={() => {
        if (!deleting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-student-title"
        className="w-full max-w-sm rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            if (!deleting) onClose();
          }}
          disabled={deleting}
          aria-label="Tutup konfirmasi hapus"
          className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors disabled:opacity-40"
        >
          <X size={16} />
        </button>

        <div className="w-11 h-11 rounded-full bg-[#FDF2F2] text-[#DC2626] flex items-center justify-center mb-4">
          <Trash2 size={20} />
        </div>

        <h2
          id="delete-student-title"
          className="font-display text-lg font-bold text-[#2D2258]"
        >
          Hapus Data Siswa?
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#6E6888]">
          Anda akan menghapus pengajuan{" "}
          <strong className="text-[#2D2258]">{student.full_name}</strong> ({student.id}).{" "}
          {description}
        </p>

        {error && (
          <div
            className="mt-3 flex items-start gap-2 rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B33939]"
            role="alert"
          >
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={deleting}
            onClick={onClose}
            className="rounded-full text-xs font-bold"
          >
            Batal
          </Button>
          <Button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold shadow-sm gap-1.5"
          >
            <Trash2 size={14} />
            <span>{deleting ? "Menghapus..." : "Ya, Hapus"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
