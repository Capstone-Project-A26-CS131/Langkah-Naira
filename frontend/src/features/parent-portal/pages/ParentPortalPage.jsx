import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import DeleteStudentModal from "../../../components/common/DeleteStudentModal";
import { getFriendlyApiError } from "../../../lib/apiError";
import { initialForm } from "../../../data/appData";
import RegistrationPage from "../../registration/pages/RegistrationPage";
import SchedulePage from "../../booking/pages/SchedulePage";
import BookingHistoryList from "../../booking/components/BookingHistoryList";
import {
  getEffectiveBookingStatus,
  useBookings,
} from "../../booking/lib/bookingStorage";
import ChildDetailModal from "../components/ChildDetailModal";
import ParentPortalHeader from "../components/ParentPortalHeader";
import StudentStatusSection from "../components/StudentStatusSection";
import { PARENT_PORTAL_TABS } from "../data/parentPortalData";

export default function ParentPortalPage({
  user,
  form,
  setForm,
  onNavigate,
  activeTab = "students",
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
  const [detailStudentId, setDetailStudentId] = useState(null);
  const hasLoadedStudentsOnce = useRef(false);
  const hasAutoSelectedTab = useRef(false);
  const {
    bookings,
    loading: bookingsLoading,
    refreshing: bookingsRefreshing,
    refreshBookings,
    cancelBooking,
    error: bookingsError,
  } = useBookings({
    enabled:
      activeTab === "students" ||
      activeTab === "status" ||
      activeTab === "history",
  });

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
      hasLoadedStudentsOnce.current = true;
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
    if (
      !hasLoadedStudentsOnce.current &&
      (activeTab === "students" ||
        activeTab === "status" ||
        activeTab === "history")
    ) {
      fetchMyStudents();
    }
  }, [activeTab, fetchMyStudents]);

  // Listen for student list changes from RegistrationPage
  useEffect(() => {
    const handleStudentsUpdated = () => {
      if (
        activeTab === "students" ||
        activeTab === "status" ||
        activeTab === "history"
      ) {
        fetchMyStudents();
      }
    };
    window.addEventListener("ln:students-updated", handleStudentsUpdated);
    return () => window.removeEventListener("ln:students-updated", handleStudentsUpdated);
  }, [activeTab, fetchMyStudents]);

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

  const myBookings = useMemo(() => {
    const studentIds = new Set(students.map((s) => s.id));
    return bookings.filter((b) => studentIds.has(b.student_id));
  }, [bookings, students]);

  const tabCounts = useMemo(
    () => ({
      students: registeredStudents.length,
      status: pendingSubmissions.length,
      history: myBookings.filter((b) => getEffectiveBookingStatus(b) === "booked").length,
    }),
    [registeredStudents.length, pendingSubmissions.length, myBookings],
  );

  const visibleTabs = useMemo(
    () =>
      PARENT_PORTAL_TABS.filter(
        (tab) => tab.id !== "status" || pendingSubmissions.length > 0,
      ),
    [pendingSubmissions.length],
  );

  useEffect(() => {
    if (loading || !hasLoadedStudentsOnce.current) return;
    if (!hasAutoSelectedTab.current) {
      hasAutoSelectedTab.current = true;
      if (
        activeTab === "students" &&
        registeredStudents.length === 0 &&
        pendingSubmissions.length > 0
      ) {
        onTabChange?.("status");
        return;
      }
    }
    if (activeTab === "status" && pendingSubmissions.length === 0) {
      onTabChange?.("students");
    }
  }, [
    loading,
    activeTab,
    registeredStudents.length,
    pendingSubmissions.length,
    onTabChange,
  ]);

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
        ...Object.fromEntries(
          Object.entries(detail).map(([k, v]) => [k, v ?? initialForm[k]])
        ),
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
    if (target === "dashboard" || target === "portal") {
      switchTab("students");
      return;
    }
    if (
      target === "students" ||
      target === "status" ||
      target === "history" ||
      target === "register" ||
      target === "schedule"
    ) {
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
          tabs={visibleTabs}
          activeTab={activeTab}
          tabCounts={tabCounts}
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
            embeddedBackLabel={
              editingStudentId
                ? "Kembali ke Status Pendaftaran"
                : "Kembali ke Data Siswa"
            }
            editingStudentId={editingStudentId}
            onCancelEdit={() => {
              const targetTab = editingStudentId ? "status" : "students";
              setEditingStudentId(null);
              setForm(initialForm);
              switchTab(targetTab);
            }}
            onSaved={(savedStudent) => {
              const wasEditing = Boolean(editingStudentId);
              setEditingStudentId(null);
              setForm(initialForm);
              setActionNotice(
                wasEditing
                  ? `Perubahan formulir ${savedStudent?.full_name || "siswa"} berhasil disimpan dan siap diverifikasi ulang.`
                  : `Pendaftaran ${savedStudent?.full_name || "siswa"} berhasil dikirim dan menunggu verifikasi admin.`,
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
            hideHistory
            embeddedBackLabel="Kembali ke Data Siswa"
            embeddedBackTarget="students"
            embeddedModalButtonLabel="Lihat Riwayat Jadwal"
            embeddedModalTarget="history"
          />
        ) : activeTab === "history" ? (
          <>
            <BookingHistoryList
              bookings={myBookings}
              loading={bookingsLoading || (!hasLoadedStudentsOnce.current && loading)}
              refreshing={bookingsRefreshing}
              onRefresh={() => refreshBookings({ force: true })}
              title="Riwayat Jadwal Terapi"
              subtitle="Daftar sesi booking yang tersimpan di server."
              emptyText="Belum ada jadwal terapi yang dibooking untuk siswa terdaftar Anda."
              showStatusFilter
              onCancelBooking={(bookingId) => cancelBooking(bookingId)}
              actionSlot={
                <div className="flex flex-wrap items-center gap-2">
                  {registeredStudents.length > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        if (registeredStudents.length === 1) {
                          const onlyChild = registeredStudents[0];
                          setForm((current) => ({
                            ...current,
                            student_id: onlyChild.id,
                            full_name: onlyChild.full_name,
                            photo_url: onlyChild.photo_url || "",
                          }));
                          switchTab("schedule");
                          return;
                        }
                        switchTab("students");
                      }}
                      className="h-7 rounded-full bg-[#524480] hover:bg-[#3E3263] px-3 text-[11px] font-bold text-white gap-1.5"
                    >
                      <CalendarDays size={12} />
                      <span>Booking Jadwal</span>
                    </Button>
                  )}
                </div>
              }
            />
            {bookingsError && (
              <p className="mt-3 text-xs font-semibold text-red-600" role="alert">
                {bookingsError}
              </p>
            )}
          </>
        ) : (
          <StudentStatusSection
            mode={activeTab === "status" ? "status" : "students"}
            students={students}
            loading={loading}
            fetchError={fetchError}
            actionNotice={actionNotice}
            onDismissNotice={() => setActionNotice("")}
            editingLoadingId={editingLoadingId}
            apiUrl={apiUrl}
            onRefresh={fetchMyStudents}
            onRegisterNew={startNewRegistration}
            onGoToStatus={() => switchTab("status")}
            onViewDetail={(child) => setDetailStudentId(child.id)}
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

      <ChildDetailModal
        studentId={detailStudentId}
        apiUrl={apiUrl}
        onClose={() => setDetailStudentId(null)}
        onEdit={handleEditChild}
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
