import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import axios from "axios";
import {
  Activity,
  BarChart3,
  CalendarDays,
  FileText,
  HeartHandshake,
  History,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import DeleteStudentModal from "../../../components/common/DeleteStudentModal";
import LogoutConfirmModal from "../../../components/common/LogoutConfirmModal";
import { getFriendlyApiError } from "../../../lib/apiError";
import { initialForm } from "../../../data/appData";
import BookingHistoryList from "../../booking/components/BookingHistoryList";
import { useBookings } from "../../booking/lib/bookingStorage";
import { useEmployees } from "../lib/employeeStorage";
import AdminSidebar from "../components/AdminSidebar";
import AdminTopbar from "../components/AdminTopbar";
import AttendanceCalendarCard from "../components/AttendanceCalendarCard";
import ActivitiesFeedCard from "../components/ActivitiesFeedCard";
import TopStudentsCard from "../components/TopStudentsCard";
import StudentTableSection from "../components/StudentTableSection";
import { dashboardStats } from "../data/dashboardData";
import { API_URL, getAuthConfig } from "../../../lib/backendApi";

const RegistrationPage = lazy(
  () => import("../../registration/pages/RegistrationPage"),
);
const SchedulePage = lazy(() => import("../../booking/pages/SchedulePage"));
const StudentVerifyModal = lazy(
  () => import("../components/StudentVerifyModal"),
);
const AccountManagementSection = lazy(
  () => import("../components/AccountManagementSection"),
);
const TherapistsQuotaSection = lazy(
  () => import("../components/TherapistsQuotaSection"),
);
const StreamlitDashboardSection = lazy(
  () => import("../components/StreamlitDashboardSection"),
);
const BackendAnalyticsSection = lazy(
  () => import("../components/BackendAnalyticsSection"),
);

import logoImage from "../../../assets/images/logo-naira-kencana.webp";

export default function DashboardPage({ form, setForm, onNavigate, onLogout }) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const SIDEBAR_STATE_KEY = "langkah_naira_admin_desktop_sidebar_v1";
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_STATE_KEY);
      return stored !== null ? JSON.parse(stored) : true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SIDEBAR_STATE_KEY,
        JSON.stringify(desktopSidebarOpen),
      );
    } catch {
      // ignore
    }
  }, [desktopSidebarOpen]);
  const ADMIN_TAB_STORAGE_KEY = "langkah_naira_admin_active_tab_v1";
  const [activeTab, setActiveTab] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_TAB_STORAGE_KEY) || "overview";
    } catch {
      return "overview";
    }
  });
  const [activeNavId, setActiveNavId] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_TAB_STORAGE_KEY) || "overview";
    } catch {
      return "overview";
    }
  });
  const [localForm, setLocalForm] = useState(initialForm);

  useEffect(() => {
    try {
      localStorage.setItem(ADMIN_TAB_STORAGE_KEY, activeTab);
      // Sinkronisasi URL dengan tab yang aktif
      const newHash = `#/dashboard?tab=${activeTab}`;
      if (window.location.hash !== newHash) {
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${newHash}`);
      }
    } catch {
      // ignore
    }
  }, [activeTab]);

  const [apiStudents, setApiStudents] = useState([]);
  const [studentsMeta, setStudentsMeta] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
  });
  const [kpiTotals, setKpiTotals] = useState({
    totalStudents: 0,
    pendingVerify: 0,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState("");
  const [verifyTargetId, setVerifyTargetId] = useState(null);
  const [verifyNotice, setVerifyNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const {
    bookings,
    activeBookings,
    loading: bookingsLoading,
    refreshing: bookingsRefreshing,
    refreshBookings,
    cancelBooking,
    completeBooking,
    error: bookingsError,
  } = useBookings({
    enabled: activeTab === "bookingHistory" || activeTab === "schedule",
  });
  const {
    employees,
    teachingEmployees,
    updateEmployee,
    deleteEmployee,
    refreshEmployees,
    error: employeesError,
  } = useEmployees();
  const adminIdentity = useMemo(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("user") || "null");
      const name = parsed?.name?.trim() || "Admin Naira";
      const email = parsed?.email?.trim() || "admin@lknaira.id";
      const words = name.split(/\s+/).filter(Boolean);
      const initials =
        words.length >= 2
          ? `${words[0][0]}${words[1][0]}`.toUpperCase()
          : name.slice(0, 2).toUpperCase();
      return { name, email, initials };
    } catch {
      return { name: "Admin Naira", email: "admin@lknaira.id", initials: "AN" };
    }
  }, []);
  const pendingReadStorageKey = `langkah-naira:admin-pending-read:${adminIdentity.email.toLowerCase()}`;
  const [lastSeenPendingCount, setLastSeenPendingCount] = useState(() => {
    const storedCount = Number(localStorage.getItem(pendingReadStorageKey));
    return Number.isFinite(storedCount) && storedCount > 0 ? storedCount : 0;
  });

  const activeForm = form ?? localForm;
  const updateForm = setForm ?? setLocalForm;
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";

  useEffect(() => {
    localStorage.setItem(pendingReadStorageKey, String(lastSeenPendingCount));
  }, [pendingReadStorageKey, lastSeenPendingCount]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setDebouncedQuery("");
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const hasLoadedKpiRef = useRef(false);
  const fetchStudents = useCallback(
    async ({ refreshKpi = true } = {}) => {
      const token =
        localStorage.getItem("token") || localStorage.getItem("parent_token");
      if (!token) {
        setApiStudents([]);
        setStudentsMeta({ page: 1, total: 0, totalPages: 1 });
        setKpiTotals({ totalStudents: 0, pendingVerify: 0 });
        setStudentsError("Silakan masuk untuk memuat data siswa dari server.");
        return;
      }

      setStudentsLoading(true);
      setStudentsError("");
      try {
        const params = { page: currentPage, limit: 8 };
        if (selectedFilter !== "all") params.status = selectedFilter;
        if (debouncedQuery) params.search = debouncedQuery;

        const isUnfilteredAll = selectedFilter === "all" && !debouncedQuery;
        const isUnfilteredPending =
          selectedFilter === "pending_verification" && !debouncedQuery;
        const needTotalRequest = refreshKpi && !isUnfilteredAll;
        const needPendingRequest = refreshKpi && !isUnfilteredPending;

        const [listRes, totalRes, pendingRes] = await Promise.all([
          axios.get(`${apiUrl}/api/students`, {
            params,
            headers: { Authorization: `Bearer ${token}` },
          }),
          needTotalRequest
            ? axios.get(`${apiUrl}/api/students`, {
                params: { page: 1, limit: 1 },
                headers: { Authorization: `Bearer ${token}` },
              })
            : Promise.resolve(null),
          needPendingRequest
            ? axios.get(`${apiUrl}/api/students`, {
                params: { page: 1, limit: 1, status: "pending_verification" },
                headers: { Authorization: `Bearer ${token}` },
              })
            : Promise.resolve(null),
        ]);

        const studentRows = listRes.data?.data;
        if (!Array.isArray(studentRows)) {
          throw new Error("Respons daftar siswa dari server tidak valid.");
        }

        const listMeta = listRes.data?.pagination ||
          listRes.data?.meta || { page: currentPage, total: 0, totalPages: 1 };

        setApiStudents(studentRows);
        setStudentsMeta(listMeta);

        if (refreshKpi) {
          const nextTotalStudents = isUnfilteredAll
            ? Number(listMeta.total ?? 0)
            : Number(
                totalRes?.data?.pagination?.total ??
                  totalRes?.data?.meta?.total ??
                  0,
              );
          const pendingVerifyTotal = isUnfilteredPending
            ? Number(listMeta.total ?? 0)
            : Number(
                pendingRes?.data?.pagination?.total ??
                  pendingRes?.data?.meta?.total ??
                  0,
              );
          if (!Number.isFinite(pendingVerifyTotal) || pendingVerifyTotal < 0) {
            throw new Error(
              "Jumlah pendaftaran menunggu verifikasi tidak valid.",
            );
          }
          hasLoadedKpiRef.current = true;
          setKpiTotals({
            totalStudents: Number.isFinite(nextTotalStudents)
              ? nextTotalStudents
              : 0,
            pendingVerify: pendingVerifyTotal,
          });
          setLastSeenPendingCount((lastSeenCount) =>
            Math.min(lastSeenCount, pendingVerifyTotal),
          );
        }
      } catch (requestError) {
        setApiStudents([]);
        setStudentsMeta({ page: currentPage, total: 0, totalPages: 1 });
        if (refreshKpi) {
          setKpiTotals({ totalStudents: 0, pendingVerify: 0 });
        }
        setStudentsError(
          getFriendlyApiError(requestError, "Gagal memuat data siswa."),
        );
      } finally {
        setStudentsLoading(false);
      }
    },
    [apiUrl, currentPage, selectedFilter, debouncedQuery],
  );

  useEffect(() => {
    if (activeTab === "overview" || activeTab === "students") {
      fetchStudents({ refreshKpi: !hasLoadedKpiRef.current });
    }
  }, [activeTab, fetchStudents]);

  const displayedStudents = useMemo(() => {
    return apiStudents.map((s) => {
      return {
        ...s,
        registeredLabel: s.parent_name
          ? `Wali: ${s.parent_name}`
          : s.created_at
            ? `Terdaftar ${new Date(s.created_at).toLocaleDateString("id-ID")}`
            : "Tanggal pendaftaran tidak tersedia",
        diagnosis:
          s.diagnosis ||
          s.nickname ||
          (s.gender === "P" ? "Perempuan" : "Laki-laki"),
        therapist: s.parent_phone || s.parent_email || "-",
        date: s.preferred_schedule
          ? `Sesi ${s.preferred_schedule}`
          : "Belum dipilih",
        time: "",
      };
    });
  }, [apiStudents]);

  const resolvedStats = useMemo(() => {
    return dashboardStats.map((stat) => {
      if (stat.id === "students") {
        return { ...stat, value: String(kpiTotals.totalStudents) };
      }
      if (stat.id === "pending") {
        return { ...stat, value: String(kpiTotals.pendingVerify) };
      }
      if (stat.id === "sessions") {
        return { ...stat, value: String(activeBookings.length) };
      }
      if (stat.id === "therapists") {
        return { ...stat, value: String(teachingEmployees.length) };
      }
      return stat;
    });
  }, [kpiTotals, activeBookings, teachingEmployees.length]);

  const resolvedEmployees = useMemo(
    () =>
      employees
        .map((emp) => {
          if (!emp.canTeach) return emp;
          const addedCount = activeBookings.filter(
            (booking) => booking.therapist_id === emp.id,
          ).length;
          const usedSlots = Math.min(emp.maxSlots, addedCount);
          return {
            ...emp,
            usedSlots,
            status: usedSlots >= emp.maxSlots ? "Penuh" : "Tersedia",
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees, activeBookings],
  );

  const resolvedActivities = useMemo(() => {
    const bookingActivities = bookings.slice(0, 5).map((booking) => ({
      id: `booking-${booking.id}`,
      title: `Booking Jadwal — ${booking.student_name}`,
      date: `${booking.day}, ${booking.short_label || booking.date} · ${booking.time}`,
      desc: `Sesi ${booking.service || "Terapi"} bersama ${booking.therapist} (${booking.room || "Ruang Terapi"}) · ${booking.id}.`,
    }));
    return bookingActivities;
  }, [bookings]);

  const resolvedProgramPerformance = useMemo(() => {
    const counts = bookings.reduce((result, booking) => {
      if (booking.status === "cancelled") return result;
      const service = booking.service || "Layanan lainnya";
      result[service] = (result[service] || 0) + 1;
      return result;
    }, {});
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
    const colors = [
      {
        dotColor: "bg-[#5B4B9A]",
        topColor: "#8B78C6",
        barColor: "#5B4B9A",
        sideColor: "#40336F",
      },
      {
        dotColor: "bg-[#22B559]",
        topColor: "#65D88C",
        barColor: "#22B559",
        sideColor: "#17833E",
      },
      {
        dotColor: "bg-[#0077B6]",
        topColor: "#4BB5EB",
        barColor: "#0077B6",
        sideColor: "#005783",
      },
      {
        dotColor: "bg-[#EE726F]",
        topColor: "#F5A09E",
        barColor: "#EE726F",
        sideColor: "#B64C49",
      },
    ];

    return Object.entries(counts)
      .sort(([, first], [, second]) => second - first)
      .map(([label, count], index) => ({
        label,
        sublabel: `${count} booking`,
        percent: total ? Number(((count / total) * 100).toFixed(1)) : 0,
        ...colors[index % colors.length],
      }));
  }, [bookings]);

  const resolvedTopStudents = useMemo(() => {
    const counts = bookings.reduce((result, booking) => {
      if (booking.status === "cancelled" || !booking.student_id) return result;
      const current = result[booking.student_id] || {
        id: booking.student_id,
        name: booking.student_name || "Siswa",
        count: 0,
      };
      current.count += 1;
      result[booking.student_id] = current;
      return result;
    }, {});
    const colors = [
      {
        cardBg: "bg-gradient-to-br from-[#5B4B9A] to-[#8673C4]",
        badgeBg: "bg-white/20",
      },
      {
        cardBg: "bg-gradient-to-br from-[#0077B6] to-[#32A5DD]",
        badgeBg: "bg-white/20",
      },
      {
        cardBg: "bg-gradient-to-br from-[#168A47] to-[#39B86C]",
        badgeBg: "bg-white/20",
      },
    ];

    return Object.values(counts)
      .sort((first, second) => second.count - first.count)
      .slice(0, 3)
      .map((student, index) => ({
        ...student,
        initials: student.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0])
          .join("")
          .toUpperCase(),
        detail: `ID ${student.id}`,
        score: `${student.count} sesi`,
        rank: `Top ${index + 1}`,
        ...colors[index],
      }));
  }, [bookings]);

  const filteredAdminBookings = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter((b) =>
      `${b.id} ${b.student_name} ${b.student_id} ${b.therapist} ${b.service}`
        .toLowerCase()
        .includes(q),
    );
  }, [bookings, debouncedQuery]);

  const navigation = [
    {
      id: "overview",
      label: "Dashboard",
      icon: <Activity size={16} />,
      tab: "overview",
    },
    {
      id: "register",
      label: "Pendaftaran Siswa Baru",
      icon: <FileText size={16} />,
      tab: "register",
    },
    {
      id: "schedule",
      label: "Jadwal Terapi",
      icon: <CalendarDays size={16} />,
      tab: "schedule",
    },
    {
      id: "bookingHistory",
      label: "Riwayat Booking",
      icon: <History size={16} />,
      tab: "bookingHistory",
    },
    {
      id: "students",
      label: "Data Siswa ABK",
      icon: <Users size={16} />,
      tab: "students",
    },
    {
      id: "therapists",
      label: "Daftar Karyawan",
      icon: <HeartHandshake size={16} />,
      tab: "therapists",
    },
    {
      id: "accounts",
      label: "Manajemen Akun",
      icon: <UserPlus size={16} />,
      tab: "accounts",
    },
    {
      id: "dsAnalytics",
      label: "Laporan & Analisis",
      icon: <BarChart3 size={16} />,
      tab: "dsAnalytics",
    },
  ];

  const handleMenuSelect = (item) => {
    setSidebarOpen(false);
    setActiveNavId(item.id);
    setActiveTab(item.tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEmbeddedNavigate = (target) => {
    if (target === "dashboard" || target === "overview") {
      setActiveTab("overview");
      setActiveNavId("overview");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (target === "history" || target === "bookingHistory") {
      setActiveTab("bookingHistory");
      setActiveNavId("bookingHistory");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (
      target === "register" ||
      target === "schedule" ||
      target === "students" ||
      target === "therapists" ||
      target === "accounts" ||
      target === "dsAnalytics"
    ) {
      setActiveTab(target);
      setActiveNavId(target);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    onNavigate(target);
  };

  const handleRequestLogout = () => {
    setSidebarOpen(false);
    setLogoutConfirmOpen(true);
  };

  const handleConfirmLogout = () => {
    setLogoutConfirmOpen(false);
    setSidebarOpen(false);
    localStorage.removeItem("token");
    localStorage.removeItem("parent_token");
    localStorage.removeItem("user");
    if (onLogout) {
      onLogout();
      return;
    }
    onNavigate("home");
  };

  const handleConfirmDeleteStudent = async () => {
    if (!deleteTarget) return;
    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");
    if (!token) return;

    setDeletingStudent(true);
    setDeleteError("");
    try {
      await axios.delete(`${apiUrl}/api/students/${deleteTarget.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const deletedName = deleteTarget.full_name;
      setDeleteTarget(null);
      setVerifyNotice(`Data siswa ${deletedName} berhasil dihapus.`);
      await fetchStudents({ refreshKpi: true });
    } catch (error) {
      setDeleteError(getFriendlyApiError(error, "Gagal menghapus data siswa."));
    } finally {
      setDeletingStudent(false);
    }
  };

  return (
    <main className="font-sans min-h-screen bg-[#F4F5FA] text-[#2D2258] flex relative">
      <div
        className="background-image-hero fixed inset-0 pointer-events-none z-0"
        aria-hidden="true"
      />

      <AdminSidebar
        logoSrc={logoImage}
        adminName={adminIdentity.name}
        adminEmail={adminIdentity.email}
        initials={adminIdentity.initials}
        navigation={navigation}
        activeNavId={activeNavId}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        desktopSidebarOpen={desktopSidebarOpen}
        setDesktopSidebarOpen={setDesktopSidebarOpen}
        onSelectMenu={handleMenuSelect}
        onLogout={handleRequestLogout}
      />

      <section
        className={`relative z-10 flex-1 flex flex-col min-w-0 min-h-screen ${
          desktopSidebarOpen ? "lg:ml-[240px]" : "lg:ml-[80px]"
        }`}>
        <AdminTopbar
          adminName={adminIdentity.name}
          sidebarOpen={sidebarOpen}
          onToggleMobileSidebar={() => setSidebarOpen((prev) => !prev)}
          query={query}
          onSearchChange={(nextQuery) => {
            setQuery(nextQuery);
            setCurrentPage(1);
            if (
              nextQuery.trim() &&
              activeTab !== "students" &&
              activeTab !== "therapists" &&
              activeTab !== "accounts" &&
              activeTab !== "bookingHistory"
            ) {
              setActiveTab("students");
              setActiveNavId("students");
            }
          }}
          onSearchSubmit={() => {
            setDebouncedQuery(query.trim());
            setCurrentPage(1);
            if (
              activeTab !== "students" &&
              activeTab !== "therapists" &&
              activeTab !== "accounts" &&
              activeTab !== "bookingHistory"
            ) {
              setActiveTab("students");
              setActiveNavId("students");
            }
          }}
          onQuickRegister={() => handleEmbeddedNavigate("register")}
          onQuickSchedule={() => handleEmbeddedNavigate("schedule")}
          unreadPendingStudentsCount={Math.max(
            0,
            Number(kpiTotals.pendingVerify) - lastSeenPendingCount,
          )}
          onOpenPendingStudents={() => {
            setLastSeenPendingCount(Number(kpiTotals.pendingVerify) || 0);
            setQuery("");
            setDebouncedQuery("");
            setSelectedFilter("pending_verification");
            setCurrentPage(1);
            setActiveTab("students");
            setActiveNavId("students");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />

        <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1320px] w-full mx-auto">
          <Suspense
            fallback={
              <div
                className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-[#EEF0F7] bg-white/80 text-xs font-semibold text-[#6E698A]"
                role="status"
                aria-live="polite">
                Memuat tampilan…
              </div>
            }>
            {activeTab === "register" ? (
              <RegistrationPage
                form={activeForm}
                setForm={updateForm}
                onNavigate={handleEmbeddedNavigate}
                embedded
                collapsible
              />
            ) : activeTab === "schedule" ? (
              <SchedulePage
                form={activeForm}
                onNavigate={handleEmbeddedNavigate}
                embedded
                hideHistory
                embeddedModalButtonLabel="Lihat Riwayat Booking"
                embeddedModalTarget="bookingHistory"
              />
            ) : activeTab === "bookingHistory" ? (
              <div className="space-y-5">
                <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#2D2258]">
                    Riwayat Booking Jadwal Terapi
                  </h1>
                  <p className="text-xs sm:text-sm text-[#7B7696] mt-1">
                    Pantau seluruh sesi terapi yang sudah dibooking, tandai sesi
                    yang selesai, atau batalkan jadwal aktif.
                  </p>
                </div>

                <BookingHistoryList
                  subtitle="Daftar sesi booking yang tersimpan di server."
                  bookings={filteredAdminBookings}
                  loading={bookingsLoading}
                  refreshing={bookingsRefreshing}
                  onRefresh={() => refreshBookings({ force: true })}
                  title="Daftar Semua Jadwal Terbooking"
                  emptyText={
                    debouncedQuery.trim()
                      ? `Tidak ada riwayat booking yang cocok dengan pencarian "${debouncedQuery.trim()}".`
                      : "Belum ada jadwal terapi yang dibooking."
                  }
                  showStatusFilter
                  onCancelBooking={(bookingId) => cancelBooking(bookingId)}
                  onCompleteBooking={(bookingId) => completeBooking(bookingId)}
                  teachingEmployees={teachingEmployees}
                  onUpdateBookingDetail={async (bookingId, data) => {
                    try {
                      await axios.patch(
                        `${API_URL}/api/bookings/${bookingId}/detail`,
                        data,
                        getAuthConfig(),
                      );
                      refreshBookings({ force: true });
                    } catch (error) {
                      throw new Error(
                        getFriendlyApiError(
                          error,
                          "Gagal mengubah detail booking.",
                        ),
                      );
                    }
                  }}
                  actionSlot={
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleEmbeddedNavigate("schedule")}
                        className="h-7 rounded-full bg-[#524480] hover:bg-[#3E3263] px-3 text-[11px] font-bold text-white gap-1.5">
                        <CalendarDays size={12} />
                        <span>Booking Baru</span>
                      </Button>
                    </div>
                  }
                />

                {bookingsError && (
                  <p
                    className="mt-3 text-xs font-semibold text-red-600"
                    role="alert">
                    {bookingsError}
                  </p>
                )}
              </div>
            ) : activeTab === "students" ? (
              <div className="space-y-5">
                <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#2D2258]">
                    Data Siswa ABK
                  </h1>
                  <p className="text-xs sm:text-sm text-[#7B7696] mt-1">
                    Kelola seluruh profil siswa berkebutuhan khusus, status
                    verifikasi pendaftaran, dan penugasan jadwal.
                  </p>
                </div>

                <StudentTableSection
                  students={displayedStudents}
                  meta={studentsMeta}
                  currentPage={currentPage}
                  onPageChange={setCurrentPage}
                  selectedFilter={selectedFilter}
                  onFilterChange={(nextFilter) => {
                    setSelectedFilter(nextFilter);
                    setCurrentPage(1);
                  }}
                  query={query}
                  loading={studentsLoading}
                  verifyNotice={verifyNotice}
                  onDismissNotice={() => setVerifyNotice("")}
                  onRefresh={() => fetchStudents({ refreshKpi: true })}
                  onAddRegistration={() => handleEmbeddedNavigate("register")}
                  onOpenVerify={(id) => setVerifyTargetId(id)}
                  onDeleteStudent={(student) => {
                    setDeleteError("");
                    setDeleteTarget(student);
                  }}
                  onOpenSchedule={(student) => {
                    updateForm((prev) => ({
                      ...prev,
                      student_id: student.id,
                      full_name: student.full_name,
                    }));
                    handleEmbeddedNavigate("schedule");
                  }}
                />
                {studentsError && (
                  <p
                    className="text-xs font-semibold text-red-600"
                    role="alert">
                    {studentsError}
                  </p>
                )}
              </div>
            ) : activeTab === "therapists" ? (
              <div className="space-y-5">
                <TherapistsQuotaSection
                  therapists={resolvedEmployees}
                  query={query}
                  error={employeesError}
                  onOpenSchedule={() => handleEmbeddedNavigate("schedule")}
                  onEditEmployee={(id, draft) =>
                    updateEmployee(id, draft, activeBookings)
                  }
                  onDeleteEmployee={(id) => deleteEmployee(id, activeBookings)}
                />
              </div>
            ) : activeTab === "accounts" ? (
              <AccountManagementSection onRefreshEmployees={refreshEmployees} />
            ) : activeTab === "dsAnalytics" ? (
              <StreamlitDashboardSection />
            ) : (
              <>
                {(studentsError || bookingsError || employeesError) && (
                  <div
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
                    role="alert">
                    {[studentsError, bookingsError, employeesError]
                      .filter(Boolean)
                      .join(" ")}
                  </div>
                )}
                {/* Migrasi Live Backend Analytics Section ke Dashboard */}
                <BackendAnalyticsSection />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-6 space-y-5">
                    <AttendanceCalendarCard
                      bookings={bookings}
                      onOpenSchedule={() => handleEmbeddedNavigate("schedule")}
                    />
                    <ActivitiesFeedCard
                      activities={resolvedActivities}
                      onViewAll={() => handleMenuSelect(navigation[3])}
                    />
                  </div>

                  <div className="lg:col-span-6 space-y-5">
                    <TopStudentsCard
                      students={resolvedTopStudents}
                      periodLabel="Semua booking"
                    />
                  </div>
                </div>
              </>
            )}
          </Suspense>
        </div>
      </section>

      {verifyTargetId && (
        <Suspense fallback={null}>
          <StudentVerifyModal
            studentId={verifyTargetId}
            onClose={() => setVerifyTargetId(null)}
            onVerified={(updated) => {
              setVerifyNotice(
                `Status ${updated?.full_name || "siswa"} berhasil diperbarui menjadi ${
                  updated?.status === "approved" ? "Disetujui" : "Ditolak"
                }.`,
              );
              fetchStudents({ refreshKpi: true });
            }}
          />
        </Suspense>
      )}

      <DeleteStudentModal
        student={deleteTarget}
        deleting={deletingStudent}
        error={deleteError}
        onClose={() => {
          if (!deletingStudent) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDeleteStudent}
        description="Data siswa yang dihapus tidak akan lagi tampil di daftar aktif."
      />

      <LogoutConfirmModal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
        userName={adminIdentity.name}
        userEmail={adminIdentity.email}
        roleLabel="Admin Naira"
        title="Keluar dari Admin Portal?"
        description="Pastikan seluruh perubahan atau verifikasi data siswa sudah tersimpan sebelum mengakhiri sesi admin."
      />
    </main>
  );
}
