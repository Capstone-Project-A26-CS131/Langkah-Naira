import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import DeleteStudentModal from "../../../components/common/DeleteStudentModal";
import { getFriendlyApiError } from "../../../lib/apiError";
import { initialForm } from "../../../data/appData";
import RegistrationPage from "../../registration/pages/RegistrationPage";
import SchedulePage from "../../booking/pages/SchedulePage";
import ParentPortalHeader from "../components/ParentPortalHeader";
import StudentStatusSection from "../components/StudentStatusSection";
import { PARENT_PORTAL_TABS } from "../data/parentPortalData";

export default function ParentPortalPage({
  user,
  form,
  setForm,
  onNavigate,
  activeTab = "status",
  onTabChange,
}) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [editingLoadingId, setEditingLoadingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [actionNotice, setActionNotice] = useState("");

  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";

  const fetchMyStudents = useCallback(async () => {
    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");
    if (!token) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setFetchError("");

    try {
      const response = await axios.get(`${apiUrl}/api/students/my-students`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setStudents(response.data?.data || []);
    } catch (error) {
      setFetchError(
        getFriendlyApiError(
          error,
          "Tidak dapat memuat daftar anak saat ini. Silakan coba lagi.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    if (activeTab === "status") {
      fetchMyStudents();
    }
  }, [activeTab, fetchMyStudents]);

  const switchTab = (nextTab) => {
    if (nextTab !== "register") {
      setEditingStudentId(null);
    }
    onTabChange?.(nextTab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startNewRegistration = () => {
    setEditingStudentId(null);
    setForm(initialForm);
    onTabChange?.("register");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEditChild = async (child) => {
    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");
    if (!token) return;

    setEditingLoadingId(child.id);
    setFetchError("");
    try {
      const response = await axios.get(`${apiUrl}/api/students/${child.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const detail = response.data?.data;
      if (!detail) return;

      const normalizedBirthDate = detail.birth_date
        ? String(detail.birth_date).slice(0, 10)
        : "";

      setForm({
        ...initialForm,
        ...detail,
        birth_date: normalizedBirthDate,
        photo_url: detail.photo_url || "",
        nickname: detail.nickname || "",
        religion: detail.religion || "",
        religion_other: detail.religion_other || "",
        birth_place: detail.birth_place || "",
        living_with: detail.living_with || "",
        living_with_other: detail.living_with_other || "",
        hobbies: Array.isArray(detail.hobbies) ? detail.hobbies : [],
        hobbies_other: detail.hobbies_other || "",
        sibling_older: detail.sibling_older ?? 0,
        sibling_younger: detail.sibling_younger ?? 0,
        blood_type: detail.blood_type || "",
        health_aids: Array.isArray(detail.health_aids) ? detail.health_aids : [],
        health_aids_other: detail.health_aids_other || "",
        health_notes: Array.isArray(detail.health_notes) ? detail.health_notes : [],
        health_notes_other: detail.health_notes_other || "",
        is_allergic: Boolean(detail.is_allergic),
        allergy_detail: detail.allergy_detail || "",
        ever_hospitalized: Boolean(detail.ever_hospitalized),
        hospitalized_detail: detail.hospitalized_detail || "",
        is_special_needs: Boolean(detail.is_special_needs),
        special_needs_diagnosis: detail.special_needs_diagnosis || "",
        birth_history: detail.birth_history || "",
        birth_history_other: detail.birth_history_other || "",
        height_cm: detail.height_cm ?? "",
        weight_kg: detail.weight_kg ?? "",
        emergency_contact_1_phone: detail.emergency_contact_1_phone || "",
        emergency_contact_1_relation: detail.emergency_contact_1_relation || "",
        emergency_contact_2_phone: detail.emergency_contact_2_phone || "",
        emergency_contact_2_relation: detail.emergency_contact_2_relation || "",
        emergency_contact_3_phone: detail.emergency_contact_3_phone || "",
        emergency_contact_3_relation: detail.emergency_contact_3_relation || "",
        personality_traits: Array.isArray(detail.personality_traits)
          ? detail.personality_traits
          : [],
        personality_other: detail.personality_other || "",
        emotional_expressions: Array.isArray(detail.emotional_expressions)
          ? detail.emotional_expressions
          : [],
        emotional_other: detail.emotional_other || "",
        social_frequency: detail.social_frequency || "",
        tv_hours_per_day: detail.tv_hours_per_day || "",
        gadget_hours_per_day: detail.gadget_hours_per_day || "",
        other_habits: detail.other_habits || "",
        independence_eating: detail.independence_eating || "",
        independence_toilet: detail.independence_toilet || "",
        independence_wakeup: detail.independence_wakeup || "",
        independence_dressing: detail.independence_dressing || "",
        independence_school_prep: detail.independence_school_prep || "",
        independence_belongings: detail.independence_belongings || "",
        family_activities: Array.isArray(detail.family_activities)
          ? detail.family_activities
          : [],
        family_activities_other: detail.family_activities_other || "",
        preferred_schedule: detail.preferred_schedule || "",
      });
      setEditingStudentId(child.id);
      onTabChange?.("register");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setFetchError(
        getFriendlyApiError(
          error,
          "Gagal memuat detail formulir siswa untuk diedit.",
        ),
      );
    } finally {
      setEditingLoadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");
    if (!token) return;

    setDeleting(true);
    setDeleteError("");
    try {
      await axios.delete(`${apiUrl}/api/students/${deleteTarget.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const deletedName = deleteTarget.full_name;
      setDeleteTarget(null);
      setActionNotice(`Pengajuan siswa ${deletedName} berhasil dihapus.`);
      await fetchMyStudents();
    } catch (error) {
      setDeleteError(
        getFriendlyApiError(error, "Gagal menghapus pengajuan siswa."),
      );
    } finally {
      setDeleting(false);
    }
  };

  const handlePortalNavigate = (target) => {
    if (target === "dashboard" || target === "portal" || target === "status") {
      switchTab("status");
      return;
    }
    if (target === "register" || target === "schedule") {
      switchTab(target);
      return;
    }
    onNavigate(target);
  };

  return (
    <main className="subpage min-h-screen py-6 px-4 sm:px-6 relative">
      <div
        className="background-image-hero fixed inset-0 pointer-events-none z-0"
        aria-hidden="true"
      />
      <div className="relative z-10 mx-auto w-[min(1120px,100%)] space-y-6">
        <ParentPortalHeader
          userName={user?.name}
          tabs={PARENT_PORTAL_TABS}
          activeTab={activeTab}
          onSelectTab={switchTab}
          onBackHome={() => onNavigate("home")}
          onAddChild={startNewRegistration}
        />

        {activeTab === "register" ? (
          <RegistrationPage
            form={form}
            setForm={setForm}
            onNavigate={handlePortalNavigate}
            embedded
            editingStudentId={editingStudentId}
            onCancelEdit={() => {
              setEditingStudentId(null);
              setForm(initialForm);
              switchTab("status");
            }}
            onSaved={(savedStudent) => {
              setEditingStudentId(null);
              setForm(initialForm);
              setActionNotice(
                `Perubahan formulir ${savedStudent?.full_name || "siswa"} berhasil disimpan dan siap diverifikasi ulang.`,
              );
              switchTab("status");
              fetchMyStudents();
            }}
          />
        ) : activeTab === "schedule" ? (
          <SchedulePage
            form={form}
            onNavigate={handlePortalNavigate}
            embedded
            embeddedModalButtonLabel="Lihat Status Pendaftaran"
          />
        ) : (
          <StudentStatusSection
            students={students}
            loading={loading}
            fetchError={fetchError}
            actionNotice={actionNotice}
            onDismissNotice={() => setActionNotice("")}
            editingLoadingId={editingLoadingId}
            apiUrl={apiUrl}
            onRefresh={fetchMyStudents}
            onRegisterNew={startNewRegistration}
            onEditChild={handleEditChild}
            onDeleteChild={(child) => {
              setDeleteError("");
              setDeleteTarget(child);
            }}
            onSelectSchedule={(child) => {
              setForm((current) => ({
                ...current,
                student_id: child.id,
                full_name: child.full_name,
                photo_url: child.photo_url || "",
              }));
              switchTab("schedule");
            }}
          />
        )}
      </div>

      <DeleteStudentModal
        student={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
        description="Pengajuan yang masih menunggu verifikasi atau ditolak dapat dihapus dan didaftarkan kembali kapan saja."
      />
    </main>
  );
}
