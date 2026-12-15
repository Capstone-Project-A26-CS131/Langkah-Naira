import React from "react";
import axios from "axios";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ImagePlus,
  ShieldCheck,
  X,
} from "lucide-react";
import Field from "../../../components/forms/Field";
import AiAutofillCard from "../components/AiAutofillCard";
import { getFriendlyApiError } from "../../../lib/apiError";
import { Button } from "@/components/ui/button";

export default function RegistrationPage({
  form,
  setForm,
  onNavigate,
  embedded = false,
  embeddedBackLabel = "",
  editingStudentId = null,
  onCancelEdit = null,
  onSaved = null,
}) {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";
  const todayIso = new Date().toISOString().split("T")[0];
  const isEditing = Boolean(editingStudentId);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState("");
  const [photoFile, setPhotoFile] = React.useState(null);
  const [photoPreview, setPhotoPreview] = React.useState("");
  const [photoError, setPhotoError] = React.useState("");
  const [activeStep, setActiveStep] = React.useState(1);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const fileInputRef = React.useRef(null);

  const resolvedPhotoPreview =
    photoPreview ||
    (form.photo_url
      ? form.photo_url.startsWith("http")
        ? form.photo_url
        : `${apiUrl}${form.photo_url}`
      : "");

  React.useEffect(() => {
    if (!confirmOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === "Escape" && !submitting) setConfirmOpen(false);
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [confirmOpen, submitting]);

  const hasText = (value) =>
    value !== undefined && value !== null && String(value).trim() !== "";

  const isStep1Complete = Boolean(
    hasText(form.full_name) &&
    hasText(form.nickname) &&
    hasText(form.gender) &&
    hasText(form.birth_date) &&
    hasText(form.birth_place) &&
    hasText(form.religion) &&
    (form.religion !== "Lainnya" || hasText(form.religion_other)) &&
    (photoFile || hasText(form.photo_url)) &&
    hasText(form.living_with) &&
    (form.living_with !== "Lainnya" || hasText(form.living_with_other)) &&
    hasText(form.blood_type) &&
    hasText(form.height_cm) &&
    hasText(form.weight_kg) &&
    (form.hobbies || []).length > 0 &&
    (!(form.hobbies || []).includes("Lainnya") || hasText(form.hobbies_other)),
  );

  const isStep2Complete = Boolean(
    hasText(form.special_needs_diagnosis) &&
    hasText(form.birth_history) &&
    (form.birth_history !== "Lainnya" || hasText(form.birth_history_other)) &&
    (hasText(form.health_notes_other) ||
      (form.health_notes || []).length > 0) &&
    (!(form.health_notes || []).includes("Lainnya") ||
      hasText(form.health_notes_other)) &&
    (!form.is_allergic || hasText(form.allergy_detail)) &&
    (!form.ever_hospitalized || hasText(form.hospitalized_detail)) &&
    (!(form.health_aids || []).includes("Lainnya") ||
      hasText(form.health_aids_other)),
  );

  const isStep3Complete = Boolean(
    hasText(form.emergency_contact_1_phone) &&
    hasText(form.emergency_contact_1_relation) &&
    hasText(form.preferred_schedule),
  );

  const isStep4Complete = Boolean(
    (form.personality_traits || []).length > 0 &&
    (!(form.personality_traits || []).includes("Lainnya") ||
      hasText(form.personality_other)) &&
    (form.emotional_expressions || []).length > 0 &&
    (!(form.emotional_expressions || []).includes("Lainnya") ||
      hasText(form.emotional_other)) &&
    hasText(form.social_frequency) &&
    hasText(form.tv_hours_per_day) &&
    hasText(form.gadget_hours_per_day) &&
    hasText(form.independence_eating) &&
    hasText(form.independence_toilet) &&
    hasText(form.independence_wakeup) &&
    hasText(form.independence_dressing) &&
    hasText(form.independence_school_prep) &&
    hasText(form.independence_belongings) &&
    (form.family_activities || []).length > 0 &&
    (!(form.family_activities || []).includes("Lainnya") ||
      hasText(form.family_activities_other)),
  );

  const stepperSteps = [
    {
      id: 1,
      label: "Data Pendaftaran",
      targetId: "step-data-pendaftaran",
      completed: isStep1Complete,
    },
    {
      id: 2,
      label: "Riwayat Kesehatan",
      targetId: "step-riwayat-kesehatan",
      completed: isStep2Complete,
    },
    {
      id: 3,
      label: "Kontak Darurat",
      targetId: "step-kontak-darurat",
      completed: isStep3Complete,
    },
    {
      id: 4,
      label: "Kebiasaan & Kemandirian",
      targetId: "step-kebiasaan-kemandirian",
      completed: isStep4Complete,
    },
  ];

  const scrollToStep = (step) => {
    setActiveStep(step.id);
    const target = document.getElementById(step.targetId);
    if (!target) return;
    const top = target.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  };

  React.useEffect(() => {
    const handleScroll = () => {
      const marker = 180;
      const step4El = document.getElementById("step-kebiasaan-kemandirian");
      const step3El = document.getElementById("step-kontak-darurat");
      const step2El = document.getElementById("step-riwayat-kesehatan");

      if (step4El && step4El.getBoundingClientRect().top <= marker) {
        setActiveStep(4);
      } else if (step3El && step3El.getBoundingClientRect().top <= marker) {
        setActiveStep(3);
      } else if (step2El && step2El.getBoundingClientRect().top <= marker) {
        setActiveStep(2);
      } else {
        setActiveStep(1);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  React.useEffect(() => {
    if (!photoFile) {
      setPhotoPreview("");
      return undefined;
    }
    const objectUrl = URL.createObjectURL(photoFile);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photoFile]);

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setPhotoError("Format foto harus JPG, PNG, atau WEBP.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Ukuran foto maksimal 2 MB.");
      event.target.value = "";
      return;
    }

    setPhotoError("");
    setPhotoFile(file);
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoError("");
    setForm((current) => ({ ...current, photo_url: "" }));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const update = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  const updateBoolean = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.checked }));
  const toggleChoice = (key, value) => {
    setForm((current) => {
      const choices = current[key] || [];
      return {
        ...current,
        [key]: choices.includes(value)
          ? choices.filter((choice) => choice !== value)
          : [...choices, value],
      };
    });
  };
  const validateFormClient = () => {
    if (form.birth_date && form.birth_date > todayIso) {
      return "Tanggal lahir tidak boleh di masa depan.";
    }
    if (!hasText(form.birth_place)) {
      return "Tempat lahir wajib diisi.";
    }
    if (!hasText(form.living_with)) {
      return "Tinggal bersama wajib dipilih.";
    }
    if (!hasText(form.special_needs_diagnosis)) {
      return "Diagnosa kebutuhan khusus wajib diisi.";
    }
    if (!hasText(form.emergency_contact_1_phone)) {
      return "Nomor kontak darurat 1 wajib diisi.";
    }
    if (form.religion === "Lainnya" && !hasText(form.religion_other)) {
      return "Keterangan agama lainnya wajib diisi.";
    }
    if (form.living_with === "Lainnya" && !hasText(form.living_with_other)) {
      return "Keterangan tinggal bersama lainnya wajib diisi.";
    }
    if (
      (form.hobbies || []).includes("Lainnya") &&
      !hasText(form.hobbies_other)
    ) {
      return "Keterangan hobi lainnya wajib diisi.";
    }
    if (
      (form.health_aids || []).includes("Lainnya") &&
      !hasText(form.health_aids_other)
    ) {
      return "Keterangan alat bantu lainnya wajib diisi.";
    }
    if (
      (form.health_notes || []).includes("Lainnya") &&
      !hasText(form.health_notes_other)
    ) {
      return "Keterangan catatan diagnosis lainnya wajib diisi.";
    }
    if (form.is_allergic && !hasText(form.allergy_detail)) {
      return "Detail alergi wajib diisi jika anak memiliki alergi.";
    }
    if (form.ever_hospitalized && !hasText(form.hospitalized_detail)) {
      return "Detail riwayat rawat inap wajib diisi jika pernah dirawat.";
    }
    if (
      form.birth_history === "Lainnya" &&
      !hasText(form.birth_history_other)
    ) {
      return "Keterangan riwayat kelahiran lainnya wajib diisi.";
    }
    if (hasText(form.height_cm)) {
      const h = Number(form.height_cm);
      if (Number.isNaN(h) || h < 30 || h > 250) {
        return "Tinggi badan harus antara 30 hingga 250 cm.";
      }
    }
    if (hasText(form.weight_kg)) {
      const w = Number(form.weight_kg);
      if (Number.isNaN(w) || w < 2 || w > 200) {
        return "Berat badan harus antara 2 hingga 200 kg.";
      }
    }
    const phonePattern = /^[0-9+() -]{9,20}$/;
    for (const key of [
      "emergency_contact_1_phone",
      "emergency_contact_2_phone",
      "emergency_contact_3_phone",
    ]) {
      if (hasText(form[key]) && !phonePattern.test(String(form[key]).trim())) {
        return "Format nomor telepon kontak darurat tidak valid (9–20 digit/karakter).";
      }
    }
    if (
      (form.personality_traits || []).includes("Lainnya") &&
      !hasText(form.personality_other)
    ) {
      return "Keterangan sifat lainnya wajib diisi.";
    }
    if (
      (form.emotional_expressions || []).includes("Lainnya") &&
      !hasText(form.emotional_other)
    ) {
      return "Keterangan ekspresi emosi lainnya wajib diisi.";
    }
    if (
      (form.family_activities || []).includes("Lainnya") &&
      !hasText(form.family_activities_other)
    ) {
      return "Keterangan kegiatan bersama keluarga lainnya wajib diisi.";
    }
    return "";
  };

  const handleSubmitRequest = (event) => {
    event.preventDefault();
    setSubmitError("");

    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");

    if (!token) {
      setSubmitError(
        "Silakan masuk sebagai orang tua sebelum mengirim pendaftaran.",
      );
      return;
    }

    const clientValidationError = validateFormClient();
    if (clientValidationError) {
      setSubmitError(clientValidationError);
      return;
    }

    setConfirmOpen(true);
  };

  const executeSubmit = async () => {
    setSubmitError("");

    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");

    if (!token) {
      setConfirmOpen(false);
      setSubmitError(
        "Silakan masuk sebagai orang tua sebelum mengirim pendaftaran.",
      );
      return;
    }

    setSubmitting(true);

    const diagnosis = form.special_needs_diagnosis;
    const validUriPhotoUrl =
      form.photo_url && /^https?:\/\//i.test(form.photo_url)
        ? form.photo_url
        : null;
    const payload = {
      ...(isEditing && !validUriPhotoUrl
        ? {}
        : { photo_url: validUriPhotoUrl }),
      full_name: form.full_name,
      nickname: form.nickname || null,
      gender: form.gender,
      religion: form.religion || null,
      religion_other: form.religion_other || null,
      birth_place: form.birth_place || null,
      birth_date: form.birth_date,
      living_with: form.living_with || null,
      living_with_other: form.living_with_other || null,
      hobbies: form.hobbies || [],
      hobbies_other: form.hobbies_other || null,
      sibling_older: Number(form.sibling_older || 0),
      sibling_younger: Number(form.sibling_younger || 0),
      blood_type: form.blood_type || null,
      health_aids: form.health_aids || [],
      health_aids_other: form.health_aids_other || null,
      health_notes: form.health_notes || [],
      health_notes_other: form.health_notes_other || null,
      is_allergic: Boolean(form.is_allergic),
      allergy_detail: form.allergy_detail || null,
      ever_hospitalized: Boolean(form.ever_hospitalized),
      hospitalized_detail: form.hospitalized_detail || null,
      is_special_needs: Boolean(diagnosis || form.is_special_needs),
      special_needs_diagnosis: diagnosis || null,
      birth_history: form.birth_history || null,
      birth_history_other: form.birth_history_other || null,
      height_cm: form.height_cm ? Number(form.height_cm) : null,
      weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
      emergency_contact_1_phone: form.emergency_contact_1_phone || null,
      emergency_contact_1_relation: form.emergency_contact_1_relation || null,
      emergency_contact_2_phone: form.emergency_contact_2_phone || null,
      emergency_contact_2_relation: form.emergency_contact_2_relation || null,
      emergency_contact_3_phone: form.emergency_contact_3_phone || null,
      emergency_contact_3_relation: form.emergency_contact_3_relation || null,
      personality_traits: form.personality_traits || [],
      personality_other: form.personality_other || null,
      emotional_expressions: form.emotional_expressions || [],
      emotional_other: form.emotional_other || null,
      social_frequency: form.social_frequency || null,
      tv_hours_per_day: form.tv_hours_per_day || null,
      gadget_hours_per_day: form.gadget_hours_per_day || null,
      other_habits: form.other_habits || null,
      independence_eating: form.independence_eating || null,
      independence_toilet: form.independence_toilet || null,
      independence_wakeup: form.independence_wakeup || null,
      independence_dressing: form.independence_dressing || null,
      independence_school_prep: form.independence_school_prep || null,
      independence_belongings: form.independence_belongings || null,
      family_activities: form.family_activities || [],
      family_activities_other: form.family_activities_other || null,
      preferred_schedule: form.preferred_schedule || null,
    };

    try {
      const response = isEditing
        ? await axios.put(
            `${apiUrl}/api/students/${editingStudentId}`,
            payload,
            { headers: { Authorization: `Bearer ${token}` } },
          )
        : await axios.post(`${apiUrl}/api/students/register`, payload, {
            headers: { Authorization: `Bearer ${token}` },
          });

      const savedStudent = response.data.data;
      let uploadedPhotoUrl = savedStudent.photo_url || "";

      if (photoFile) {
        const photoData = new FormData();
        photoData.append("photo", photoFile);
        const photoResponse = await axios.post(
          `${apiUrl}/api/students/${savedStudent.id}/photo`,
          photoData,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        uploadedPhotoUrl =
          photoResponse.data?.data?.photo_url || uploadedPhotoUrl;
      }

      setForm((current) => ({
        ...current,
        student_id: savedStudent.id,
        photo_url: uploadedPhotoUrl,
      }));
      setPhotoFile(null);
      setConfirmOpen(false);

      // Notify parent portal / other listeners that student list changed
      window.dispatchEvent(new CustomEvent("ln:students-updated"));

      if (onSaved) {
        onSaved({ ...savedStudent, photo_url: uploadedPhotoUrl });
      } else {
        onNavigate("schedule");
      }
    } catch (error) {
      setConfirmOpen(false);
      setSubmitError(
        getFriendlyApiError(
          error,
          "Pendaftaran gagal dikirim. Silakan periksa kembali data Anda.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const Wrapper = embedded ? "div" : "main";
  const wrapperClass = embedded ? "w-full" : "subpage registration-page";
  const innerClass = embedded ? "w-full" : "hero-background p-5 max-md:py-4";
  const containerClass = embedded ? "w-full" : "page-container";

  return (
    <Wrapper className={wrapperClass}>
      <section className={innerClass}>
        <div className={containerClass}>
          {embedded && embeddedBackLabel && onCancelEdit && (
            <Button
              type="button"
              variant="ghost"
              className="back-link h-auto p-0 mb-3 text-[#524480] hover:text-[#3B325E] hover:bg-transparent font-medium inline-flex items-center gap-1.5"
              onClick={onCancelEdit}>
              <ArrowLeft size={13} /> {embeddedBackLabel}
            </Button>
          )}
          <div className="rounded-2xl border border-[#DCE8F5] bg-white p-5 sm:p-6 shadow-[0_12px_32px_rgba(45,34,88,0.06)] mb-5">
            <div className="form-heading flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
                  {isEditing
                    ? `Edit Formulir · ${editingStudentId}`
                    : "Formulir Pendaftaran"}
                </span>
                <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#2A2345]">
                  {isEditing ? "Perbarui Data Siswa" : "Pendaftaran Anak Baru"}
                </h1>
                <p className="mt-1 !max-w-none text-xs sm:text-sm text-[#665D82]">
                  {isEditing
                    ? "Perbarui data yang diperlukan lalu simpan untuk diverifikasi ulang oleh admin."
                    : "Lengkapi data diri, riwayat kesehatan, dan kontak orang tua."}
                </p>
                <p className="mt-1.5 !max-w-none text-xs text-[#665D82]">
                  Kolom bertanda{" "}
                  <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-600">
                    * Wajib diisi
                  </span>{" "}
                  harus dilengkapi sebelum menyimpan. Kolom lain bersifat
                  opsional kecuali opsi{" "}
                  <b className="text-[#2A2345]">Lainnya / Ya</b> dicentang.
                </p>
              </div>
              {isEditing && onCancelEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onCancelEdit}
                  className="rounded-full text-xs font-bold">
                  Batalkan Edit
                </Button>
              )}
            </div>
            {isEditing && form.status === "rejected" && form.rejection_note && (
              <div className="mt-4 rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] px-4 py-3 text-xs text-[#B33939]">
                <strong>Catatan Penolakan Admin:</strong> {form.rejection_note}
              </div>
            )}
            <div
              className="registration-stepper !mt-5 !mb-0"
              role="navigation"
              aria-label="Tahapan formulir pendaftaran">
              {stepperSteps.map((step, index) => (
                <React.Fragment key={step.id}>
                  {index > 0 && (
                    <i
                      className={
                        stepperSteps[index - 1].completed ? "completed" : ""
                      }
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => scrollToStep(step)}
                    className={`registration-step border-0 bg-transparent p-0 text-left cursor-pointer transition-opacity hover:opacity-85 ${
                      step.completed
                        ? "completed"
                        : activeStep === step.id
                          ? "active"
                          : ""
                    }`}>
                    <span>
                      {step.completed ? <Check size={14} /> : step.id}
                    </span>
                    <h2>{step.label}</h2>
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
          <div className="registration-layout">
            <form className="registration-form" onSubmit={handleSubmitRequest}>
              <AiAutofillCard
                onApplyParsed={(patch) =>
                  setForm((current) => ({ ...current, ...patch }))
                }
              />
              <details className="form-card" open>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 pb-5 sm:pb-6 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2">
                    <span className="number">01</span>
                    <span>
                      <h1 className="text-[#2D2258] text-base font-bold sm:text-lg">
                        Pendaftaran Anak Baru
                      </h1>
                      <p className="mt-1 block text-sm font-light text-[#6E6888]">
                        Mendaftarkan anak baru ke dalam sistem.
                      </p>
                    </span>
                  </span>
                  <ChevronDown
                    size={18}
                    className="shrink-0 text-[#524480] transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="form-grid">
                  <Field label="Nama lengkap anak" required>
                    <input
                      required
                      value={form.full_name}
                      onChange={update("full_name")}
                      placeholder="Tulis nama lengkap"
                    />
                  </Field>
                  <Field label="Nama panggilan">
                    <input
                      value={form.nickname}
                      onChange={update("nickname")}
                      placeholder="Nama yang biasa dipanggil"
                    />
                  </Field>
                  <Field label="Jenis kelamin" required as="div">
                    <div className="gender-options">
                      <label className="gender-option">
                        <input
                          type="radio"
                          name="gender"
                          value="L"
                          checked={form.gender === "L"}
                          onChange={update("gender")}
                          required
                        />
                        <span>Laki-laki</span>
                      </label>
                      <label className="gender-option">
                        <input
                          type="radio"
                          name="gender"
                          value="P"
                          checked={form.gender === "P"}
                          onChange={update("gender")}
                        />
                        <span>Perempuan</span>
                      </label>
                    </div>
                  </Field>
                  <Field label="Tanggal lahir" required>
                    <input
                      required
                      type="date"
                      max={todayIso}
                      value={form.birth_date}
                      onChange={update("birth_date")}
                    />
                  </Field>
                  <Field label="Tempat lahir" required>
                    <input
                      required
                      value={form.birth_place}
                      onChange={update("birth_place")}
                      placeholder="Kota tempat lahir"
                    />
                  </Field>
                  <Field label="Agama">
                    <div className="select-wrap">
                      <select
                        value={form.religion}
                        onChange={update("religion")}>
                        <option value="">Pilih agama</option>
                        <option>Islam</option>
                        <option>Katolik</option>
                        <option>Protestan</option>
                        <option>Hindu</option>
                        <option>Budha</option>
                        <option>Lainnya</option>
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                  {form.religion === "Lainnya" && (
                    <Field label="Agama (lainnya)" required>
                      <input
                        required
                        value={form.religion_other}
                        onChange={update("religion_other")}
                        placeholder="Tulis agama"
                      />
                    </Field>
                  )}
                  <Field label="Foto 3x4">
                    <div className="flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-lg border border-slate-200 bg-white p-2.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoChange}
                        style={{ display: "none" }}
                      />
                      <div className="h-14 w-11 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-400">
                        {resolvedPhotoPreview ? (
                          <img
                            src={resolvedPhotoPreview}
                            alt="Preview foto siswa"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImagePlus size={18} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-700">
                          {photoFile
                            ? photoFile.name
                            : "Belum ada foto dipilih"}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          JPG, PNG, atau WEBP (maks. 2 MB)
                        </p>
                        {photoError && (
                          <p
                            className="mt-1 text-[11px] font-semibold text-red-600"
                            role="alert">
                            {photoError}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                          className="h-8 rounded-lg border-slate-200 px-3 text-xs font-semibold text-[#524480] hover:bg-[#F3EEFA]">
                          {photoFile ? "Ganti" : "Pilih Foto"}
                        </Button>
                        {photoFile && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={handleRemovePhoto}
                            className="h-8 w-8 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label="Hapus foto">
                            <X size={14} />
                          </Button>
                        )}
                      </div>
                    </div>
                  </Field>
                  <Field label="Tinggal bersama" required as="div">
                    <div className="select-wrap">
                      <select
                        required
                        value={form.living_with}
                        onChange={update("living_with")}>
                        <option value="">Pilih</option>
                        <option>Kedua orang tua</option>
                        <option>Ayah</option>
                        <option>Ibu</option>
                        <option>Paman</option>
                        <option>Bibi</option>
                        <option>Kakek</option>
                        <option>Nenek</option>
                        <option>Saudara kandung</option>
                        <option>Kerabat jauh</option>
                        <option>Orang tua angkat</option>
                        <option>Lainnya</option>
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                  {form.living_with === "Lainnya" && (
                    <Field label="Tinggal bersama (lainnya)" required>
                      <input
                        required
                        value={form.living_with_other}
                        onChange={update("living_with_other")}
                        placeholder="Tulis keterangan"
                      />
                    </Field>
                  )}
                  <Field label="Saudara lebih tua">
                    <input
                      type="number"
                      min="0"
                      value={form.sibling_older}
                      onChange={update("sibling_older")}
                    />
                  </Field>
                  <Field label="Saudara lebih muda">
                    <input
                      type="number"
                      min="0"
                      value={form.sibling_younger}
                      onChange={update("sibling_younger")}
                    />
                  </Field>
                  <Field label="Golongan darah">
                    <div className="select-wrap">
                      <select
                        value={form.blood_type}
                        onChange={update("blood_type")}>
                        <option value="">Pilih golongan darah</option>
                        <option>A</option>
                        <option>B</option>
                        <option>AB</option>
                        <option>O</option>
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                  <Field label="Tinggi badan (cm)">
                    <input
                      type="number"
                      min="1"
                      step="0.1"
                      value={form.height_cm}
                      onChange={update("height_cm")}
                      placeholder="Contoh: 110"
                    />
                  </Field>
                  <Field label="Berat badan (kg)">
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={form.weight_kg}
                      onChange={update("weight_kg")}
                      placeholder="Contoh: 17.5"
                    />
                  </Field>
                  <Field label="Hobi" as="div">
                    <div className="choice-grid">
                      {[
                        "Membaca",
                        "Menggambar",
                        "Olahraga",
                        "Musik",
                        "Lainnya",
                      ].map((choice) => (
                        <label className="choice-check" key={choice}>
                          <input
                            type="checkbox"
                            checked={(form.hobbies || []).includes(choice)}
                            onChange={() => toggleChoice("hobbies", choice)}
                          />
                          {choice}
                        </label>
                      ))}
                    </div>
                  </Field>
                  {form.hobbies.includes("Lainnya") && (
                    <Field label="Hobi (lainnya)" required>
                      <input
                        required
                        value={form.hobbies_other}
                        onChange={update("hobbies_other")}
                        placeholder="Tulis hobi lain"
                      />
                    </Field>
                  )}
                </div>
              </details>

              <details id="step-riwayat-kesehatan" className="form-card" closed>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 pb-5 sm:pb-6 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2">
                    <span className="number">02</span>
                    <span>
                      <h1 className="text-[#2D2258] text-base font-bold sm:text-lg">
                        Riwayat Kesehatan Anak
                      </h1>
                      <p className="mt-1 block text-sm font-light text-[#6E6888]">
                        Informasi terkait kondisi kesehatan anak, alergi, dan
                        riwayat rawat inap.
                      </p>
                    </span>
                  </span>
                  <ChevronDown
                    size={18}
                    className="shrink-0 text-[#524480] transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="form-grid">
                  <Field label="Diagnosa / kebutuhan khusus" required>
                    <div className="select-wrap">
                      <select
                        required
                        value={form.special_needs_diagnosis}
                        onChange={update("special_needs_diagnosis")}>
                        <option value="">Pilih kebutuhan anak</option>
                        <option value="Autism">Autism</option>
                        <option value="ADD/ADHD">ADD/ADHD</option>
                        <option value="Speech Delay">Speech Delay</option>
                        <option value="CP">CP</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                  <Field label="Riwayat kelahiran">
                    <div className="select-wrap">
                      <select
                        value={form.birth_history}
                        onChange={update("birth_history")}>
                        <option value="">Pilih riwayat kelahiran</option>
                        <option>Normal</option>
                        <option>Cesar</option>
                        <option>Vakum</option>
                        <option>Lainnya</option>
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                  {form.birth_history === "Lainnya" && (
                    <Field label="Riwayat kelahiran (lainnya)" required>
                      <input
                        required
                        value={form.birth_history_other}
                        onChange={update("birth_history_other")}
                        placeholder="Tulis keterangan"
                      />
                    </Field>
                  )}
                  <Field label="Alergi" as="div">
                    <label className="choice-check">
                      <input
                        type="checkbox"
                        checked={form.is_allergic}
                        onChange={updateBoolean("is_allergic")}
                      />
                      Anak memiliki riwayat alergi
                    </label>
                  </Field>
                  {form.is_allergic && (
                    <Field label="Detail alergi" required>
                      <input
                        required
                        value={form.allergy_detail}
                        onChange={update("allergy_detail")}
                        placeholder="Misalnya dingin, debu, atau makanan"
                      />
                    </Field>
                  )}
                  <Field label="Rawat inap" as="div">
                    <label className="choice-check">
                      <input
                        type="checkbox"
                        checked={form.ever_hospitalized}
                        onChange={updateBoolean("ever_hospitalized")}
                      />
                      Pernah dirawat inap
                    </label>
                  </Field>
                  {form.ever_hospitalized && (
                    <Field label="Detail rawat inap" required>
                      <input
                        required
                        value={form.hospitalized_detail}
                        onChange={update("hospitalized_detail")}
                        placeholder="Tanggal atau alasan rawat inap"
                      />
                    </Field>
                  )}
                  <Field label="Alat bantu kesehatan" as="div">
                    <div className="choice-grid">
                      {[
                        "Kacamata",
                        "Alat bantu dengar",
                        "Tongkat",
                        "Kursi roda",
                        "Lainnya",
                      ].map((choice) => (
                        <label className="choice-check" key={choice}>
                          <input
                            type="checkbox"
                            checked={(form.health_aids || []).includes(choice)}
                            onChange={() => toggleChoice("health_aids", choice)}
                          />
                          {choice}
                        </label>
                      ))}
                    </div>
                  </Field>
                  {(form.health_aids || []).includes("Lainnya") && (
                    <Field label="Alat bantu (lainnya)" required>
                      <input
                        required
                        value={form.health_aids_other}
                        onChange={update("health_aids_other")}
                        placeholder="Tulis alat bantu lain"
                      />
                    </Field>
                  )}
                  <Field label="Catatan diagnosis kesehatan" as="div">
                    <div className="choice-grid">
                      {[
                        "ADD/ADHD",
                        "Autism",
                        "Speech Delay",
                        "CP",
                        "Lainnya",
                      ].map((choice) => (
                        <label className="choice-check" key={choice}>
                          <input
                            type="checkbox"
                            checked={(form.health_notes || []).includes(choice)}
                            onChange={() =>
                              toggleChoice("health_notes", choice)
                            }
                          />
                          {choice}
                        </label>
                      ))}
                    </div>
                  </Field>
                  <Field
                    label={
                      (form.health_notes || []).includes("Lainnya")
                        ? "Catatan diagnosis kesehatan (lainnya)"
                        : "Catatan kesehatan tambahan"
                    }
                    required={(form.health_notes || []).includes("Lainnya")}>
                    <input
                      required={(form.health_notes || []).includes("Lainnya")}
                      value={form.health_notes_other}
                      onChange={update("health_notes_other")}
                      placeholder={
                        (form.health_notes || []).includes("Lainnya")
                          ? "Tuliskan catatan diagnosis lainnya"
                          : "Tuliskan kondisi atau catatan kesehatan (opsional)"
                      }
                    />
                  </Field>
                </div>
              </details>
              <details id="step-kontak-darurat" className="form-card" closed>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 pb-5 sm:pb-6 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2">
                    <span className="number">03</span>
                    <span>
                      <h1 className="text-[#2D2258] text-base font-bold sm:text-lg">
                        Kontak Darurat
                      </h1>
                      <p className="mt-1 block text-sm font-light text-[#6E6888]">
                        Informasi kontak darurat dan waktu terapi pilihan.
                      </p>
                    </span>
                  </span>
                  <ChevronDown
                    size={18}
                    className="shrink-0 text-[#524480] transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="form-grid">
                  <Field label="Nomor kontak darurat" required>
                    <input
                      required
                      type="tel"
                      value={form.emergency_contact_1_phone}
                      onChange={update("emergency_contact_1_phone")}
                      placeholder="08xxxxxxxxxx"
                    />
                  </Field>
                  <Field label="Hubungan kontak darurat">
                    <input
                      value={form.emergency_contact_1_relation}
                      onChange={update("emergency_contact_1_relation")}
                      placeholder="Contoh: Paman"
                    />
                  </Field>
                  <Field label="Nomor kontak darurat 2">
                    <input
                      type="tel"
                      value={form.emergency_contact_2_phone}
                      onChange={update("emergency_contact_2_phone")}
                      placeholder="08xxxxxxxxxx"
                    />
                  </Field>
                  <Field label="Hubungan kontak darurat 2">
                    <input
                      value={form.emergency_contact_2_relation}
                      onChange={update("emergency_contact_2_relation")}
                      placeholder="Contoh: Bibi"
                    />
                  </Field>
                  <Field label="Nomor kontak darurat 3">
                    <input
                      type="tel"
                      value={form.emergency_contact_3_phone}
                      onChange={update("emergency_contact_3_phone")}
                      placeholder="08xxxxxxxxxx"
                    />
                  </Field>
                  <Field label="Hubungan kontak darurat 3">
                    <input
                      value={form.emergency_contact_3_relation}
                      onChange={update("emergency_contact_3_relation")}
                      placeholder="Contoh: Kakek"
                    />
                  </Field>
                  <Field label="Waktu terapi pilihan">
                    <div className="select-wrap">
                      <select
                        value={form.preferred_schedule}
                        onChange={update("preferred_schedule")}>
                        <option value="">Pilih waktu</option>
                        <option>Pagi</option>
                        <option>Siang</option>
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                </div>
              </details>
              <details id="step-kebiasaan-kemandirian" className="form-card" closed>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 pb-5 sm:pb-6 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2">
                    <span className="number">04</span>
                    <span>
                      <h1 className="text-[#2D2258] text-base font-bold sm:text-lg">
                        Kebiasaan dan Kemandirian Anak
                      </h1>
                      <p className="mt-1 block text-sm font-light text-[#6E6888]">
                        Informasi terkait sifat, ekspresi emosi, dan kemandirian
                        anak.
                      </p>
                    </span>
                  </span>
                  <ChevronDown
                    size={18}
                    className="shrink-0 text-[#524480] transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="form-grid">
                  <Field label="Sifat kepribadian" as="div">
                    <div className="choice-grid">
                      {[
                        "Pendiam",
                        "Aktif",
                        "Pemalu",
                        "Cepat marah",
                        "Ramah",
                        "Lainnya",
                      ].map((choice) => (
                        <label className="choice-check" key={choice}>
                          <input
                            type="checkbox"
                            checked={(form.personality_traits || []).includes(
                              choice,
                            )}
                            onChange={() =>
                              toggleChoice("personality_traits", choice)
                            }
                          />
                          {choice}
                        </label>
                      ))}
                    </div>
                  </Field>
                  {(form.personality_traits || []).includes("Lainnya") && (
                    <Field label="Sifat (lainnya)" required>
                      <input
                        required
                        value={form.personality_other}
                        onChange={update("personality_other")}
                        placeholder="Tulis sifat lain"
                      />
                    </Field>
                  )}
                  <Field label="Ekspresi emosi" as="div">
                    <div className="choice-grid">
                      {[
                        "Senang",
                        "Sedih",
                        "Marah",
                        "Cemas",
                        "Sulit mengekspresikan",
                        "Lainnya",
                      ].map((choice) => (
                        <label className="choice-check" key={choice}>
                          <input
                            type="checkbox"
                            checked={(
                              form.emotional_expressions || []
                            ).includes(choice)}
                            onChange={() =>
                              toggleChoice("emotional_expressions", choice)
                            }
                          />
                          {choice}
                        </label>
                      ))}
                    </div>
                  </Field>
                  {(form.emotional_expressions || []).includes("Lainnya") && (
                    <Field label="Ekspresi emosi (lainnya)" required>
                      <input
                        required
                        value={form.emotional_other}
                        onChange={update("emotional_other")}
                        placeholder="Tulis ekspresi lain"
                      />
                    </Field>
                  )}
                  <Field label="Frekuensi sosialisasi">
                    <div className="select-wrap">
                      <select
                        value={form.social_frequency}
                        onChange={update("social_frequency")}>
                        <option value="">Pilih frekuensi</option>
                        <option>Sering</option>
                        <option>Jarang</option>
                        <option>Tidak pernah</option>
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                  <Field label="Waktu menonton TV">
                    <div className="select-wrap">
                      <select
                        value={form.tv_hours_per_day}
                        onChange={update("tv_hours_per_day")}>
                        <option value="">Pilih durasi</option>
                        {[
                          "0 jam",
                          "<1 jam",
                          "1-2 jam",
                          "2-3 jam",
                          ">3 jam",
                        ].map((choice) => (
                          <option key={choice}>{choice}</option>
                        ))}
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                  <Field label="Waktu menggunakan gawai">
                    <div className="select-wrap">
                      <select
                        value={form.gadget_hours_per_day}
                        onChange={update("gadget_hours_per_day")}>
                        <option value="">Pilih durasi</option>
                        {[
                          "0 jam",
                          "<1 jam",
                          "1-2 jam",
                          "2-3 jam",
                          ">3 jam",
                        ].map((choice) => (
                          <option key={choice}>{choice}</option>
                        ))}
                      </select>
                      <ChevronDown className="select-chevron" size={15} />
                    </div>
                  </Field>
                  <Field label="Kebiasaan lain">
                    <input
                      value={form.other_habits}
                      onChange={update("other_habits")}
                      placeholder="Tuliskan kebiasaan penting"
                    />
                  </Field>
                </div>
                <div className="form-section-divider">
                  <span>Kemandirian Anak</span>
                </div>
                <div className="form-grid">
                  {[
                    ["independence_eating", "Makan"],
                    ["independence_toilet", "Ke toilet"],
                    ["independence_wakeup", "Bangun tidur"],
                    ["independence_dressing", "Berpakaian"],
                    ["independence_school_prep", "Menyiapkan ke sekolah"],
                    ["independence_belongings", "Menjaga barang bawaan"],
                  ].map(([key, label]) => (
                    <Field label={label} key={key}>
                      <div className="select-wrap">
                        <select value={form[key]} onChange={update(key)}>
                          <option value="">Pilih</option>
                          <option value="A">Dibantu</option>
                          <option value="B">Melakukan sendiri</option>
                        </select>
                        <ChevronDown className="select-chevron" size={15} />
                      </div>
                    </Field>
                  ))}
                  <Field label="Kegiatan bersama keluarga" as="div">
                    <div className="choice-grid">
                      {[
                        "Makan bersama",
                        "Bermain",
                        "Berolahraga",
                        "Beribadah",
                        "Belajar",
                        "Lainnya",
                      ].map((choice) => (
                        <label className="choice-check" key={choice}>
                          <input
                            type="checkbox"
                            checked={(form.family_activities || []).includes(
                              choice,
                            )}
                            onChange={() =>
                              toggleChoice("family_activities", choice)
                            }
                          />
                          {choice}
                        </label>
                      ))}
                    </div>
                  </Field>
                  {(form.family_activities || []).includes("Lainnya") && (
                    <Field label="Kegiatan keluarga (lainnya)" required>
                      <input
                        required
                        value={form.family_activities_other}
                        onChange={update("family_activities_other")}
                        placeholder="Tulis kegiatan lain"
                      />
                    </Field>
                  )}
                </div>
              </details>
              <div className="form-footer">
                <p>
                  <ShieldCheck size={16} /> Data Anda aman dan hanya digunakan
                  untuk kebutuhan pendampingan.
                </p>
                {submitError && (
                  <p className="form-submit-error" role="alert">
                    {submitError}
                  </p>
                )}
                <Button
                  className="primary-button bg-[#524480] hover:bg-[#43376B] text-white font-bold py-3 px-6 rounded-full shadow-md"
                  type="submit"
                  disabled={submitting}>
                  {submitting
                    ? "Menyimpan..."
                    : isEditing
                      ? "Simpan Perubahan"
                      : onSaved
                        ? "Kirim Pendaftaran"
                        : "Lanjut pilih jadwal"}
                  {!submitting && <ArrowRight size={17} />}
                </Button>
              </div>
            </form>
            <aside className="registration-help">
              <div className="help-icon">
                <span className="help-badge-icon">
                  <Check size={15} />
                </span>
                <h2 className="help-title">Langkah Selanjutnya</h2>
              </div>
              <p>
                Admin akan memverifikasi data pendaftaran. Setelah disetujui,
                Anda dapat melanjutkan ke pemilihan jadwal terapi.
              </p>
              <div className="example-note">
                <ShieldCheck size={30} />{" "}
                <p>
                  Setelah data lengkap, lanjutkan ke pemilihan jadwal terapi.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
          role="presentation"
          onClick={() => {
            if (!submitting) setConfirmOpen(false);
          }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="registration-confirm-title"
            className="w-full max-w-md rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                if (!submitting) setConfirmOpen(false);
              }}
              disabled={submitting}
              aria-label="Tutup konfirmasi pendaftaran"
              className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors disabled:opacity-40">
              <X size={16} />
            </button>

            <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
              Konfirmasi Pendaftaran Siswa
            </span>

            <h2
              id="registration-confirm-title"
              className="mt-2.5 font-display text-lg font-bold text-[#2D2258]">
              {isEditing
                ? "Apakah perubahan data sudah sesuai?"
                : "Apakah data pendaftaran sudah sesuai?"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6888]">
              {isEditing
                ? "Periksa kembali ringkasan data siswa sebelum disimpan untuk verifikasi ulang oleh admin."
                : "Periksa kembali ringkasan data calon siswa di bawah ini sebelum dikirim untuk proses verifikasi admin."}
            </p>

            <div className="mt-4 rounded-xl bg-[#FAF8FE] border border-[#ECE7F6] p-3.5 space-y-3">
              <div className="flex items-center gap-3">
                {resolvedPhotoPreview ? (
                  <img
                    src={resolvedPhotoPreview}
                    alt={form.full_name || "Foto siswa"}
                    className="w-12 h-14 rounded-lg object-cover border border-[#DCE8F5] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-14 rounded-lg bg-[#524480] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {(form.full_name || "AN").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#2A2345] truncate">
                    {form.full_name || "-"}
                  </p>
                  <p className="text-[11px] text-[#78718E] truncate">
                    {form.nickname ? `Panggilan: ${form.nickname} · ` : ""}
                    {form.gender === "L"
                      ? "Laki-laki"
                      : form.gender === "P"
                        ? "Perempuan"
                        : "Belum dipilih"}
                  </p>
                  <p className="text-[11px] text-[#78718E] truncate">
                    Lahir: {form.birth_place ? `${form.birth_place}, ` : ""}
                    {form.birth_date || "-"}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#ECE7F6] pt-3 text-[11px]">
                <div>
                  <dt className="text-[#78718E]">Diagnosis / ABK</dt>
                  <dd className="font-semibold text-[#2A2345] truncate">
                    {form.special_needs_diagnosis || "Tidak diisi"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#78718E]">Riwayat Alergi</dt>
                  <dd className="font-semibold text-[#2A2345] truncate">
                    {form.is_allergic
                      ? form.allergy_detail || "Ada"
                      : "Tidak ada"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#78718E]">Kontak Darurat 1</dt>
                  <dd className="font-semibold text-[#2A2345] truncate">
                    {form.emergency_contact_1_phone || "Tidak diisi"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#78718E]">Preferensi Jadwal</dt>
                  <dd className="font-semibold text-[#2A2345] truncate">
                    {form.preferred_schedule || "Belum dipilih"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="rounded-full text-xs font-bold">
                Periksa Kembali
              </Button>
              <Button
                type="button"
                disabled={submitting}
                onClick={executeSubmit}
                className="rounded-full bg-[#22B559] hover:bg-[#1C9E4C] text-white text-xs font-bold shadow-sm gap-1.5">
                <Check size={14} />
                <span>
                  {submitting
                    ? "Menyimpan..."
                    : isEditing
                      ? "Ya, Simpan Perubahan"
                      : "Ya, Data Sesuai & Kirim"}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </Wrapper>
  );
}
