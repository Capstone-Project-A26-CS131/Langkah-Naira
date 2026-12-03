import { useEffect, useState } from "react";
import {
  syntheticStudents,
  therapistsQuota,
} from "../../admin-dashboard/data/dashboardData";

const STORAGE_KEY = "ln_therapy_bookings_v4";
const SEEDED_INIT_KEY = "ln_therapy_bookings_init_v4";
const SEEDED_STUDENTS_KEY = "ln_therapy_bookings_seeded_students_v4";
const BOOKINGS_UPDATED_EVENT = "ln:bookings-updated";

const DAY_NAMES_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function pad2(num) {
  return String(num).padStart(2, "0");
}

export function toLocalIsoDate(dateObj) {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
}

function getActiveMonday(weekOffset = 0) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayOfWeek = base.getDay(); // 0 Sun .. 6 Sat
  // If Saturday (6) or Sunday (0), start from upcoming Monday so slots remain bookable
  let diffToMonday = dayOfWeek === 0 ? 1 : dayOfWeek === 6 ? 2 : 1 - dayOfWeek;
  diffToMonday += weekOffset * 7;
  base.setDate(base.getDate() + diffToMonday);
  return base;
}

export function getWeekDays(weekOffset = 0) {
  const monday = getActiveMonday(weekOffset);
  return Array.from({ length: 5 }, (_, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    return {
      day: DAY_NAMES_SHORT[d.getDay()],
      date: pad2(d.getDate()),
      isoDate: toLocalIsoDate(d),
      monthLabel: `${MONTH_NAMES_ID[d.getMonth()]} ${d.getFullYear()}`,
      shortLabel: `${d.getDate()} ${MONTH_SHORT_ID[d.getMonth()]}`,
      fullDateLabel: `${d.getDate()} ${MONTH_NAMES_ID[d.getMonth()]} ${d.getFullYear()}`,
    };
  });
}

export function formatWeekRangeLabel(days = []) {
  if (days.length === 0) return "";
  const first = days[0];
  const last = days[days.length - 1];
  const [, fMonth] = first.isoDate.split("-");
  const [, lMonth] = last.isoDate.split("-");
  if (fMonth === lMonth) {
    return `Minggu ${first.date}–${last.date} ${last.monthLabel}`;
  }
  return `Minggu ${first.shortLabel} – ${last.shortLabel} ${last.isoDate.slice(0, 4)}`;
}

export function buildSlotKey(therapist, isoOrDate, startTime) {
  return `${therapist}|${isoOrDate}|${startTime}`;
}

export function extractStartTime(timeRange = "") {
  const match = String(timeRange).match(/^(\d{2}\.\d{2})/);
  return match ? match[1] : String(timeRange).trim();
}

export function isSlotPast(isoDate, startTime) {
  if (!isoDate || !startTime) return false;
  const [y, m, d] = isoDate.split("-").map(Number);
  const [hh, mm] = startTime.split(".").map(Number);
  if (!y || !m || !d || Number.isNaN(hh)) return false;
  const slotStart = new Date(y, m - 1, d, hh, mm || 0, 0, 0);
  return slotStart.getTime() <= Date.now();
}

export function isBookingPast(booking) {
  if (!booking?.iso_date) return false;
  const startTime = booking.start_time || extractStartTime(booking.time);
  const [y, m, d] = booking.iso_date.split("-").map(Number);
  const [hh, mm] = startTime.split(".").map(Number);
  if (!y || !m || !d || Number.isNaN(hh)) return false;
  // Session lasts 60 minutes; consider past once end time has passed
  const sessionEnd = new Date(y, m - 1, d, hh + 1, mm || 0, 0, 0);
  return sessionEnd.getTime() <= Date.now();
}

export function getEffectiveBookingStatus(booking) {
  if (!booking) return "booked";
  if (booking.status === "cancelled") return "cancelled";
  if (booking.status === "completed") return "completed";
  if (isBookingPast(booking)) return "completed";
  return "booked";
}

function buildDefaultDemoBookings() {
  const thisWeek = getWeekDays(0);
  const nextWeek = getWeekDays(1);
  const upcomingDay = nextWeek[0] || thisWeek[4];
  const pastDate = new Date();
  pastDate.setDate(pastDate.getDate() - 3);
  const pastIso = toLocalIsoDate(pastDate);

  const firstTeacher = therapistsQuota[0] || {
    name: "Pepen Ependi",
    specialty: "Terapi ABA",
    room: "Ruang Terapi ABA 1",
  };
  const secondTeacher = therapistsQuota[1] || {
    name: "Pepen Ependi",
    specialty: "Sensory Integration (SI)",
    room: "Ruang Sensory Integration",
  };
  const firstStudent = syntheticStudents[2] || syntheticStudents[0] || {
    nis: "202207029",
    name: "Kenzie Danendra Alvano",
  };
  const secondStudent = syntheticStudents[0] || {
    nis: "201704001",
    name: "Dyah Ayu Damar Kencana",
  };

  return [
    {
      id: `LN-${upcomingDay.date}${upcomingDay.isoDate.slice(5, 7)}${upcomingDay.isoDate.slice(2, 4)}-D01`,
      student_id: `NIS-${firstStudent.nis}`,
      student_name: firstStudent.name,
      therapist: firstTeacher.name,
      service: firstTeacher.specialty,
      room: firstTeacher.room,
      day: upcomingDay.day,
      date: upcomingDay.date,
      iso_date: upcomingDay.isoDate,
      month_label: upcomingDay.monthLabel,
      short_label: upcomingDay.shortLabel,
      time: "08.00–09.00 WIB",
      start_time: "08.00",
      slot_key: buildSlotKey(firstTeacher.name, upcomingDay.isoDate, "08.00"),
      status: "booked",
      is_dummy: true,
      created_at: new Date().toISOString(),
    },
    {
      id: `LN-${pad2(pastDate.getDate())}${pad2(pastDate.getMonth() + 1)}${String(pastDate.getFullYear()).slice(-2)}-D02`,
      student_id: `NIS-${secondStudent.nis}`,
      student_name: secondStudent.name,
      therapist: secondTeacher.name,
      service: secondTeacher.specialty,
      room: secondTeacher.room,
      day: DAY_NAMES_SHORT[pastDate.getDay()],
      date: pad2(pastDate.getDate()),
      iso_date: pastIso,
      month_label: `${MONTH_NAMES_ID[pastDate.getMonth()]} ${pastDate.getFullYear()}`,
      short_label: `${pastDate.getDate()} ${MONTH_SHORT_ID[pastDate.getMonth()]}`,
      time: "10.00–11.00 WIB",
      start_time: "10.00",
      slot_key: buildSlotKey(secondTeacher.name, pastIso, "10.00"),
      status: "completed",
      is_dummy: true,
      completed_at: pastDate.toISOString(),
      created_at: pastDate.toISOString(),
    },
  ];
}

function saveBookings(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(BOOKINGS_UPDATED_EVENT));
}

function initDemoBookingsIfNeeded() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
    if (!localStorage.getItem(SEEDED_INIT_KEY)) {
      const defaults = buildDefaultDemoBookings();
      localStorage.setItem(SEEDED_INIT_KEY, "1");
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    return [];
  } catch {
    return [];
  }
}

export function getBookings() {
  return initDemoBookingsIfNeeded();
}

export function isSlotBooked(bookings, therapist, isoOrDate, startTime) {
  const slotKey = buildSlotKey(therapist, isoOrDate, startTime);
  return bookings.some(
    (item) => item.status !== "cancelled" && item.slot_key === slotKey,
  );
}

export function ensureDemoBookingsForStudents(students = []) {
  const approved = students.filter(
    (s) => s?.id && (s.status === "approved" || s.status === "active"),
  );
  if (approved.length === 0) return;

  let seededStudentIds = [];
  try {
    const rawIds = localStorage.getItem(SEEDED_STUDENTS_KEY);
    seededStudentIds = rawIds ? JSON.parse(rawIds) : [];
    if (!Array.isArray(seededStudentIds)) seededStudentIds = [];
  } catch {
    seededStudentIds = [];
  }

  const target = approved[0];
  if (seededStudentIds.includes(target.id)) return;

  const current = getBookings();
  const alreadyHasBooking = current.some((b) => b.student_id === target.id);
  localStorage.setItem(
    SEEDED_STUDENTS_KEY,
    JSON.stringify([...seededStudentIds, target.id]),
  );
  if (alreadyHasBooking) return;

  const nextWeek = getWeekDays(1);
  const upcomingDay = nextWeek[3] || nextWeek[0];
  const pastDate = new Date();
  pastDate.setDate(pastDate.getDate() - 4);
  const pastIso = toLocalIsoDate(pastDate);

  const primaryTeacher = therapistsQuota[0] || {
    name: "Pepen Ependi",
    specialty: "Terapi ABA",
    room: "Ruang Terapi ABA 1",
  };
  const thirdTeacher = therapistsQuota[2] || primaryTeacher;

  const newSeeds = [];

  if (!isSlotBooked(current, primaryTeacher.name, upcomingDay.isoDate, "09.00")) {
    newSeeds.push({
      id: `LN-${upcomingDay.date}${upcomingDay.isoDate.slice(5, 7)}${upcomingDay.isoDate.slice(2, 4)}-D03`,
      student_id: target.id,
      student_name: target.full_name || "Siswa Terdaftar",
      therapist: primaryTeacher.name,
      service: primaryTeacher.specialty,
      room: primaryTeacher.room,
      day: upcomingDay.day,
      date: upcomingDay.date,
      iso_date: upcomingDay.isoDate,
      month_label: upcomingDay.monthLabel,
      short_label: upcomingDay.shortLabel,
      time: "09.00–10.00 WIB",
      start_time: "09.00",
      slot_key: buildSlotKey(primaryTeacher.name, upcomingDay.isoDate, "09.00"),
      status: "booked",
      is_dummy: true,
      created_at: new Date().toISOString(),
    });
  }

  newSeeds.push({
    id: `LN-${pad2(pastDate.getDate())}${pad2(pastDate.getMonth() + 1)}${String(pastDate.getFullYear()).slice(-2)}-D04`,
    student_id: target.id,
    student_name: target.full_name || "Siswa Terdaftar",
    therapist: thirdTeacher.name,
    service: thirdTeacher.specialty,
    room: thirdTeacher.room,
    day: DAY_NAMES_SHORT[pastDate.getDay()],
    date: pad2(pastDate.getDate()),
    iso_date: pastIso,
    month_label: `${MONTH_NAMES_ID[pastDate.getMonth()]} ${pastDate.getFullYear()}`,
    short_label: `${pastDate.getDate()} ${MONTH_SHORT_ID[pastDate.getMonth()]}`,
    time: "09.00–10.00 WIB",
    start_time: "09.00",
    slot_key: buildSlotKey(thirdTeacher.name, pastIso, "09.00"),
    status: "completed",
    is_dummy: true,
    completed_at: pastDate.toISOString(),
    created_at: pastDate.toISOString(),
  });

  saveBookings([...newSeeds, ...current]);
}

export function resetDemoBookings(students = []) {
  localStorage.removeItem(SEEDED_STUDENTS_KEY);
  localStorage.setItem(SEEDED_INIT_KEY, "1");
  saveBookings(buildDefaultDemoBookings());
  if (students.length > 0) {
    ensureDemoBookingsForStudents(students);
  }
}

function generateBookingCode(isoDate, existingCount) {
  const num = String(existingCount + 1).padStart(3, "0");
  const dd = isoDate.slice(8, 10);
  const mm = isoDate.slice(5, 7);
  const yy = isoDate.slice(2, 4);
  return `LN-${dd}${mm}${yy}-${num}`;
}

export function addBooking({
  studentId,
  studentName,
  therapist,
  service = "Terapi Wicara",
  room = "Ruang Terapi 01",
  day,
  date,
  isoDate,
  monthLabel,
  shortLabel,
  time,
}) {
  const current = getBookings();
  const startTime = extractStartTime(time);

  if (isoDate && isSlotPast(isoDate, startTime)) {
    throw new Error("Waktu sesi ini sudah lewat. Silakan pilih jadwal yang akan datang.");
  }

  const slotKeyTarget = isoDate || date;
  if (isSlotBooked(current, therapist, slotKeyTarget, startTime)) {
    throw new Error("Slot jadwal ini sudah terbooking. Silakan pilih slot lain.");
  }

  const resolvedIso = isoDate || toLocalIsoDate(new Date());
  const record = {
    id: generateBookingCode(resolvedIso, current.length),
    student_id: studentId || "",
    student_name: studentName || "Siswa Terdaftar",
    therapist,
    service,
    room,
    day,
    date,
    iso_date: resolvedIso,
    month_label: monthLabel || "Desember 2026",
    short_label: shortLabel || `${Number(date)} Des`,
    time,
    start_time: startTime,
    slot_key: buildSlotKey(therapist, slotKeyTarget, startTime),
    status: "booked",
    is_dummy: false,
    created_at: new Date().toISOString(),
  };

  saveBookings([record, ...current]);
  return record;
}

export function cancelBooking(bookingId) {
  const current = getBookings();
  const target = current.find((item) => item.id === bookingId);
  if (!target) {
    throw new Error("Data jadwal booking tidak ditemukan.");
  }

  const effectiveStatus = getEffectiveBookingStatus(target);
  if (effectiveStatus === "completed") {
    throw new Error("Jadwal yang sudah selesai tidak dapat dibatalkan.");
  }
  if (effectiveStatus === "cancelled") {
    throw new Error("Jadwal ini sudah dibatalkan sebelumnya.");
  }

  const next = current.map((item) =>
    item.id === bookingId
      ? { ...item, status: "cancelled", cancelled_at: new Date().toISOString() }
      : item,
  );
  saveBookings(next);
  return next;
}

export function completeBooking(bookingId) {
  const current = getBookings();
  const target = current.find((item) => item.id === bookingId);
  if (!target) {
    throw new Error("Data jadwal booking tidak ditemukan.");
  }
  if (target.status === "cancelled") {
    throw new Error("Jadwal yang sudah dibatalkan tidak bisa ditandai selesai.");
  }
  if (target.status === "completed") {
    return current;
  }

  const next = current.map((item) =>
    item.id === bookingId
      ? { ...item, status: "completed", completed_at: new Date().toISOString() }
      : item,
  );
  saveBookings(next);
  return next;
}

export function useBookings() {
  const [bookings, setBookings] = useState(() => getBookings());

  useEffect(() => {
    const sync = () => setBookings(getBookings());
    window.addEventListener(BOOKINGS_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BOOKINGS_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    bookings,
    activeBookings: bookings.filter(
      (b) => getEffectiveBookingStatus(b) === "booked",
    ),
    completedBookings: bookings.filter(
      (b) => getEffectiveBookingStatus(b) === "completed",
    ),
    addBooking,
    cancelBooking,
    completeBooking,
    resetDemoBookings,
  };
}
