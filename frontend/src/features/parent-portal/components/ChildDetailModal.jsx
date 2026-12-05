import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Pencil,
  Phone,
  ShieldCheck,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentDetailSkeleton } from "@/components/ui/skeleton";
import { getFriendlyApiError } from "../../../lib/apiError";
import {
  formatBirthDate,
  resolvePhotoSrc,
  STUDENT_STATUS_META,
} from "../data/parentPortalData";

function formatDateTime(dateStr) {
  if (!dateStr) return "-";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return String(dateStr);
  return parsed.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ChildDetailModal({
  studentId,
  apiUrl,
  onClose,
  onEdit,
  onSelectSchedule,
}) {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!studentId) return undefined;
    let cancelled = false;

    const fetchDetail = async () => {
      setLoading(true);
      setError("");
      setStudent(null);

      const token =
        localStorage.getItem("token") || localStorage.getItem("parent_token");
      if (!token) {
        setError("Sesi login Anda tidak ditemukan. Silakan masuk kembali.");
        setLoading(false);
        return;
      }

      try {
        const res = await axios.get(`${apiUrl}/api/students/${studentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!cancelled) {
          setStudent(res.data?.data || null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            getFriendlyApiError(err, "Gagal memuat detail formulir siswa."),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchDetail();
    return () => {
      cancelled = true;
    };
  }, [studentId, apiUrl]);

  useEffect(() => {
    if (!studentId) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [studentId, onClose]);

  if (!studentId) return null;

  const statusInfo =
    STUDENT_STATUS_META[student?.status] ||
    STUDENT_STATUS_META.pending_verification;
  const StatusIcon = statusInfo.icon;
  const isApproved =
    student?.status === "approved" || student?.status === "active";
  const isRejected = student?.status === "rejected";
  const photoSrc = resolvePhotoSrc(student?.photo_url, apiUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="child-detail-modal-title"
        className="w-full max-w-2xl rounded-2xl bg-white border border-[#EEF0F7] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#EBEDF5]">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              Ringkasan Status &amp; Profil Anak
            </span>
            <h2
              id="child-detail-modal-title"
              className="font-display text-lg font-bold text-[#2D2258]"
            >
              Detail Pendaftaran ({studentId})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal detail"
            className="w-8 h-8 rounded-full bg-[#F4F5FA] hover:bg-[#EAE8F5] text-[#5E587A] flex items-center justify-center transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {loading ? (
            <StudentDetailSkeleton />
          ) : error ? (
            <div className="flex items-start gap-2 rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] p-4 text-xs font-medium text-[#B33939]">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : student ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-[#ECE7F6] bg-[#FAF8FE] p-4">
                <div className="w-16 h-20 rounded-xl bg-white border border-[#ECE7F6] overflow-hidden flex items-center justify-center shrink-0 text-[#524480]">
                  {photoSrc ? (
                    <img
                      src={photoSrc}
                      alt={student.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserRound size={24} />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-[#2A2345]">
                      {student.full_name}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusInfo.badgeClass}`}
                    >
                      <StatusIcon size={11} />
                      <span>{statusInfo.label}</span>
                    </span>
                  </div>
                  <p className="text-xs text-[#6E6888]">
                    Panggilan:{" "}
                    <strong className="text-[#2A2345]">
                      {student.nickname || "-"}
                    </strong>{" "}
                    · {student.gender === "P" ? "Perempuan" : "Laki-laki"} · Lahir{" "}
                    {student.birth_place ? `${student.birth_place}, ` : ""}
                    {formatBirthDate(student.birth_date)}
                  </p>
                  <p className="text-xs text-[#6E6888]">
                    Tinggal bersama:{" "}
                    <strong className="text-[#2A2345]">
                      {student.living_with === "Lainnya"
                        ? student.living_with_other || "Lainnya"
                        : student.living_with || "-"}
                    </strong>{" "}
                    · Gol. Darah:{" "}
                    <strong className="text-[#2A2345]">
                      {student.blood_type || "-"}
                    </strong>{" "}
                    · TB/BB:{" "}
                    <strong className="text-[#2A2345]">
                      {student.height_cm || "-"} cm / {student.weight_kg || "-"} kg
                    </strong>
                  </p>
                </div>
              </div>

              {isApproved ? (
                <div className="rounded-xl border border-[#BCEAD0] bg-[#E9F9EF] px-4 py-3 text-xs text-[#1E974B] flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">
                      Pendaftaran siswa telah disetujui oleh admin.
                    </p>
                    <p className="text-[11px] text-[#1E974B]/90">
                      Diverifikasi oleh{" "}
                      <strong>{student.verified_by_name || "Admin Naira"}</strong>{" "}
                      pada {formatDateTime(student.verified_at)}. Anda sudah dapat memilih jadwal terapi anak.
                    </p>
                  </div>
                </div>
              ) : isRejected ? (
                <div className="rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] px-4 py-3 text-xs text-[#B33939] flex items-start gap-2.5">
                  <XCircle size={16} className="shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">Catatan Perbaikan dari Admin:</p>
                    <p className="text-[11px]">
                      {student.rejection_note ||
                        "Mohon periksa dan lengkapi kembali data formulir pendaftaran."}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#F2E3A9] bg-[#FFF8DD] px-4 py-3 text-xs text-[#7A610A] flex items-start gap-2.5">
                  <Clock3 size={16} className="shrink-0 mt-0.5" />
                  <p>
                    Formulir pendaftaran Anda terdaftar pada{" "}
                    <strong>{formatDateTime(student.created_at)}</strong> dan sedang dalam antrean verifikasi admin.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[#EBEDF5] p-3.5 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#524480] block">
                    Kontak &amp; Preferensi Jadwal
                  </span>
                  <p>
                    Wali:{" "}
                    <strong className="text-[#2D2258]">
                      {student.parent_name || "-"}
                    </strong>
                  </p>
                  <p className="flex items-center gap-1.5 text-[#5E587A]">
                    <Phone size={12} />
                    <span>{student.parent_phone || "-"}</span>
                  </p>
                  <p className="text-[#5E587A]">
                    Kontak Darurat 1:{" "}
                    <strong>{student.emergency_contact_1_phone || "-"}</strong>
                    {student.emergency_contact_1_relation
                      ? ` (${student.emergency_contact_1_relation})`
                      : ""}
                  </p>
                  <p className="text-[#3B6998] font-semibold">
                    Preferensi Sesi: {student.preferred_schedule || "Belum dipilih"}
                  </p>
                </div>

                <div className="rounded-xl border border-[#EBEDF5] p-3.5 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#524480] block">
                    Riwayat Kesehatan &amp; ABK
                  </span>
                  <p>
                    Diagnosa / Kebutuhan:{" "}
                    <strong className="text-[#5B4B9A]">
                      {student.special_needs_diagnosis || "Tidak diisi"}
                    </strong>
                  </p>
                  <p className="text-[#5E587A]">
                    Riwayat Lahir:{" "}
                    {student.birth_history === "Lainnya"
                      ? student.birth_history_other || "Lainnya"
                      : student.birth_history || "-"}
                  </p>
                  <p className="text-[#5E587A]">
                    Alergi:{" "}
                    {student.is_allergic
                      ? student.allergy_detail || "Ya"
                      : "Tidak ada"}
                  </p>
                  <p className="text-[#5E587A]">
                    Rawat Inap:{" "}
                    {student.ever_hospitalized
                      ? student.hospitalized_detail || "Pernah"
                      : "Tidak pernah"}
                  </p>
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-[#EBEDF5] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#7B7696]">
            <ShieldCheck size={14} className="text-[#22B559]" />
            Data tersimpan aman di sistem Langkah Naira.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="rounded-full text-xs font-bold"
            >
              Tutup
            </Button>
            {student && isApproved && onSelectSchedule && (
              <Button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectSchedule(student);
                }}
                className="rounded-full bg-[#22B559] hover:bg-[#1C9E4C] text-white text-xs font-bold shadow-sm gap-1.5"
              >
                <CalendarDays size={14} />
                <span>Pilih Jadwal Terapi</span>
              </Button>
            )}
            {student && !isApproved && onEdit && (
              <Button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(student);
                }}
                className="rounded-full bg-[#0077B6] hover:bg-[#006399] text-white text-xs font-bold shadow-sm gap-1.5"
              >
                <Pencil size={14} />
                <span>Edit Formulir</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
