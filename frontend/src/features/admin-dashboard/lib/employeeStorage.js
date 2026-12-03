import { useEffect, useState } from "react";
import { employeesData, SERVICE_META } from "../data/dashboardData";

const STORAGE_KEY = "ln_employees_v2";
const EMPLOYEES_UPDATED_EVENT = "ln:employees-updated";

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

function getInitials(fullName = "") {
  const baseName = String(fullName).split(",")[0].trim();
  const words = baseName.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return baseName.slice(0, 2).toUpperCase() || "KR";
}

function saveEmployees(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(EMPLOYEES_UPDATED_EVENT));
}

export function getEmployees() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(employeesData));
    return employeesData;
  } catch {
    return employeesData;
  }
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
  if (nip.length < 4 || nip.length > 40) {
    return { error: "NIP wajib diisi (4–40 karakter)." };
  }
  const duplicateNip = currentList.some(
    (e) => e.id !== targetId && String(e.nip || "").trim().toLowerCase() === nip.toLowerCase(),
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
        String(e.email || "").trim().toLowerCase() === email.toLowerCase(),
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
  if (existing.canTeach && name !== existing.name && activeForEmployee.length > 0) {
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
    specialty = SERVICE_OPTIONS.includes(draft.specialty)
      ? draft.specialty
      : existing.specialty || SERVICE_OPTIONS[0];
    const meta = SERVICE_META[specialty];
    room = String(draft.room || meta.room).trim() || meta.room;
    scheduleDays = String(draft.scheduleDays || meta.scheduleDays).trim() || meta.scheduleDays;

    const parsedMax = Number(draft.maxSlots ?? existing.maxSlots ?? meta.maxSlots);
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

export function updateEmployee(targetId, draft, activeBookings = []) {
  const current = getEmployees();
  const { error, cleanPatch } = validateEmployeeEdit(
    current,
    targetId,
    draft,
    activeBookings,
  );
  if (error) {
    throw new Error(error);
  }
  const next = current.map((emp) =>
    emp.id === targetId ? { ...emp, ...cleanPatch } : emp,
  );
  saveEmployees(next);
  return next.find((emp) => emp.id === targetId);
}

export function deleteEmployee(targetId, activeBookings = []) {
  const current = getEmployees();
  const error = validateEmployeeDelete(current, targetId, activeBookings);
  if (error) {
    throw new Error(error);
  }
  const target = current.find((e) => e.id === targetId);
  const next = current.filter((e) => e.id !== targetId);
  saveEmployees(next);
  return target;
}

export function resetEmployees() {
  saveEmployees(employeesData);
  return employeesData;
}

export function useEmployees() {
  const [employees, setEmployees] = useState(() => getEmployees());

  useEffect(() => {
    const sync = () => setEmployees(getEmployees());
    window.addEventListener(EMPLOYEES_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EMPLOYEES_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    employees,
    teachingEmployees: employees.filter((e) => e.canTeach !== false),
    updateEmployee,
    deleteEmployee,
    resetEmployees,
  };
}
