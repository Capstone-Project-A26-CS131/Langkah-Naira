import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildServiceCatalog,
  JABATAN_OPTIONS,
  TEACHING_JABATAN,
} from "../lib/employeeStorage";

export default function TherapistsQuotaSection({
  therapists,
  query = "",
  error = "",
  onOpenSchedule,
  onEditEmployee,
  onDeleteEmployee,
}) {
  const [roleFilter, setRoleFilter] = useState("all");
  const [createNotice, setCreateNotice] = useState("");
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!editTarget && !deleteTarget) return undefined;
    const handleEsc = (e) => {
      if (e.key !== "Escape") return;
      if (editTarget) {
        setEditTarget(null);
        setEditForm(null);
      }
      if (deleteTarget) setDeleteTarget(null);
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [editTarget, deleteTarget]);

  const serviceCatalog = React.useMemo(
    () => buildServiceCatalog(therapists),
    [therapists],
  );
  const serviceOptions = React.useMemo(
    () => Object.keys(serviceCatalog),
    [serviceCatalog],
  );

  const openEditModal = (emp) => {
    const defaultSpec = emp.specialty || serviceOptions[0] || "";
    const defaultMeta = serviceCatalog[defaultSpec] || {};
    setEditError("");
    setEditTarget(emp);
    setEditForm({
      name: emp.name || "",
      nip: emp.nip || "",
      jabatan: emp.jabatan || "Guru",
      email: emp.email || "",
      phone: emp.phone || "",
      education: emp.education || "",
      specialty: defaultSpec,
      room: emp.room || defaultMeta.room || "",
      scheduleDays: emp.scheduleDays || defaultMeta.scheduleDays || "",
      maxSlots: emp.maxSlots || defaultMeta.maxSlots || 15,
    });
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    if (!editTarget || !editForm || !onEditEmployee) return;
    setEditError("");
    setSavingEdit(true);
    try {
      const updated = await onEditEmployee(editTarget.id, editForm);
      setEditTarget(null);
      setEditForm(null);
      setCreateNotice(
        `Data karyawan ${updated?.name || editForm.name} berhasil diperbarui.`,
      );
    } catch (error) {
      setEditError(error?.message || "Gagal memperbarui data karyawan.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteEmployee) return;
    setDeleteError("");
    setDeleting(true);
    try {
      const removed = await onDeleteEmployee(deleteTarget.id);
      setDeleteTarget(null);
      setCreateNotice(
        `Data karyawan ${removed?.name || deleteTarget.name} berhasil dihapus.`,
      );
    } catch (error) {
      setDeleteError(error?.message || "Tidak dapat menghapus data karyawan.");
    } finally {
      setDeleting(false);
    }
  };

  const teachingStaff = therapists.filter(
    (t) => t.canTeach !== false && !t.isManagement,
  );
  const managementStaff = therapists.filter(
    (t) => t.isManagement ?? t.canTeach === false,
  );

  const filteredTherapists = therapists
    .filter((t) => {
      const matchesQuery =
        `${t.name} ${t.displayJabatan || t.jabatan || ""} ${t.specialtyLabel || t.specialty || ""} ${t.room || ""} ${t.nip || ""}`
          .toLowerCase()
          .includes(query.toLowerCase());
      const matchesRole =
        roleFilter === "all" ||
        (roleFilter === "teaching" &&
          t.canTeach !== false &&
          !t.isManagement) ||
        (roleFilter === "management" &&
          (t.isManagement ?? t.canTeach === false));
      return matchesQuery && matchesRole;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const totalUsed = teachingStaff.reduce((sum, t) => sum + t.usedSlots, 0);
  const totalMax = teachingStaff.reduce((sum, t) => sum + t.maxSlots, 0);
  const totalRemaining = Math.max(0, totalMax - totalUsed);

  return (
    <section className="space-y-5">
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#2D2258]">
              Daftar Karyawan &amp; Kapasitas Terapis
            </h1>
            <p className="text-xs sm:text-sm text-[#7B7696] mt-1">
              Kelola profil karyawan dan ketersediaan terapis untuk penjadwalan
              sesi.
            </p>
            {error && (
              <p
                className="mt-2 text-xs font-semibold text-red-600"
                role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <div className="rounded-xl border border-[#EEF0F7] bg-[#F8F9FD] px-3.5 py-2 text-center min-w-[84px]">
              <span className="block text-[10px] font-semibold text-[#7B7696] whitespace-nowrap">
                Total Karyawan
              </span>
              <strong className="font-display text-sm sm:text-base font-bold text-[#2D2258] whitespace-nowrap">
                {therapists.length} Orang
              </strong>
            </div>
            <div className="rounded-xl border border-[#EEF0F7] bg-[#F8F9FD] px-3.5 py-2 text-center min-w-[84px]">
              <span className="block text-[10px] font-semibold text-[#7B7696] whitespace-nowrap">
                Kapasitas Terpakai
              </span>
              <strong className="font-display text-sm sm:text-base font-bold text-[#2D2258] whitespace-nowrap">
                {totalUsed} / {totalMax}
              </strong>
            </div>
            <div className="rounded-xl border border-[#BCEAD0] bg-[#E9F9EF] px-3.5 py-2 text-center min-w-[96px]">
              <span className="block text-[10px] font-semibold text-[#1E974B] whitespace-nowrap">
                Kapasitas Tersisa
              </span>
              <strong className="font-display text-sm sm:text-base font-bold text-[#1E974B] whitespace-nowrap">
                {totalRemaining} Sesi
              </strong>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#DCE8F5] bg-[#F5FAFF] px-4 py-3">
          <CalendarDays size={16} className="mt-0.5 shrink-0 text-[#0077B6]" />
          <p className="text-xs leading-relaxed text-[#5D5877]">
            Jadwal sesi dibuat otomatis dari hari dan jam kerja terapis. Atur
            ketersediaannya lewat tombol <strong>Edit</strong> pada kartu
            karyawan.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F5FA] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "all", label: `Semua Karyawan (${therapists.length})` },
              {
                id: "teaching",
                label: `Guru Terapis (${teachingStaff.length})`,
              },
              {
                id: "management",
                label: `Manajemen & Pendamping (${managementStaff.length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  roleFilter === tab.id
                    ? "bg-[#524480] text-white shadow-xs"
                    : "bg-[#F4F5FA] text-[#6E698A] hover:bg-[#EAE8F5] hover:text-[#2D2258]"
                }`}>
                {tab.label}
              </button>
            ))}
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
              className="text-[#1E974B]/70 hover:text-[#1E974B]">
              <X size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTherapists.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl p-8 text-center text-xs text-slate-400 border border-[#EEF0F7]">
            {query
              ? `Tidak ada karyawan yang cocok dengan pencarian "${query}".`
              : "Belum ada data karyawan pada filter ini."}
          </div>
        ) : (
          filteredTherapists.map((therapist) => {
            const canTeach = therapist.canTeach !== false;
            const pct = canTeach
              ? Math.min(
                  100,
                  Math.round((therapist.usedSlots / therapist.maxSlots) * 100),
                )
              : 0;
            const remaining = canTeach
              ? Math.max(0, therapist.maxSlots - therapist.usedSlots)
              : 0;
            const isFull = canTeach && remaining === 0;

            return (
              <article
                key={therapist.id}
                className="bg-white rounded-2xl p-5 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)] flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-3 min-w-0">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl font-bold text-xs flex items-center justify-center shrink-0 ${therapist.accentCls}`}>
                        {therapist.initials}
                      </div>
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <h2 className="font-display text-sm font-bold text-[#2D2258] truncate">
                          {therapist.name}
                        </h2>
                        <div className="flex flex-col gap-1.5">
                          <div className="text-xs font-semibold text-[#5B4B9A]">
                            {therapist.displayJabatan || therapist.jabatan}
                            {canTeach &&
                            (therapist.specialtyLabel || therapist.specialty)
                              ? ` · ${therapist.specialtyLabel || therapist.specialty}`
                              : ""}
                          </div>
                        </div>
                      </div>
                    </div>

                    {canTeach ? (
                      <div className="flex flex-wrap items-center justify-start gap-1.5 shrink-0">
                        {[
                          "Ferdy Muzzamil, M.Psi., Psikolog",
                          "Mardiawati",
                        ].includes(therapist.name) ? (
                          <span className="rounded-full bg-[#EBF8FF] border border-[#BAE6FD] px-2.5 py-1 text-[10px] font-bold text-[#0077B6]">
                            Pendamping
                          </span>
                        ) : therapist.isManagement ? (
                          <span className="rounded-full bg-[#F3EEFA] border border-[#DDD3F0] px-2.5 py-1 text-[10px] font-bold text-[#524480]">
                            Manajemen
                          </span>
                        ) : null}
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            isFull
                              ? "bg-[#FDF2F2] text-[#B33939]"
                              : "bg-[#E9F9EF] text-[#1E974B]"
                          }`}>
                          {isFull
                            ? "Kapasitas Penuh"
                            : `Tersisa ${remaining} Sesi`}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-start gap-1.5 shrink-0">
                        {therapist.isManagement && (
                          <span className="rounded-full bg-[#F3EEFA] border border-[#DDD3F0] px-2.5 py-1 text-[10px] font-bold text-[#524480]">
                            Manajemen
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                            therapist.isPractitioner ||
                            therapist.isSchoolTeacher
                              ? "bg-[#E0F2FE] border-[#BAE6FD] text-[#0077B6]"
                              : "bg-[#F4F5FA] border-[#E5E7F1] text-[#6E698A]"
                          }`}>
                          {therapist.status}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {canTeach ? (
                  <>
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
                        <span className="text-[#7B7696]">
                          Kapasitas Sesi Mendatang
                        </span>
                        <span className="text-[#2D2258]">
                          {therapist.usedSlots}/{therapist.maxSlots} sesi ({pct}
                          %)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#F1F2F8] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${therapist.barCls}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F5FA] pt-3">
                      <span className="font-mono text-[10px] font-semibold text-[#8E89A8]">
                        {therapist.nip ? `NIP ${therapist.nip}` : therapist.id}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onEditEmployee && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(therapist)}
                            className="h-8 rounded-full border-[#BCE0F5] px-3 text-xs font-bold text-[#0077B6] hover:bg-[#F0F8FF] gap-1">
                            <Pencil size={12} />
                            <span>Edit</span>
                          </Button>
                        )}
                        {onDeleteEmployee && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteTarget(therapist);
                            }}
                            aria-label={`Hapus ${therapist.name}`}
                            className="h-8 w-8 rounded-full border-[#FAD7D7] p-0 text-[#B33939] hover:bg-[#FDF2F2]">
                            <Trash2 size={13} />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={onOpenSchedule}
                          className="h-8 rounded-full border-[#E5E7F1] px-3.5 text-xs font-bold text-[#524480] hover:bg-[#F3EEFA] gap-1.5">
                          <CalendarDays size={13} />
                          <span>Jadwal</span>
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-1.5 text-xs text-[#6E698A]">
                      <p className="flex items-center gap-2">
                        <Briefcase
                          size={13}
                          className="text-[#5B4B9A] shrink-0"
                        />
                        <span>
                          Jabatan:{" "}
                          {therapist.displayJabatan || therapist.jabatan}
                          {therapist.specialtyLabel || therapist.specialty
                            ? ` · ${therapist.specialtyLabel || therapist.specialty}`
                            : ""}
                          {therapist.education
                            ? ` · ${therapist.education}`
                            : ""}
                        </span>
                      </p>
                      {therapist.phone && (
                        <p className="flex items-center gap-2">
                          <Phone
                            size={13}
                            className="text-[#0077B6] shrink-0"
                          />
                          <span>{therapist.phone}</span>
                        </p>
                      )}
                      {therapist.email && (
                        <p className="flex items-center gap-2">
                          <Mail size={13} className="text-[#0077B6] shrink-0" />
                          <span className="truncate">{therapist.email}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F5FA] pt-3 text-[11px] text-[#8E89A8]">
                      <div>
                        <span className="font-mono text-[10px] font-semibold block">
                          {therapist.nip
                            ? `NIP ${therapist.nip}`
                            : therapist.id}
                        </span>
                        {therapist.joinedAt && (
                          <span className="text-[10px]">
                            Bergabung {therapist.joinedAt}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {onEditEmployee && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(therapist)}
                            className="h-8 rounded-full border-[#BCE0F5] px-3 text-xs font-bold text-[#0077B6] hover:bg-[#F0F8FF] gap-1">
                            <Pencil size={12} />
                            <span>Edit</span>
                          </Button>
                        )}
                        {onDeleteEmployee && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setDeleteError("");
                              setDeleteTarget(therapist);
                            }}
                            aria-label={`Hapus ${therapist.name}`}
                            className="h-8 w-8 rounded-full border-[#FAD7D7] p-0 text-[#B33939] hover:bg-[#FDF2F2]">
                            <Trash2 size={13} />
                          </Button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })
        )}
      </div>

      {editTarget && editForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
          role="presentation"
          onClick={() => {
            setEditTarget(null);
            setEditForm(null);
          }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-employee-title"
            className="w-full max-w-md rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                setEditTarget(null);
                setEditForm(null);
              }}
              aria-label="Tutup modal edit karyawan"
              className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors">
              <X size={16} />
            </button>

            <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              Edit Data Karyawan
            </span>
            <h2
              id="edit-employee-title"
              className="mt-2 font-display text-lg font-bold text-[#2D2258]">
              Perbarui Profil {editTarget.name}
            </h2>
            <p className="mt-1 text-xs text-[#6E6888]">
              Hari dan jam kerja menjadi acuan ketersediaan untuk jadwal terapi.
            </p>

            <form onSubmit={handleEditSubmit} className="mt-4 space-y-3">
              <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                <span>Nama Lengkap *</span>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                />
              </label>

              <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                <span>Hari &amp; Jam Kerja *</span>
                <input
                  required
                  maxLength={150}
                  value={editForm.scheduleDays}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      scheduleDays: e.target.value,
                    }))
                  }
                  placeholder="Senin–Jumat · 08.00–15.00 WIB"
                  className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                />
                <small className="text-[10px] font-medium text-[#7B7696]">
                  Sistem membentuk sesi 60 menit berdasarkan hari dan jam kerja
                  ini.
                </small>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                  <span>NIP</span>
                  <input
                    value={editForm.nip}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, nip: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                  />
                </label>

                <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                  <span>Jabatan *</span>
                  <select
                    value={editForm.jabatan}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        jabatan: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]">
                    {JABATAN_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                  <span>Email</span>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    placeholder="email@lknaira.id"
                    className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                  />
                </label>

                <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                  <span>Nomor HP</span>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        phone: e.target.value,
                      }))
                    }
                    placeholder="08xxxxxxxxxx"
                    className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                  />
                </label>
              </div>

              {TEACHING_JABATAN.has(editForm.jabatan) && (
                <div className="rounded-xl border border-[#ECE7F6] bg-[#FAF8FE] p-3 space-y-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#524480]">
                    Pengaturan Jadwal &amp; Kuota Pengajar
                  </span>

                  <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                    <span>Layanan Terapi *</span>
                    <select
                      value={editForm.specialty}
                      onChange={(e) => {
                        const nextSpec = e.target.value;
                        const meta = serviceCatalog[nextSpec];
                        setEditForm((prev) => ({
                          ...prev,
                          specialty: nextSpec,
                          room: meta?.room || prev.room,
                          scheduleDays: meta?.scheduleDays || prev.scheduleDays,
                        }));
                      }}
                      className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]">
                      {serviceOptions.map((spec) => (
                        <option key={spec} value={spec}>
                          {spec}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                      <span>Ruangan *</span>
                      <input
                        required
                        value={editForm.room}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            room: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                      />
                    </label>

                    <label className="grid gap-1 text-xs font-bold text-[#2D2258]">
                      <span>Kuota Default Slot *</span>
                      <input
                        required
                        type="number"
                        min={Math.max(1, editTarget.usedSlots || 1)}
                        max={40}
                        value={editForm.maxSlots}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            maxSlots: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {editError && (
                <p
                  className="rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] px-3 py-2 text-xs font-semibold text-[#B33939]"
                  role="alert">
                  {editError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditTarget(null);
                    setEditForm(null);
                  }}
                  className="rounded-full text-xs font-bold">
                  Batal
                </Button>
                <Button
                  type="submit"
                  className="rounded-full bg-[#524480] hover:bg-[#3E3263] text-white text-xs font-bold shadow-sm">
                  Simpan Perubahan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
          role="presentation"
          onClick={() => setDeleteTarget(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-employee-title"
            className="w-full max-w-sm rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              aria-label="Tutup konfirmasi hapus karyawan"
              className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors">
              <X size={16} />
            </button>

            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#FDF2F2] text-[#B33939]">
              <AlertTriangle size={20} />
            </div>
            <h2
              id="delete-employee-title"
              className="text-center font-display text-base font-bold text-[#2D2258]">
              Hapus Data Karyawan?
            </h2>
            <p className="mt-1.5 text-center text-xs leading-relaxed text-[#6E6888]">
              Anda akan menghapus{" "}
              <b className="text-[#2D2258]">{deleteTarget.name}</b> (
              {deleteTarget.displayJabatan || deleteTarget.jabatan}
              {deleteTarget.nip ? ` · NIP ${deleteTarget.nip}` : ""}).
            </p>
            {deleteTarget.isManagement && (
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                Perhatian: Karyawan ini termasuk dalam jajaran Manajemen &amp;
                Staf inti.
              </p>
            )}
            {deleteError && (
              <p
                className="mt-3 rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] px-3 py-2 text-xs font-semibold text-[#B33939]"
                role="alert">
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex items-center justify-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full text-xs font-bold px-5">
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-full bg-[#D93838] hover:bg-[#B32828] text-white text-xs font-bold px-5 gap-1.5">
                <Trash2 size={13} />
                <span>Ya, Hapus</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
