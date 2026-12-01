import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  MapPin,
  UserPlus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFriendlyApiError } from "../../../lib/apiError";

const INITIAL_STAFF_FORM = {
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "therapist",
};

export default function TherapistsQuotaSection({
  therapists,
  query = "",
  onOpenSchedule,
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [staffForm, setStaffForm] = useState(INITIAL_STAFF_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createNotice, setCreateNotice] = useState("");

  useEffect(() => {
    if (!createOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === "Escape" && !creating) setCreateOpen(false);
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [createOpen, creating]);

  const handleCreateStaff = async (event) => {
    event.preventDefault();
    setCreateError("");

    const trimmedName = staffForm.name.trim();
    if (trimmedName.length < 3 || trimmedName.length > 150) {
      setCreateError("Nama minimal 3 karakter (maksimal 150 karakter).");
      return;
    }
    if (
      staffForm.phone.trim() &&
      !/^[0-9+() -]{9,20}$/.test(staffForm.phone.trim())
    ) {
      setCreateError("Format nomor telepon tidak valid.");
      return;
    }
    if (
      staffForm.password.length < 6 ||
      staffForm.password.length > 50 ||
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/.test(staffForm.password)
    ) {
      setCreateError(
        "Password wajib 6–50 karakter serta mengandung huruf besar, huruf kecil, dan angka.",
      );
      return;
    }

    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");
    if (!token) {
      setCreateError("Sesi admin tidak ditemukan. Silakan login kembali.");
      return;
    }

    setCreating(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";
      const response = await axios.post(
        `${apiUrl}/api/auth/users`,
        {
          name: trimmedName,
          email: staffForm.email.trim(),
          password: staffForm.password,
          phone: staffForm.phone.trim() || null,
          role: staffForm.role,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const created = response.data?.data?.user;
      setCreateOpen(false);
      setStaffForm(INITIAL_STAFF_FORM);
      setCreateNotice(
        `Akun ${created?.role === "admin" ? "Admin" : "Terapis"} (${created?.name || trimmedName}) berhasil dibuat.`,
      );
    } catch (error) {
      setCreateError(getFriendlyApiError(error, "Gagal membuat akun staf."));
    } finally {
      setCreating(false);
    }
  };

  const filteredTherapists = therapists.filter((t) =>
    `${t.name} ${t.specialty} ${t.room}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  const totalUsed = therapists.reduce((sum, t) => sum + t.usedSlots, 0);
  const totalMax = therapists.reduce((sum, t) => sum + t.maxSlots, 0);
  const totalRemaining = Math.max(0, totalMax - totalUsed);

  return (
    <section className="space-y-5">
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#2D2258]">
              Terapis &amp; Kuota Layanan
            </h1>
            <p className="text-xs sm:text-sm text-[#7B7696] mt-1">
              Pantau kapasitas slot mingguan per terapis dan ruangan untuk mencegah bentrok jadwal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-[#EEF0F7] bg-[#F8F9FD] px-4 py-2 text-center">
              <span className="block text-[10px] font-semibold text-[#7B7696]">
                Slot Terisi
              </span>
              <strong className="font-display text-base font-bold text-[#2D2258]">
                {totalUsed} / {totalMax}
              </strong>
            </div>
            <div className="rounded-xl border border-[#BCEAD0] bg-[#E9F9EF] px-4 py-2 text-center">
              <span className="block text-[10px] font-semibold text-[#1E974B]">
                Kuota Tersedia
              </span>
              <strong className="font-display text-base font-bold text-[#1E974B]">
                {totalRemaining} Slot
              </strong>
            </div>
            <Button
              type="button"
              onClick={() => {
                setCreateError("");
                setCreateOpen(true);
              }}
              className="rounded-full bg-[#22B559] hover:bg-[#1C9E4C] text-white text-xs font-bold shadow-sm gap-1.5 h-10 px-4"
            >
              <UserPlus size={14} />
              <span>Tambah Akun Staf</span>
            </Button>
          </div>
        </div>

        {createNotice && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#BCEAD0] bg-[#E9F9EF] px-4 py-2.5 text-xs font-semibold text-[#1E974B]">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>{createNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setCreateNotice("")}
              aria-label="Tutup pemberitahuan"
              className="text-[#1E974B]/70 hover:text-[#1E974B]"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTherapists.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl p-8 text-center text-xs text-slate-400 border border-[#EEF0F7]">
            Tidak ada terapis yang cocok dengan pencarian &ldquo;{query}&rdquo;.
          </div>
        ) : (
          filteredTherapists.map((therapist) => {
            const pct = Math.min(
              100,
              Math.round((therapist.usedSlots / therapist.maxSlots) * 100),
            );
            const remaining = Math.max(0, therapist.maxSlots - therapist.usedSlots);
            const isFull = remaining === 0;

            return (
              <article
                key={therapist.id}
                className="bg-white rounded-2xl p-5 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)] flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl font-bold text-xs flex items-center justify-center shrink-0 ${therapist.accentCls}`}
                    >
                      {therapist.initials}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-sm font-bold text-[#2D2258] truncate">
                        {therapist.name}
                      </h2>
                      <span className="text-xs font-semibold text-[#5B4B9A]">
                        {therapist.specialty}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      isFull
                        ? "bg-[#FDF2F2] text-[#B33939]"
                        : "bg-[#E9F9EF] text-[#1E974B]"
                    }`}
                  >
                    {isFull ? "Kuota Penuh" : `Sisa ${remaining} Slot`}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-[#6E698A]">
                  <p className="flex items-center gap-2">
                    <MapPin size={13} className="text-[#0077B6] shrink-0" />
                    <span>{therapist.room}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock size={13} className="text-[#5B4B9A] shrink-0" />
                    <span>{therapist.scheduleDays}</span>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-[#7B7696]">Okupansi Mingguan</span>
                    <span className="text-[#2D2258]">
                      {therapist.usedSlots}/{therapist.maxSlots} slot ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F1F2F8] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${therapist.barCls}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end border-t border-[#F4F5FA] pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onOpenSchedule}
                    className="h-8 rounded-full border-[#E5E7F1] px-4 text-xs font-bold text-[#0077B6] hover:bg-[#F0F7FF] gap-1.5"
                  >
                    <CalendarDays size={13} />
                    <span>Kelola Slot Jadwal</span>
                  </Button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
          role="presentation"
          onClick={() => {
            if (!creating) setCreateOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-staff-title"
            className="w-full max-w-md rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                if (!creating) setCreateOpen(false);
              }}
              disabled={creating}
              aria-label="Tutup modal tambah akun"
              className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors disabled:opacity-40"
            >
              <X size={16} />
            </button>

            <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              Manajemen Akun Staf
            </span>
            <h2
              id="create-staff-title"
              className="mt-2 font-display text-lg font-bold text-[#2D2258]"
            >
              Buat Akun Terapis atau Admin
            </h2>
            <p className="mt-1 text-xs text-[#6E6888]">
              Akun terapis dan admin hanya dapat didaftarkan oleh administrator melalui formulir ini.
            </p>

            <form onSubmit={handleCreateStaff} className="mt-4 space-y-3.5">
              <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                <span>Role Akun *</span>
                <select
                  value={staffForm.role}
                  onChange={(e) =>
                    setStaffForm((prev) => ({ ...prev, role: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2.5 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                >
                  <option value="therapist">Terapis (Therapist)</option>
                  <option value="admin">Administrator (Admin)</option>
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                <span>Nama Lengkap *</span>
                <input
                  required
                  value={staffForm.name}
                  onChange={(e) =>
                    setStaffForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Contoh: Siti Rahma, S.Tr.Ter"
                  className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2.5 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                <span>Email *</span>
                <input
                  required
                  type="email"
                  value={staffForm.email}
                  onChange={(e) =>
                    setStaffForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="terapis@lknaira.id"
                  className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2.5 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                <span>Nomor WhatsApp / Telepon</span>
                <input
                  type="tel"
                  value={staffForm.phone}
                  onChange={(e) =>
                    setStaffForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="0812xxxxxxxx"
                  className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2.5 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                <span>Password Awal *</span>
                <div className="flex items-center rounded-xl border border-[#DCE8F5] bg-white px-3 focus-within:border-[#524480]">
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    value={staffForm.password}
                    onChange={(e) =>
                      setStaffForm((prev) => ({ ...prev, password: e.target.value }))
                    }
                    placeholder="Min. 6 karakter (huruf besar, kecil & angka)"
                    className="w-full bg-transparent py-2.5 text-xs font-semibold text-[#2D2258] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                    className="text-slate-400 hover:text-[#524480] p-1"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              {createError && (
                <p
                  className="rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] px-3 py-2 text-xs font-semibold text-[#B33939]"
                  role="alert"
                >
                  {createError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={creating}
                  onClick={() => setCreateOpen(false)}
                  className="rounded-full text-xs font-bold"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={creating}
                  className="rounded-full bg-[#22B559] hover:bg-[#1C9E4C] text-white text-xs font-bold shadow-sm gap-1.5"
                >
                  <UserPlus size={14} />
                  <span>{creating ? "Menyimpan..." : "Buat Akun Staf"}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
