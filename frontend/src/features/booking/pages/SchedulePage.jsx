import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import axios from "axios";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  LockKeyhole,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { resolvePhotoSrc } from "../../parent-portal/data/parentPortalData";
import { useEmployees } from "../../admin-dashboard/lib/employeeStorage";
import { getAuthConfig, getAuthToken, API_URL } from "../../../lib/backendApi";
import { getFriendlyApiError } from "../../../lib/apiError";
import BookingHistoryList from "../components/BookingHistoryList";
import {
  extractStartTime,
  formatWeekRangeLabel,
  getMonthMondays,
  getWeekDays,
  isSlotPast,
  useBookings,
} from "../lib/bookingStorage";

const normalizeApiTime = (time = "") =>
  String(time).slice(0, 5).replace(":", ".");

const ALLOWED_SERVICES = [
  "Terapi ABA",
  "Terapi Wicara",
  "Sensory Integration (SI)",
];

export default function SchedulePage({
  form,
  onNavigate,
  embedded = false,
  embeddedBackLabel = "",
  embeddedBackTarget = "dashboard",
  embeddedModalButtonLabel = "Kembali ke Dashboard",
  embeddedModalTarget = "dashboard",
  showAllBookingsDefault = false,
  hideHistory = false,
  canCompleteBookings = false,
}) {
  const apiUrl = API_URL;
  const usingApi = Boolean(getAuthToken());

  // Deteksi apakah pengguna yang login adalah Admin/Staf atau Orang Tua
  const isStaffUser = useMemo(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      return storedUser?.role === "admin" || storedUser?.role === "therapist";
    } catch {
      return false;
    }
  }, []);

  const isAdminUser = useMemo(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      return storedUser?.role === "admin";
    } catch {
      return false;
    }
  }, []);

  const [registeredStudents, setRegisteredStudents] = useState([]);
  const STORAGE_KEY_SELECTED_STUDENT =
    "langkah_naira_admin_selected_student_v1";
  const [selectedStudentId, setSelectedStudentId] = useState(() => {
    const fromForm = form?.student_id;
    if (fromForm) return fromForm;
    try {
      const stored = localStorage.getItem(STORAGE_KEY_SELECTED_STUDENT);
      return stored || "";
    } catch {
      return "";
    }
  });
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState("");
  const [weekOffset, setWeekOffset] = useState(0);

  const {
    teachingEmployees,
    loading: loadingTherapists,
    error: therapistError,
  } = useEmployees();
  const defaultTeacherName = teachingEmployees[0]?.name || "";
  const STORAGE_KEY_SELECTED_THERAPIST = "langkah_naira_selected_therapist_v1";
  const [therapistId, setTherapistId] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_SELECTED_THERAPIST) || "";
    } catch {
      return "";
    }
  });

  // Kelompokkan 3 layanan utama beserta daftar terapisnya
  const serviceOptions = useMemo(() => {
    const groups = new Map(
      ALLOWED_SERVICES.map((serviceName) => [serviceName, []]),
    );

    for (const therapist of teachingEmployees) {
      const category = String(therapist.specialty || "").trim();

      if (ALLOWED_SERVICES.includes(category)) {
        const list = groups.get(category);
        if (!list.some((item) => item.id === therapist.id)) {
          list.push(therapist);
        }
      }
    }

    return [...groups.entries()]
      .filter(([, therapists]) => therapists.length > 0)
      .map(([serviceName, therapists]) => ({
        serviceName,
        defaultTherapistId: therapists[0]?.id || "",
        therapists,
      }));
  }, [teachingEmployees]);

  // Terapis yang aktif saat ini — tidak filter specialty, karena terapis universal bisa handle semua layanan
  const activeTherapist = useMemo(() => {
    const found = teachingEmployees.find((item) => item.id === therapistId);
    return found || serviceOptions[0]?.therapists?.[0] || teachingEmployees[0];
  }, [teachingEmployees, therapistId, serviceOptions]);

  const resolvedTherapistName = activeTherapist?.name || defaultTeacherName;

  // Jenis layanan aktif — dikontrol oleh dropdown layanan (bukan derived dari terapis)
  const [selectedService, setSelectedService] = useState(() => {
    // Inisialisasi dari form atau localStorage atau layanan pertama yang tersedia
    if (form?.service_type && ALLOWED_SERVICES.includes(form.service_type)) {
      return form.service_type;
    }
    try {
      const stored = localStorage.getItem("langkah_naira_selected_service_v1");
      if (stored && ALLOWED_SERVICES.includes(stored)) return stored;
    } catch {
      // ignore
    }
    return serviceOptions[0]?.serviceName || ALLOWED_SERVICES[0] || "";
  });

  // Persist selectedService ke localStorage
  useEffect(() => {
    if (selectedService) {
      try {
        localStorage.setItem(
          "langkah_naira_selected_service_v1",
          selectedService,
        );
      } catch {
        // ignore
      }
    }
  }, [selectedService]);

  // Daftar terapis khusus untuk jenis layanan yang sedang dipilih (ditampilkan khusus untuk Admin)
  const therapistsForSelectedService = useMemo(() => {
    const matchedGroup = serviceOptions.find(
      (opt) => opt.serviceName === selectedService,
    );
    return matchedGroup?.therapists || [];
  }, [serviceOptions, selectedService]);

  const isMondayOnlyService = useMemo(() => {
    const normalized = String(selectedService || "").toLowerCase();
    return normalized.includes("aba") || normalized.includes("wicara");
  }, [selectedService]);

  const weekDays = useMemo(() => {
    if (isMondayOnlyService) {
      return getMonthMondays(weekOffset);
    }
    return getWeekDays(weekOffset, selectedService);
  }, [weekOffset, selectedService, isMondayOnlyService]);

  const [serverSlots, setServerSlots] = useState([]);
  const [ensureSlotsLoading, setEnsureSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const slotsRequestIdRef = useRef(0);
  const ensuredWeeksRef = useRef(new Set());
  const {
    bookings,
    loading: bookingsLoading,
    refreshing: bookingsRefreshing,
    refreshBookings,
    addBooking,
    cancelBooking,
    completeBooking,
    error: bookingsError,
  } = useBookings({ enabled: !hideHistory, autoFetch: !hideHistory });

  const [selected, setSelected] = useState(() => ({
    ...(getWeekDays(0, selectedService)[0] || {}),
    time: "",
    slotId: "",
  }));
  const [confirmed, setConfirmed] = useState(false);
  const [lastConfirmedBooking, setLastConfirmedBooking] = useState(null);
  const [bookingError, setBookingError] = useState("");
  const [historyScope, setHistoryScope] = useState(
    showAllBookingsDefault ? "all" : "student",
  );
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Sinkronkan pilihan hari saat berganti layanan
  useEffect(() => {
    if (weekDays.length === 0) return;
    setSelected((prev) => {
      const stillValidDay = weekDays.some((d) => d.isoDate === prev.isoDate);
      if (stillValidDay) return prev;
      return { ...weekDays[0], time: "", slotId: "" };
    });
  }, [weekDays]);

  useEffect(() => {
    if (activeTherapist?.id && activeTherapist.id !== therapistId) {
      setTherapistId(activeTherapist.id);
    }
  }, [activeTherapist, therapistId]);

  useEffect(() => {
    if (therapistId) {
      try {
        localStorage.setItem(STORAGE_KEY_SELECTED_THERAPIST, therapistId);
      } catch {
        // ignore
      }
    }
  }, [therapistId]);

  useEffect(() => {
    if (form?.student_id) {
      setSelectedStudentId(form.student_id);
    }
  }, [form?.student_id]);

  // Persist selectedStudentId to localStorage for admin (survives reload)
  useEffect(() => {
    if (selectedStudentId) {
      try {
        localStorage.setItem(STORAGE_KEY_SELECTED_STUDENT, selectedStudentId);
      } catch {
        // ignore
      }
    }
  }, [selectedStudentId]);

  useEffect(() => {
    let cancelled = false;

    const fetchRegisteredStudents = async () => {
      const token =
        localStorage.getItem("token") || localStorage.getItem("parent_token");
      if (!token) {
        setRegisteredStudents([]);
        setStudentsError("Silakan masuk untuk memuat siswa dari server.");
        return;
      }

      setLoadingStudents(true);
      try {
        const res = isStaffUser
          ? await axios.get(`${apiUrl}/api/students`, {
              params: { page: 1, limit: 50, status: "approved" },
              headers: { Authorization: `Bearer ${token}` },
            })
          : await axios.get(`${apiUrl}/api/students/my-students`, {
              headers: { Authorization: `Bearer ${token}` },
            });

        if (cancelled) return;
        const rows = res.data?.data;
        if (!Array.isArray(rows)) {
          throw new Error("Respons daftar siswa dari server tidak valid.");
        }
        const approvedOnly = rows.filter(
          (s) => s.status === "approved" || s.status === "active",
        );
        setRegisteredStudents(approvedOnly);
        setStudentsError("");

        if (approvedOnly.length > 0) {
          setSelectedStudentId((prev) => {
            if (prev && approvedOnly.some((s) => s.id === prev)) return prev;
            if (
              form?.student_id &&
              approvedOnly.some((s) => s.id === form.student_id)
            ) {
              return form.student_id;
            }
            try {
              const stored = localStorage.getItem(STORAGE_KEY_SELECTED_STUDENT);
              if (stored && approvedOnly.some((s) => s.id === stored)) {
                return stored;
              }
            } catch {
              // ignore
            }
            return approvedOnly[0].id;
          });
        }
      } catch (requestError) {
        if (!cancelled) {
          setRegisteredStudents([]);
          setStudentsError(
            getFriendlyApiError(requestError, "Gagal memuat data siswa."),
          );
        }
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    };

    fetchRegisteredStudents();
    return () => {
      cancelled = true;
    };
  }, [apiUrl, form?.student_id, usingApi, isStaffUser]);

  const activeStudent = useMemo(() => {
    const matched = registeredStudents.find((s) => s.id === selectedStudentId);
    if (matched) return matched;
    return {
      id: "",
      full_name: "Belum ada siswa terdaftar",
      photo_url: "",
      preferred_schedule: "",
    };
  }, [registeredStudents, selectedStudentId]);

  const activePhotoSrc = resolvePhotoSrc(activeStudent.photo_url, apiUrl);
  const activeStudentName = activeStudent.full_name;
  const selectedWeekday = selected.isoDate
    ? new Date(`${selected.isoDate}T00:00:00.000Z`).getUTCDay()
    : -1;
  const activeServiceSchedule = activeTherapist?.serviceSchedules?.find(
    (schedule) => schedule.dayOfWeek === selectedWeekday,
  );
  const hasServiceSchedules = Boolean(
    activeTherapist?.serviceSchedules?.length,
  );
  const activeService = selectedService || activeTherapist?.specialty || "—";
  const activeRoom =
    activeServiceSchedule?.room ||
    (hasServiceSchedules ? "—" : activeTherapist?.room || "—");

  const sessionDurationLabel = useMemo(() => {
    const normalized = String(selectedService || "").toLowerCase();
    if (normalized.includes("wicara")) return "40 menit";
    if (normalized.includes("aba") || normalized.includes("sensory"))
      return "45 menit";
    return "60 menit";
  }, [selectedService]);

  const selectedStartTime = extractStartTime(selected.time);
  const selectedServerSlot = serverSlots.find(
    (slot) =>
      slot.id === selected.slotId &&
      String(slot.slot_date).slice(0, 10) === selected.isoDate &&
      slot.therapist_id === activeTherapist?.id &&
      normalizeApiTime(slot.start_time) === selectedStartTime,
  );
  const isSelectedAvailable = Boolean(
    selectedServerSlot &&
    selectedServerSlot.status === "available" &&
    Number(selectedServerSlot.remaining_quota) > 0 &&
    !isSlotPast(selected.isoDate, selectedStartTime),
  );

  const fetchTherapistSlots = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++slotsRequestIdRef.current;
      if (!usingApi || !activeTherapist?.id || weekDays.length === 0) {
        setServerSlots([]);
        return;
      }

      if (!silent) {
        setEnsureSlotsLoading(true);
        setServerSlots([]);
      }
      setSlotsError("");
      try {
        const startDate = weekDays[0]?.isoDate;
        const endDate = weekDays[weekDays.length - 1]?.isoDate;
        const weekKey = `${activeTherapist.id}|${startDate}|${endDate}|${isMondayOnlyService}|${selectedService}`;

        if (!ensuredWeeksRef.current.has(weekKey)) {
          if (isMondayOnlyService) {
            await Promise.all(
              weekDays.map((monday) =>
                axios.post(
                  `${apiUrl}/api/therapists/${activeTherapist.id}/ensure-week-slots`,
                  { start_date: monday.isoDate, end_date: monday.isoDate },
                  getAuthConfig(),
                ),
              ),
            );
          } else {
            await axios.post(
              `${apiUrl}/api/therapists/${activeTherapist.id}/ensure-week-slots`,
              { start_date: startDate, end_date: endDate },
              getAuthConfig(),
            );
          }
          if (slotsRequestIdRef.current !== requestId) return;
          ensuredWeeksRef.current.add(weekKey);
        }

        const slotsResponse = await axios.get(
          `${apiUrl}/api/therapists/slots`,
          {
            ...getAuthConfig(),
            params: {
              therapist_id: activeTherapist.id,
              start_date: startDate,
              end_date: endDate,
              service_type: selectedService,
            },
          },
        );
        if (slotsRequestIdRef.current !== requestId) return;

        const rows = Array.isArray(slotsResponse.data?.data)
          ? slotsResponse.data.data
          : [];
        setServerSlots(rows);
        setSelected((current) => {
          const stillAvailable = rows.find(
            (slot) =>
              slot.id === current.slotId &&
              slot.status === "available" &&
              Number(slot.remaining_quota) > 0,
          );
          if (stillAvailable) return current;

          const firstAvailable = rows.find(
            (slot) =>
              slot.status === "available" &&
              Number(slot.remaining_quota) > 0 &&
              !isSlotPast(
                String(slot.slot_date).slice(0, 10),
                normalizeApiTime(slot.start_time),
              ),
          );
          if (!firstAvailable) {
            return {
              ...(weekDays[0] || {}),
              time: "",
              slotId: "",
            };
          }
          const date = weekDays.find(
            (item) =>
              item.isoDate === String(firstAvailable.slot_date).slice(0, 10),
          );
          const start = normalizeApiTime(firstAvailable.start_time);
          const end = normalizeApiTime(firstAvailable.end_time);
          return {
            ...date,
            time: `${start}–${end} WIB`,
            slotId: firstAvailable.id,
          };
        });
      } catch (requestError) {
        if (slotsRequestIdRef.current !== requestId) return;
        if (!silent) {
          setServerSlots([]);
        }
        setSlotsError(
          getFriendlyApiError(requestError, "Gagal memuat slot jadwal."),
        );
      } finally {
        if (!silent && slotsRequestIdRef.current === requestId) {
          setEnsureSlotsLoading(false);
        }
      }
    },
    [
      apiUrl,
      usingApi,
      activeTherapist?.id,
      weekDays,
      isMondayOnlyService,
      selectedService,
    ],
  );

  useEffect(() => {
    fetchTherapistSlots();
  }, [fetchTherapistSlots]);

  // Silent polling (20s) + refetch on tab visible if stale
  useEffect(() => {
    if (!usingApi) return;
    const POLL_INTERVAL = 20000;
    const STALE_MS = 15000;
    let lastFetchAt = Date.now();

    const refetchIfStale = () => {
      if (Date.now() - lastFetchAt >= STALE_MS) {
        fetchTherapistSlots({ silent: true });
        lastFetchAt = Date.now();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refetchIfStale();
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchTherapistSlots({ silent: true });
        lastFetchAt = Date.now();
      }
    }, POLL_INTERVAL);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [usingApi, fetchTherapistSlots]);

  useEffect(() => {
    const reloadOnBooking = () => fetchTherapistSlots({ silent: true });
    const reloadOnSlotPolicy = () => {
      ensuredWeeksRef.current.clear();
      fetchTherapistSlots({ silent: true });
    };
    window.addEventListener("ln:bookings-updated", reloadOnBooking);
    window.addEventListener("ln:therapist-slots-updated", reloadOnSlotPolicy);
    return () => {
      window.removeEventListener("ln:bookings-updated", reloadOnBooking);
      window.removeEventListener(
        "ln:therapist-slots-updated",
        reloadOnSlotPolicy,
      );
    };
  }, [fetchTherapistSlots]);

  const studentBookings = useMemo(() => {
    if (historyScope === "all" || !activeStudent.id) return bookings;
    return bookings.filter((item) => item.student_id === activeStudent.id);
  }, [bookings, activeStudent.id, historyScope]);

  const handleWeekChange = (nextOffset) => {
    const maxOffset = isMondayOnlyService ? 3 : 8;
    const clamped = Math.max(0, Math.min(maxOffset, nextOffset));
    if (clamped === weekOffset) return;
    const nextDays = isMondayOnlyService
      ? getMonthMondays(clamped)
      : getWeekDays(clamped, selectedService);
    setBookingError("");
    setWeekOffset(clamped);
    setSelected({ ...(nextDays[0] || {}), time: "", slotId: "" });
  };

  const selectSlot = (date, time, available = true, slotId = "") => {
    if (!available) return;
    setBookingError("");
    setSelected({
      ...date,
      time,
      slotId,
    });
  };

  const handleConfirmSchedule = () => {
    setBookingError("");
    if (!isSelectedAvailable) {
      setBookingError(
        "Slot jadwal yang dipilih sudah lewat atau terbooking. Silakan pilih slot lain yang tersedia.",
      );
      return;
    }

    if (!activeStudent.id) {
      setBookingError(
        "Pilih siswa yang sudah disetujui sebelum membuat booking.",
      );
      return;
    }

    setShowConfirmModal(true);
  };

  const executeBooking = async () => {
    setShowConfirmModal(false);
    setBookingError("");

    try {
      const record = await addBooking({
        studentId: activeStudent.id,
        studentName: activeStudentName,
        therapist: resolvedTherapistName,
        service: activeService,
        room: activeRoom,
        slotId: selected.slotId,
        day: selected.day,
        date: selected.date,
        isoDate: selected.isoDate,
        monthLabel: selected.monthLabel,
        shortLabel: selected.shortLabel,
        time: selected.time,
      });
      setLastConfirmedBooking(record);
      setConfirmed(true);
    } catch (error) {
      setBookingError(error.message || "Gagal menyimpan jadwal booking.");
      fetchTherapistSlots({ silent: true });
    }
  };

  const Wrapper = embedded ? "div" : "main";
  const wrapperClass = embedded ? "w-full" : "schedule-page";
  const containerClass = embedded ? "w-full" : "schedule-container";

  return (
    <Wrapper className={wrapperClass}>
      <div className={containerClass}>
        {embedded && embeddedBackLabel && (
          <Button
            variant="ghost"
            className="back-link h-auto p-0 mb-3 text-[#524480] hover:text-[#3B325E] hover:bg-transparent font-medium inline-flex items-center gap-1.5"
            onClick={() => onNavigate(embeddedBackTarget)}>
            <ArrowLeft size={13} /> {embeddedBackLabel}
          </Button>
        )}
        <div className="rounded-2xl border border-[#DCE8F5] bg-white p-5 sm:p-6 shadow-[0_12px_32px_rgba(45,34,88,0.06)] mb-5">
          <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
            Jadwal Terapi
          </span>
          <div className="schedule-title">
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#2A2345]">
              Pilih waktu terbaik untuk anak Anda
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#665D82]">
              {isStaffUser
                ? "Pilih jenis terapi, terapis pengampu, tanggal, dan slot terapi yang tersedia."
                : "Pilih jenis terapi, tanggal, dan satu slot terapi yang tersedia."}
            </p>
          </div>
        </div>
        <section className="child-profile justify-between flex-wrap">
          {loadingStudents && !activeStudent.id ? (
            <>
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <Skeleton className="h-11 w-11 rounded-full shrink-0" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <Skeleton className="h-7 w-32 rounded-full ml-auto" />
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {activePhotoSrc ? (
                  <img
                    src={activePhotoSrc}
                    alt={activeStudentName}
                    className="h-11 w-11 rounded-full object-cover border border-[#DCE8F5] shrink-0"
                  />
                ) : (
                  <span className="profile-avatar">
                    <UserRound size={16} />
                  </span>
                )}
                <div className="min-w-0">
                  <strong className="text-sm font-bold text-[#2A2345] truncate">
                    {activeStudentName}
                  </strong>
                  <small>
                    {activeStudent.id
                      ? `ID Siswa: ${activeStudent.id} · ${
                          activeStudent.preferred_schedule
                            ? `Preferensi: ${activeStudent.preferred_schedule}`
                            : "Siswa terdaftar"
                        }`
                      : "Belum ada siswa disetujui"}
                  </small>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 ml-auto">
                {registeredStudents.length > 0 && (
                  <div className="relative min-w-[210px]">
                    <select
                      aria-label="Pilih siswa terdaftar"
                      value={activeStudent.id}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                      className="w-full appearance-none rounded-full border border-[#DDD3F0] bg-[#FAF8FE] py-1.5 pl-3.5 pr-8 text-xs font-bold text-[#524480] outline-none focus:border-[#524480]">
                      {registeredStudents.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.full_name} ({student.id})
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={14}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#524480]"
                    />
                  </div>
                )}
                <span className="verified-badge shrink-0 !ml-0">
                  <Check size={12} />{" "}
                  {activeStudent.id
                    ? "Terdaftar · Siap Booking"
                    : "Belum terdaftar"}
                </span>
              </div>
            </>
          )}
        </section>
        {studentsError && (
          <p className="mb-3 text-xs font-semibold text-red-600" role="alert">
            {studentsError}
          </p>
        )}
        <div className="schedule-layout">
          <aside className="schedule-filter">
            <h2>Terapi &amp; tanggal</h2>
            <label htmlFor="service-select">Jenis Terapi</label>
            <select
              id="service-select"
              value={selectedService}
              disabled={loadingTherapists || serviceOptions.length === 0}
              onChange={(event) => {
                setBookingError("");
                setWeekOffset(0);
                const newService = event.target.value;
                setSelectedService(newService);
                const chosenService = serviceOptions.find(
                  (opt) => opt.serviceName === newService,
                );
                if (chosenService?.defaultTherapistId) {
                  setTherapistId(chosenService.defaultTherapistId);
                }
              }}>
              {serviceOptions.map((opt) => (
                <option key={opt.serviceName} value={opt.serviceName}>
                  {opt.serviceName}
                </option>
              ))}
            </select>

            {/* Dropdown Pilih Terapis — HANYA muncul untuk Admin / Staf */}
            {isStaffUser && therapistsForSelectedService.length > 0 && (
              <div className="mt-3">
                <label htmlFor="therapist-select">Terapis Pengampu</label>
                <select
                  id="therapist-select"
                  value={activeTherapist?.id || ""}
                  disabled={loadingTherapists}
                  onChange={(event) => {
                    setBookingError("");
                    setTherapistId(event.target.value);
                  }}>
                  {therapistsForSelectedService.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {therapistError && (
              <p className="text-xs font-semibold text-red-600" role="alert">
                {therapistError}
              </p>
            )}
            {!loadingTherapists &&
              !therapistError &&
              serviceOptions.length === 0 && (
                <p className="text-xs text-[#7B7696]">
                  Belum ada jadwal terapi yang tersedia di server.
                </p>
              )}
            <small className="filter-caption">{activeRoom}</small>
            <div className="month-picker">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-full text-[#524480] disabled:opacity-30"
                aria-label={
                  isMondayOnlyService ? "Bulan sebelumnya" : "Minggu sebelumnya"
                }
                disabled={weekOffset === 0}
                onClick={() => handleWeekChange(weekOffset - 1)}>
                ‹
              </Button>
              <strong>
                {weekDays[0]?.monthLabel ===
                weekDays[weekDays.length - 1]?.monthLabel
                  ? weekDays[0]?.monthLabel
                  : `${weekDays[0]?.shortLabel} – ${weekDays[weekDays.length - 1]?.shortLabel}`}
              </strong>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-full text-[#524480] disabled:opacity-30"
                aria-label={
                  isMondayOnlyService ? "Bulan berikutnya" : "Minggu berikutnya"
                }
                disabled={weekOffset >= (isMondayOnlyService ? 3 : 8)}
                onClick={() => handleWeekChange(weekOffset + 1)}>
                ›
              </Button>
            </div>
            <small className="filter-caption text-center">
              {isMondayOnlyService
                ? `Jadwal Hari Senin (${weekDays.length} Pekan)`
                : formatWeekRangeLabel(weekDays)}
            </small>
            <div
              className={
                isMondayOnlyService
                  ? "mini-days"
                  : "grid grid-cols-3 gap-2 mx-auto w-fit"
              }>
              {weekDays.map((date) => (
                <Button
                  key={date.isoDate}
                  variant={
                    date.isoDate === selected.isoDate ? "default" : "outline"
                  }
                  className={`h-auto flex flex-col py-2 px-2.5 rounded-xl border transition-all ${
                    date.isoDate === selected.isoDate
                      ? "bg-[#0077B6] text-white border-[#0077B6] hover:bg-[#006399] hover:text-white"
                      : "bg-white text-slate-700 border-[#DCE8F5] hover:border-[#0077B6] hover:bg-[#F0F8FF]"
                  }`}
                  onClick={() => {
                    setBookingError("");
                    const firstAvailable = serverSlots.find(
                      (slot) =>
                        String(slot.slot_date).slice(0, 10) === date.isoDate &&
                        slot.status === "available" &&
                        Number(slot.remaining_quota) > 0 &&
                        !isSlotPast(
                          date.isoDate,
                          normalizeApiTime(slot.start_time),
                        ),
                    );
                    setSelected(
                      firstAvailable
                        ? {
                            ...date,
                            time: `${normalizeApiTime(firstAvailable.start_time)}–${normalizeApiTime(firstAvailable.end_time)} WIB`,
                            slotId: firstAvailable.id,
                          }
                        : { ...date, time: "", slotId: "" },
                    );
                  }}>
                  <b className="text-[11px] font-normal">{date.day}</b>
                  <strong className="text-sm font-bold">{date.date}</strong>
                  {date.weekBadge && (
                    <span className="text-[9px] opacity-80">
                      {date.weekBadge}
                    </span>
                  )}
                </Button>
              ))}
            </div>
            <p className="filter-note">
              <Clock3 size={13} />{" "}
              {isMondayOnlyService
                ? "Layanan ini hanya tersedia setiap hari Senin. Slot yang sudah lewat otomatis terkunci."
                : "Kamis–Minggu tidak tersedia. Slot yang waktunya sudah lewat otomatis terkunci."}
            </p>
          </aside>
          <section className="availability-card">
            <div className="availability-heading">
              <div>
                <h2>
                  {isMondayOnlyService
                    ? `Jadwal Senin · ${weekDays[0]?.monthLabel || ""}`
                    : `Jadwal mingguan · ${weekDays[0]?.shortLabel} – ${weekDays[weekDays.length - 1]?.shortLabel}`}
                </h2>
                <p>
                  Slot sesi {sessionDurationLabel} · {activeService}
                  {isStaffUser && resolvedTherapistName
                    ? ` (${resolvedTherapistName})`
                    : ""}
                </p>
              </div>
              <div className="availability-legend">
                <span className="inline-flex items-center">
                  <i className="dot available" /> Tersedia
                </span>
                <span className="inline-flex items-center">
                  <i className="dot selected-dot" /> Dipilih
                </span>
                <span className="inline-flex items-center">
                  <i className="dot unavailable" /> Tidak tersedia
                </span>
              </div>
            </div>
            {slotsError && (
              <p
                className="mb-3 text-xs font-semibold text-red-600"
                role="alert">
                {slotsError}
              </p>
            )}
            {bookingsError && (
              <p
                className="mb-3 text-xs font-semibold text-red-600"
                role="alert">
                {bookingsError}
              </p>
            )}
            <div
              className="slot-grid"
              aria-busy={ensureSlotsLoading || loadingTherapists}>
              {ensureSlotsLoading || loadingTherapists
                ? Array.from({ length: 9 }).map((_, index) => (
                    <div
                      key={`slot-skeleton-${index}`}
                      className="slot flex flex-col justify-between gap-2.5 bg-white">
                      <Skeleton className="h-3 w-22" />
                      <Skeleton className="h-4 w-30" />
                      <Skeleton className="h-3 w-26" />
                    </div>
                  ))
                : weekDays.map((date) => {
                    const daySlots = serverSlots
                      .filter(
                        (slot) =>
                          String(slot.slot_date).slice(0, 10) === date.isoDate,
                      )
                      .map((slot) => ({
                        id: slot.id,
                        start: normalizeApiTime(slot.start_time),
                        end: normalizeApiTime(slot.end_time),
                        status: slot.status,
                        remaining: Number(slot.remaining_quota),
                      }));

                    if (daySlots.length === 0) {
                      return (
                        <div
                          key={date.isoDate}
                          className="slot flex min-h-24 flex-col justify-center border-dashed bg-slate-50 text-slate-500">
                          <strong className="text-xs text-[#2D2258]">
                            {date.day}, {date.fullDateLabel}
                          </strong>
                          <span className="mt-2 text-[10px]">
                            Belum ada slot tersedia
                          </span>
                        </div>
                      );
                    }

                    return daySlots.map((slot) => {
                      const time = slot.start;
                      const pastSlot = isSlotPast(date.isoDate, time);
                      const available =
                        slot.status === "available" &&
                        slot.remaining > 0 &&
                        !pastSlot;
                      const isSelected =
                        available && selected.slotId === slot.id;
                      const timeLabel = `${slot.start}–${slot.end} WIB`;
                      return (
                        <Button
                          key={slot.id || `${date.isoDate}-${time}`}
                          variant={
                            isSelected
                              ? "default"
                              : available
                                ? "outline"
                                : "ghost"
                          }
                          className={`slot h-auto min-w-0 flex flex-col whitespace-normal p-3 rounded-xl border text-left items-start transition-all ${
                            isSelected
                              ? "bg-[#0077B6] text-white border-[#0077B6] shadow-md hover:bg-[#006399] hover:text-white"
                              : available
                                ? "bg-[#ECFDF5] text-slate-800 border-[#A7F3D0] hover:bg-[#D1FAE5] hover:border-[#34D399] hover:text-slate-900"
                                : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-80"
                          }`}
                          disabled={!available}
                          onClick={() =>
                            selectSlot(date, timeLabel, available, slot.id)
                          }>
                          <strong className="text-xs">
                            {date.day}, {date.shortLabel}
                          </strong>
                          <b className="text-sm">{timeLabel}</b>
                          <small
                            className={`text-[10px] mt-1 flex items-center gap-1 font-semibold ${
                              isSelected
                                ? "text-white/90"
                                : available
                                  ? "text-emerald-700"
                                  : "text-slate-400 font-medium"
                            }`}>
                            {available ? (
                              isSelected ? (
                                "✓ Dipilih"
                              ) : (
                                `Tersedia · ${slot.remaining} kuota`
                              )
                            ) : (
                              <>
                                <LockKeyhole size={10} />{" "}
                                {pastSlot
                                  ? "Lewat"
                                  : slot.status === "closed"
                                    ? "Ditutup"
                                    : slot.status === "full"
                                      ? "Terbooking"
                                      : "Terisi"}
                              </>
                            )}
                          </small>
                        </Button>
                      );
                    });
                  })}
            </div>
            <div className="slot-warning">
              <LockKeyhole size={13} /> Terkunci setelah dipesan. Teruskan
              editing dijadwalkan. Slot abu-abu tidak dapat dipilih.
            </div>
          </section>
          <aside className="booking-summary">
            <span className="summary-overline">RINGKASAN JADWAL</span>
            <dl>
              <dt>Siswa Terdaftar</dt>
              <dd>
                {activeStudentName}
                {activeStudent.id ? ` (${activeStudent.id})` : ""}
              </dd>
              <dt>Jenis Terapi</dt>
              <dd>{activeService}</dd>
              {isStaffUser && (
                <>
                  <dt>Terapis</dt>
                  <dd>{resolvedTherapistName}</dd>
                </>
              )}
              <dt>Tanggal</dt>
              <dd>
                {selected.day},{" "}
                {selected.fullDateLabel ||
                  `${selected.date} ${selected.monthLabel || ""}`}
              </dd>
              <dt>Waktu</dt>
              <dd>{selected.time}</dd>
              <dt>Ruang</dt>
              <dd>{activeRoom}</dd>
            </dl>
            {bookingError && (
              <p
                className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600"
                role="alert">
                {bookingError}
              </p>
            )}
            <Button
              className="primary-button w-full bg-[#524480] hover:bg-[#43376B] text-white font-bold py-3 rounded-full shadow-md disabled:opacity-50"
              disabled={!isSelectedAvailable}
              onClick={handleConfirmSchedule}>
              {isSelectedAvailable
                ? "Konfirmasi Jadwal"
                : "Pilih Slot Tersedia"}
            </Button>

            {/* Confirmation Modal */}
            {showConfirmModal && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
                role="presentation"
                onClick={() => setShowConfirmModal(false)}>
                <section
                  className="w-full max-w-md rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="confirm-booking-title"
                  onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setShowConfirmModal(false)}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center"
                    aria-label="Tutup">
                    <X size={16} />
                  </button>

                  <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
                    Konfirmasi Booking
                  </span>
                  <h2
                    id="confirm-booking-title"
                    className="mt-2 font-display text-lg font-bold text-[#2D2258]">
                    Konfirmasi jadwal terapi?
                  </h2>
                  <p className="mt-1 text-xs text-[#6E6888]">
                    Periksa ringkasan di bawah sebelum mengunci slot jadwal.
                  </p>

                  <div className="mt-4 rounded-xl bg-[#FAF8FE] border border-[#ECE7F6] p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      {activePhotoSrc ? (
                        <img
                          src={activePhotoSrc}
                          alt={activeStudentName}
                          className="w-12 h-14 rounded-lg object-cover border border-[#DCE8F5] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-14 rounded-lg bg-[#524480] text-white flex items-center justify-center text-xs font-bold shrink-0">
                          {(activeStudentName || "AN")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#2A2345] truncate">
                          {activeStudentName}
                        </p>
                        <p className="text-[11px] text-[#78718E] truncate">
                          {activeStudent.id ? `ID: ${activeStudent.id}` : ""}
                        </p>
                      </div>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#ECE7F6] pt-3 text-[11px]">
                      <div>
                        <dt className="text-[#78718E]">Layanan</dt>
                        <dd className="font-semibold text-[#2A2345] truncate">
                          {activeService}
                        </dd>
                      </div>
                      {isStaffUser ? (
                        <div>
                          <dt className="text-[#78718E]">Terapis</dt>
                          <dd className="font-semibold text-[#2A2345] truncate">
                            {resolvedTherapistName}
                          </dd>
                        </div>
                      ) : (
                        <div>
                          <dt className="text-[#78718E]">Ruang</dt>
                          <dd className="font-semibold text-[#2A2345] truncate">
                            {activeRoom}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-[#78718E]">Tanggal</dt>
                        <dd className="font-semibold text-[#2A2345] truncate">
                          {selected.day},{" "}
                          {selected.fullDateLabel ||
                            `${selected.date} ${selected.monthLabel || ""}`}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#78718E]">Waktu</dt>
                        <dd className="font-semibold text-[#2A2345] truncate">
                          {selected.time}
                        </dd>
                      </div>
                      {isStaffUser && (
                        <div className="col-span-2">
                          <dt className="text-[#78718E]">Ruang</dt>
                          <dd className="font-semibold text-[#2A2345] whitespace-normal break-words">
                            {activeRoom}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowConfirmModal(false)}
                      className="rounded-full text-xs font-bold">
                      Batal
                    </Button>
                    <Button
                      type="button"
                      onClick={executeBooking}
                      className="rounded-full bg-[#22B559] hover:bg-[#1C9E4C] text-white text-xs font-bold shadow-sm gap-1.5">
                      <Check size={14} />
                      <span>Ya, Konfirmasi Booking</span>
                    </Button>
                  </div>
                </section>
              </div>
            )}
            <p className="summary-note">
              {isSelectedAvailable
                ? `Periksa kembali sebelum melanjutkan. Jadwal pilihan Anda ${selected.time}.`
                : "Slot pada tanggal & jam tersebut sudah terisi atau terbooking. Silakan pilih slot hijau yang masih tersedia."}
            </p>
          </aside>
        </div>
        <p className="schedule-disclaimer">
          <Check size={14} /> Ketersediaan jadwal diperiksa saat konfirmasi.
        </p>
        {!hideHistory && (
          <div className="mt-6">
            <BookingHistoryList
              bookings={studentBookings}
              loading={bookingsLoading}
              refreshing={bookingsRefreshing}
              onRefresh={() => refreshBookings({ force: true })}
              hideTherapist={!isStaffUser}
              subtitle="Riwayat pemesanan yang tersimpan di server."
              title={
                historyScope === "all" || !activeStudent.id
                  ? "Semua Riwayat Jadwal Terbooking"
                  : `Riwayat Jadwal · ${activeStudentName}`
              }
              emptyText={
                historyScope === "all" || !activeStudent.id
                  ? "Belum ada jadwal terapi yang dibooking."
                  : `Belum ada jadwal yang dibooking untuk ${activeStudentName}.`
              }
              showStatusFilter
              onCancelBooking={(bookingId) => cancelBooking(bookingId)}
              onCompleteBooking={
                canCompleteBookings
                  ? (bookingId) => completeBooking(bookingId)
                  : undefined
              }
              
              onUpdateBookingDetail={
                isAdminUser
                  ? async (bookingId, data) => {
                      try {
                        await axios.patch(
                          `${API_URL}/api/bookings/${bookingId}/detail`,
                          data,
                          getAuthConfig(),
                        );
                        refreshBookings({ force: true });
                      } catch (error) {
                        throw new Error(
                          getFriendlyApiError(error, 'Gagal mengubah detail booking.'),
                        );
                      }
                    }
                  : undefined
              }
              teachingEmployees={teachingEmployees}
              actionSlot={
                <div className="flex flex-wrap items-center gap-2">
                  {activeStudent.id && (
                    <div className="inline-flex rounded-full border border-[#DDD3F0] bg-[#FAF8FE] p-0.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setHistoryScope("student")}
                        className={`rounded-full px-2.5 py-1 transition-colors ${
                          historyScope === "student"
                            ? "bg-[#524480] text-white"
                            : "text-[#524480] hover:bg-[#F3EEFA]"
                        }`}>
                        Siswa ini
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryScope("all")}
                        className={`rounded-full px-2.5 py-1 transition-colors ${
                          historyScope === "all"
                            ? "bg-[#524480] text-white"
                            : "text-[#524480] hover:bg-[#F3EEFA]"
                        }`}>
                        Semua
                      </button>
                    </div>
                  )}
                </div>
              }
            />
          </div>
        )}
      </div>
      {confirmed && (
        <div
          className="booking-modal-backdrop"
          role="presentation"
          onClick={() => setConfirmed(false)}>
          <section
            className="booking-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-confirmation-title"
            onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="icon"
              className="modal-close absolute top-4 right-4 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              aria-label="Tutup konfirmasi"
              onClick={() => setConfirmed(false)}>
              <X size={14} />
            </Button>
            <span className="modal-overline">KONFIRMASI JADWAL TERAPI</span>
            <span className="confirmation-icon">
              <Check size={20} />
            </span>
            <h2 id="booking-confirmation-title">
              Jadwal terapi berhasil
              <br />
              dipilih
            </h2>
            <p className="modal-intro">
              Jadwal sesi terapi untuk{" "}
              {lastConfirmedBooking?.student_name || activeStudentName} telah
              dicatat. Simpan ringkasan berikut sebagai pengingat.
            </p>
            <div className="booking-ticket">
              <div className="ticket-code">
                <span>Kode booking</span>
                <strong>
                  {lastConfirmedBooking?.booking_code ||
                    lastConfirmedBooking?.id ||
                    "—"}
                </strong>
              </div>
              <h3>{lastConfirmedBooking?.student_name || activeStudentName}</h3>
              <p>
                {lastConfirmedBooking?.student_id
                  ? `ID Siswa: ${lastConfirmedBooking.student_id}`
                  : activeStudent.id
                    ? `ID Siswa: ${activeStudent.id}`
                    : "ID siswa tidak tersedia"}
              </p>
              <div className="ticket-detail">
                <CalendarDays size={13} />{" "}
                {lastConfirmedBooking?.day || selected.day},{" "}
                {lastConfirmedBooking?.short_label ||
                  selected.shortLabel ||
                  `${selected.date} ${selected.monthLabel || ""}`}
              </div>
              <div className="ticket-detail">
                <Clock3 size={13} />{" "}
                {lastConfirmedBooking?.time || selected.time}
              </div>
              <div className="ticket-detail">
                <UserRound size={13} />{" "}
                {lastConfirmedBooking?.service || activeService}
                {isStaffUser &&
                (lastConfirmedBooking?.therapist || resolvedTherapistName)
                  ? ` · ${lastConfirmedBooking?.therapist || resolvedTherapistName}`
                  : ""}
              </div>
              <div className="ticket-detail">
                <Building2 size={13} />{" "}
                {lastConfirmedBooking?.room || activeRoom}
              </div>
            </div>
            <p className="modal-reminder">
              Mohon hadir 10 menit sebelum sesi dimulai. Hubungi admin jika
              perlu mengubah jadwal.
            </p>
            <Button
              className="primary-button modal-home-button w-full bg-[#524480] hover:bg-[#43376B] text-white font-bold py-3 rounded-full shadow-md mt-4"
              onClick={() => {
                setConfirmed(false);
                onNavigate(embedded ? embeddedModalTarget : "home");
              }}>
              {embedded ? embeddedModalButtonLabel : "Kembali ke beranda"}
            </Button>
            <small className="modal-footnote">
              Booking tersimpan di server.
            </small>
          </section>
        </div>
      )}
    </Wrapper>
  );
}
