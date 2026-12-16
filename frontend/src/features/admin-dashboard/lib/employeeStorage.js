import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SERVICE_META } from "../data/dashboardData";
import { getAuthConfig, getAuthToken, API_URL } from "../../../lib/backendApi";
import { getFriendlyApiError } from "../../../lib/apiError";

const ACCENT_CLASSES = [
  { accentCls: "bg-[#EFE5FB] text-[#5B4B9A]", barCls: "bg-[#5B4B9A]" },
  { accentCls: "bg-[#E9F9EF] text-[#1E974B]", barCls: "bg-[#22B559]" },
  { accentCls: "bg-[#E0F2FE] text-[#0077B6]", barCls: "bg-[#0077B6]" },
  { accentCls: "bg-[#FFF7DC] text-[#B8860B]", barCls: "bg-[#F5BE1A]" },
  { accentCls: "bg-[#FFF0EF] text-[#EE726F]", barCls: "bg-[#EE726F]" },
];

export const JABATAN_OPTIONS = [
  "Guru",
  "Prompter",
  "Konsultan",
  "Wakasek",
  "Kepsek",
  "Ketua Yayasan",
];

export const TEACHING_JABATAN = new Set(["Guru"]);
export const PRACTITIONER_JABATAN = new Set(["Guru", "Prompter", "Konsultan"]);
export const MANAGEMENT_JABATAN = new Set([
  "Wakasek",
  "Kepsek",
  "Ketua Yayasan",
]);
export const SERVICE_OPTIONS = Object.keys(SERVICE_META);

export function buildServiceCatalog(employees = []) {
  const catalog = {};
  for (const emp of employees) {
    const schedules = Array.isArray(emp.serviceSchedules) ? emp.serviceSchedules : [];
    for (const schedule of schedules) {
      const name = String(schedule.serviceType || "").trim();
      if (!name || catalog[name]) continue;
      catalog[name] = {
        room: schedule.room || emp.room || "Ruang Terapi & Kelas Pendamping",
        scheduleDays: emp.scheduleDays || "Senin – Rabu",
        maxSlots: Number(emp.maxSlots) || 15,
      };
    }
    const primary = String(emp.specialty || "").trim();
    if (primary && !catalog[primary] && emp.canTeach !== false) {
      catalog[primary] = {
        room: emp.room || "Ruang Terapi & Kelas Pendamping",
        scheduleDays: emp.scheduleDays || "Senin – Rabu",
        maxSlots: Number(emp.maxSlots) || 15,
      };
    }
  }
  return Object.keys(catalog).length > 0 ? catalog : SERVICE_META;
}

function getInitials(fullName = "") {
  const baseName = String(fullName).split(",")[0].trim();
  const words = baseName.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return baseName.slice(0, 2).toUpperCase() || "KR";
}

function mapTherapist(row, index = 0) {
  const jabatan = String(row.jabatan || "Guru").trim();
  const normalizedRole = jabatan.toLowerCase();
  const additionalRoles = [];
  const serviceSchedules = Array.isArray(row.service_schedules)
    ? row.service_schedules.map((schedule) => ({
        serviceType: schedule.service_type,
        dayOfWeek: Number(schedule.day_of_week),
        startTime: schedule.start_time,
        endTime: schedule.end_time,
        room: schedule.room,
        sessionDurationMinutes: Number(schedule.session_duration_minutes) || 60,
      }))
    : [];
  const isManagerOnly = [
    "wakasek",
    "kepsek",
    "ketua yayasan",
    "prompter",
    "konsultan",
  ].includes(normalizedRole);
  const specialties = isManagerOnly
    ? [row.specialty].filter(Boolean)
    : serviceSchedules.length
      ? [...new Set(serviceSchedules.map((schedule) => schedule.serviceType))]
      : [row.specialty].filter(Boolean);
  const specialtyLabel = specialties.join(" · ");
  const displayJabatan = jabatan;
  const canTeach =
    ["guru", "prompter", "konsultan", "wakasek"].includes(normalizedRole) ||
    serviceSchedules.length > 0;
  const isPractitioner =
    ["guru", "prompter", "konsultan", "wakasek"].includes(normalizedRole) ||
    canTeach;
  const isManagement = [
    "wakasek",
    "kepsek",
    "ketua yayasan",
    "prompter",
    "konsultan",
  ].includes(normalizedRole);
  const isSchoolTeacher =
    !serviceSchedules.length &&
    normalizedRole === "guru";
  const maxSlots = Number(row.maxSlots ?? row.default_max_slots) || 10;
  const usedSlots = Number(row.usedSlots) || 0;
  const classes = ACCENT_CLASSES[index % ACCENT_CLASSES.length];
  const dayNames = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
  ];
  const scheduledRooms = [
    ...new Set(serviceSchedules.map((schedule) => schedule.room)),
  ];
  const scheduleDays = serviceSchedules.length
    ? serviceSchedules
        .map(
          (schedule) =>
            `${dayNames[schedule.dayOfWeek]} ${schedule.startTime}–${schedule.endTime}`,
        )
        .join(" · ")
    : row.scheduleDays || row.schedule_days || "";

  return {
    id: row.id,
    userId: row.user_id || "",
    nip: row.nip || "",
    name: row.name || "",
    jabatan,
    additionalRoles,
    displayJabatan,
    serviceSchedules,
    specialties,
    specialtyLabel,
    canTeach,
    isPractitioner,
    isManagement,
    isSchoolTeacher,
    initials: getInitials(row.name),
    email: row.email || "",
    phone: row.phone || "",
    education: row.education || "",
    specialty: specialties[0] || row.specialty || "",
    room: scheduledRooms.length ? scheduledRooms.join(" · ") : row.room || "",
    scheduleDays,
    usedSlots,
    maxSlots,
    status: canTeach
      ? usedSlots >= maxSlots
        ? "Penuh"
        : "Tersedia"
      : isPractitioner
        ? "Praktisi Pendamping"
        : isSchoolTeacher
          ? "Pengajar Sekolah"
          : "Non-Pengajar",
    accentCls: classes.accentCls,
    barCls: classes.barCls,
  };
}

export function validateEmployeeEdit(
  currentList,
  targetId,
  draft,
  activeBookings = [],
) {
  const existing = currentList.find((e) => e.id === targetId);
  if (!existing) {
    return { error: "Data karyawan tidak ditemukan." };
  }

  const name = String(draft.name || "").trim();
  if (name.length < 3 || name.length > 150) {
    return { error: "Nama lengkap wajib 3–150 karakter." };
  }

  const nip = String(draft.nip || "").trim();
  if (nip.length > 50) {
    return { error: "NIP maksimal 50 karakter." };
  }
  const duplicateNip =
    nip &&
    currentList.some(
      (e) =>
        e.id !== targetId &&
        String(e.nip || "")
          .trim()
          .toLowerCase() === nip.toLowerCase(),
    );
  if (duplicateNip) {
    return { error: `NIP ${nip} sudah digunakan oleh karyawan lain.` };
  }

  const jabatan = String(draft.jabatan || "").trim();
  if (!JABATAN_OPTIONS.includes(jabatan)) {
    return { error: "Jabatan karyawan tidak valid." };
  }

  const email = String(draft.email || "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Format alamat email tidak valid." };
  }
  if (email) {
    const duplicateEmail = currentList.some(
      (e) =>
        e.id !== targetId &&
        String(e.email || "")
          .trim()
          .toLowerCase() === email.toLowerCase(),
    );
    if (duplicateEmail) {
      return { error: `Email ${email} sudah digunakan oleh karyawan lain.` };
    }
  }

  const phone = String(draft.phone || "").trim();
  if (phone && !/^[0-9+() -]{9,20}$/.test(phone)) {
    return { error: "Format nomor telepon tidak valid (9–20 karakter)." };
  }

  const canTeach = TEACHING_JABATAN.has(jabatan);
  const isPractitioner = PRACTITIONER_JABATAN.has(jabatan);
  const isManagement = MANAGEMENT_JABATAN.has(jabatan);

  const activeForEmployee = activeBookings.filter(
    (b) => b.therapist === existing.name,
  );
  if (existing.canTeach && !canTeach && activeForEmployee.length > 0) {
    return {
      error: `Tidak dapat mengubah jabatan ke non-pengajar karena ${existing.name} masih memiliki ${activeForEmployee.length} jadwal terapi aktif.`,
    };
  }
  if (
    existing.canTeach &&
    name !== existing.name &&
    activeForEmployee.length > 0
  ) {
    return {
      error: `Tidak dapat mengubah nama karena ${existing.name} masih terikat pada ${activeForEmployee.length} jadwal terapi aktif.`,
    };
  }

  let specialty = "";
  let room = "";
  let scheduleDays = "";
  let maxSlots = 0;
  let usedSlots = 0;

  if (canTeach) {
    const serviceCatalog = buildServiceCatalog(currentList);
    const availableServices = Object.keys(serviceCatalog);
    const trimmedSpecialty = String(draft.specialty || "").trim();
    specialty = trimmedSpecialty || existing.specialty || availableServices[0] || "";
    const meta = serviceCatalog[specialty] || {
      room: "Ruang Terapi & Kelas Pendamping",
      scheduleDays: "Senin – Rabu",
      maxSlots: 15,
    };
    room = String(draft.room || meta.room).trim() || meta.room;
    scheduleDays =
      String(draft.scheduleDays || meta.scheduleDays).trim() ||
      meta.scheduleDays;

    const parsedMax = Number(
      draft.maxSlots ?? existing.maxSlots ?? meta.maxSlots,
    );
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 40) {
      return { error: "Kuota slot mingguan harus berupa bilangan bulat 1–40." };
    }
    const currentUsed = existing.canTeach ? existing.usedSlots || 0 : 0;
    if (parsedMax < currentUsed) {
      return {
        error: `Kuota maksimal (${parsedMax}) tidak boleh kurang dari slot yang sudah terisi (${currentUsed}).`,
      };
    }
    maxSlots = parsedMax;
    usedSlots = currentUsed;
  }

  const cleanPatch = {
    name,
    nip,
    jabatan,
    canTeach,
    isPractitioner,
    isManagement,
    initials: getInitials(name),
    email,
    phone,
    education: String(draft.education || existing.education || "").trim(),
    specialty: canTeach
      ? specialty
      : isPractitioner
        ? existing.specialty ||
          (jabatan === "Prompter"
            ? "Pendamping / Prompter Terapi"
            : "Konsultan Psikologi & Asesmen")
        : "",
    room: canTeach
      ? room
      : isPractitioner
        ? existing.room || "Ruang Terapi & Kelas Pendamping"
        : "",
    scheduleDays: canTeach
      ? scheduleDays
      : isPractitioner
        ? existing.scheduleDays || "Sesuai jadwal pendampingan / asesmen"
        : "",
    usedSlots,
    maxSlots,
    status: canTeach
      ? usedSlots >= maxSlots
        ? "Penuh"
        : "Tersedia"
      : isPractitioner
        ? "Praktisi Pendamping"
        : "Non-Pengajar",
  };

  return { error: "", cleanPatch };
}

export function validateEmployeeDelete(
  currentList,
  targetId,
  activeBookings = [],
) {
  const target = currentList.find((e) => e.id === targetId);
  if (!target) {
    return "Data karyawan tidak ditemukan.";
  }
  if (currentList.length <= 1) {
    return "Minimal harus tersisa 1 data karyawan aktif.";
  }

  if (target.canTeach) {
    const activeCount = activeBookings.filter(
      (b) => b.therapist === target.name,
    ).length;
    if (activeCount > 0) {
      return `Tidak dapat menghapus ${target.name} karena masih memiliki ${activeCount} jadwal terapi aktif. Batalkan atau selesaikan jadwal terkait terlebih dahulu.`;
    }

    const remainingTeachers = currentList.filter(
      (e) => e.id !== targetId && e.canTeach,
    ).length;
    if (remainingTeachers === 0) {
      return "Minimal harus tersisa 1 karyawan berjabatan Guru untuk mengisi jadwal terapi.";
    }
  }

  return "";
}

const EMPLOYEE_STALE_TIME_MS = 15000;

const employeeStore = {
  token: "",
  employees: [],
  loading: false,
  error: "",
  lastFetchedAt: 0,
};

const employeeListeners = new Set();
let employeeInFlightPromise = null;
let employeeInFlightToken = "";
let employeeStorageListenerAttached = false;

function notifyEmployeeListeners() {
  const snapshot = {
    employees: employeeStore.employees,
    loading: employeeStore.loading,
    error: employeeStore.error,
  };
  employeeListeners.forEach((listener) => listener(snapshot));
}

function syncEmployeeStoreToken() {
  const currentToken = getAuthToken();
  if (currentToken === employeeStore.token) return currentToken;

  employeeStore.token = currentToken;
  employeeStore.employees = [];
  employeeStore.loading = false;
  employeeStore.error = currentToken
    ? ""
    : "Silakan masuk untuk memuat data karyawan dari server.";
  employeeStore.lastFetchedAt = 0;
  employeeInFlightPromise = null;
  employeeInFlightToken = "";
  notifyEmployeeListeners();
  return currentToken;
}

async function fetchSharedEmployees({ force = false } = {}) {
  const currentToken = syncEmployeeStoreToken();
  if (!currentToken) {
    employeeStore.employees = [];
    employeeStore.error = "Silakan masuk untuk memuat data karyawan dari server.";
    employeeStore.loading = false;
    notifyEmployeeListeners();
    return [];
  }

  if (
    !force &&
    employeeStore.lastFetchedAt > 0 &&
    Date.now() - employeeStore.lastFetchedAt < EMPLOYEE_STALE_TIME_MS
  ) {
    return employeeStore.employees;
  }

  if (employeeInFlightPromise && employeeInFlightToken === currentToken) {
    return employeeInFlightPromise;
  }

  const hasExisting =
    employeeStore.lastFetchedAt > 0 || employeeStore.employees.length > 0;
  employeeStore.loading = !hasExisting;
  notifyEmployeeListeners();

  employeeInFlightToken = currentToken;
  employeeInFlightPromise = (async () => {
    try {
      const response = await axios.get(
        `${API_URL}/api/therapists`,
        getAuthConfig(currentToken),
      );
      const rows = response.data?.data;
      if (!Array.isArray(rows)) {
        throw new Error("Respons daftar terapis dari server tidak valid.");
      }
      if (getAuthToken() !== currentToken) return employeeStore.employees;

      employeeStore.employees = rows.map(mapTherapist);
      employeeStore.error = "";
      employeeStore.lastFetchedAt = Date.now();
      return employeeStore.employees;
    } catch (requestError) {
      if (getAuthToken() !== currentToken) return employeeStore.employees;
      if (!hasExisting) {
        employeeStore.employees = [];
      }
      employeeStore.error = getFriendlyApiError(
        requestError,
        "Gagal memuat data terapis.",
      );
      return employeeStore.employees;
    } finally {
      if (employeeInFlightToken === currentToken) {
        employeeInFlightPromise = null;
        employeeInFlightToken = "";
        employeeStore.loading = false;
        notifyEmployeeListeners();
      }
    }
  })();

  return employeeInFlightPromise;
}

function handleEmployeeStorageEvent() {
  const prevToken = employeeStore.token;
  const nextToken = syncEmployeeStoreToken();
  if (nextToken && (nextToken !== prevToken || employeeListeners.size > 0)) {
    fetchSharedEmployees({ force: true });
  }
}

export function useEmployees() {
  const usingApi = Boolean(getAuthToken());
  const [snapshot, setSnapshot] = useState(() => {
    syncEmployeeStoreToken();
    return {
      employees: employeeStore.employees,
      loading: employeeStore.loading,
      error: employeeStore.error,
    };
  });

  const refreshEmployees = useCallback(async (options) => {
    const force =
      options && typeof options === "object" && "force" in options
        ? Boolean(options.force)
        : true;
    return fetchSharedEmployees({ force });
  }, []);

  useEffect(() => {
    const listener = (nextSnapshot) => {
      setSnapshot(nextSnapshot);
    };
    employeeListeners.add(listener);
    syncEmployeeStoreToken();
    setSnapshot({
      employees: employeeStore.employees,
      loading: employeeStore.loading,
      error: employeeStore.error,
    });

    if (typeof window !== "undefined" && !employeeStorageListenerAttached) {
      window.addEventListener("storage", handleEmployeeStorageEvent);
      employeeStorageListenerAttached = true;
    }

    if (usingApi) {
      fetchSharedEmployees({ force: false });
    }

    return () => {
      employeeListeners.delete(listener);
      if (
        typeof window !== "undefined" &&
        employeeListeners.size === 0 &&
        employeeStorageListenerAttached
      ) {
        window.removeEventListener("storage", handleEmployeeStorageEvent);
        employeeStorageListenerAttached = false;
      }
    };
  }, [usingApi]);

  const updateEmployeeRecord = async (targetId, draft, activeBookings = []) => {
    if (!getAuthToken()) {
      throw new Error("Silakan masuk untuk memperbarui data karyawan.");
    }

    const currentEmployees = employeeStore.employees;
    const { error: validationError, cleanPatch } = validateEmployeeEdit(
      currentEmployees,
      targetId,
      draft,
      activeBookings,
    );
    if (validationError) throw new Error(validationError);

    const existing = currentEmployees.find((employee) => employee.id === targetId);
    const payload = {
      name: cleanPatch.name,
      nip: cleanPatch.nip || null,
      jabatan: cleanPatch.jabatan,
      education: cleanPatch.education || null,
      specialty:
        cleanPatch.specialty || existing?.specialty || "Layanan Terapi",
      phone: cleanPatch.phone || null,
      email: cleanPatch.email || null,
      room: cleanPatch.room || existing?.room || "Ruang Terapi",
      schedule_days:
        cleanPatch.scheduleDays || existing?.scheduleDays || "Senin - Jumat",
      default_max_slots: cleanPatch.canTeach
        ? cleanPatch.maxSlots
        : existing?.maxSlots || 10,
    };

    try {
      const response = await axios.put(
        `${API_URL}/api/therapists/${targetId}`,
        payload,
        getAuthConfig(),
      );
      const updated = mapTherapist(
        response.data?.data,
        currentEmployees.indexOf(existing),
      );
      employeeStore.employees = employeeStore.employees.map((employee) =>
        employee.id === targetId ? updated : employee,
      );
      employeeStore.error = "";
      notifyEmployeeListeners();
      await fetchSharedEmployees({ force: true });
      return updated;
    } catch (requestError) {
      throw new Error(
        getFriendlyApiError(requestError, "Gagal memperbarui data terapis."),
      );
    }
  };

  const deleteEmployeeRecord = async (targetId, activeBookings = []) => {
    if (!getAuthToken()) {
      throw new Error("Silakan masuk untuk menghapus data karyawan.");
    }
    const currentEmployees = employeeStore.employees;
    const validationError = validateEmployeeDelete(
      currentEmployees,
      targetId,
      activeBookings,
    );
    if (validationError) throw new Error(validationError);

    try {
      await axios.delete(
        `${API_URL}/api/therapists/${targetId}`,
        getAuthConfig(),
      );
      const removed = currentEmployees.find((employee) => employee.id === targetId);
      await fetchSharedEmployees({ force: true });
      return removed;
    } catch (requestError) {
      throw new Error(
        getFriendlyApiError(
          requestError,
          "Tidak dapat menghapus data terapis.",
        ),
      );
    }
  };

  const teachingEmployees = useMemo(
    () =>
      snapshot.employees
        .filter((e) => e.canTeach !== false)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [snapshot.employees],
  );

  return {
    employees: snapshot.employees,
    teachingEmployees,
    updateEmployee: updateEmployeeRecord,
    deleteEmployee: deleteEmployeeRecord,
    refreshEmployees,
    loading: snapshot.loading,
    error: snapshot.error,
    usingApi,
  };
}
