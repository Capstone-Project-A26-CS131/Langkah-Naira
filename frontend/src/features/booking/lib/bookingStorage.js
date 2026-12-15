import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { getAuthConfig, getAuthToken, API_URL } from "../../../lib/backendApi";
import { getFriendlyApiError } from "../../../lib/apiError";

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
const BOOKINGS_UPDATED_EVENT = "ln:bookings-updated";

function pad2(num) {
  return String(num).padStart(2, "0");
}

export function toLocalIsoDate(dateObj) {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
}

function getActiveMonday(weekOffset = 0) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayOfWeek = base.getDay();
  let diffToMonday = dayOfWeek === 0 ? 1 : dayOfWeek === 6 ? 2 : 1 - dayOfWeek;
  diffToMonday += weekOffset * 7;
  base.setDate(base.getDate() + diffToMonday);
  return base;
}

export function getWeekDays(weekOffset = 0) {
  const monday = getActiveMonday(weekOffset);
  return Array.from({ length: 5 }, (_, idx) => {
    const date = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + idx,
    );
    return {
      day: DAY_NAMES_SHORT[date.getDay()],
      date: pad2(date.getDate()),
      isoDate: toLocalIsoDate(date),
      monthLabel: `${MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`,
      shortLabel: `${date.getDate()} ${MONTH_SHORT_ID[date.getMonth()]}`,
      fullDateLabel: `${date.getDate()} ${MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`,
    };
  });
}

export function formatWeekRangeLabel(days = []) {
  if (days.length === 0) return "";
  const first = days[0];
  const last = days[days.length - 1];
  const [, firstMonth] = first.isoDate.split("-");
  const [, lastMonth] = last.isoDate.split("-");
  if (firstMonth === lastMonth) {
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
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = startTime.split(".").map(Number);
  if (!year || !month || !day || Number.isNaN(hour)) return false;
  const slotStart = new Date(year, month - 1, day, hour, minute || 0, 0, 0);
  return slotStart.getTime() <= Date.now();
}

export function isBookingPast(booking) {
  if (!booking?.iso_date) return false;
  const startTime = booking.start_time || extractStartTime(booking.time);
  const [year, month, day] = booking.iso_date.split("-").map(Number);
  const [hour, minute] = startTime.split(".").map(Number);
  if (!year || !month || !day || Number.isNaN(hour)) return false;
  const sessionEnd = new Date(year, month - 1, day, hour + 1, minute || 0, 0, 0);
  return sessionEnd.getTime() <= Date.now();
}

export function getEffectiveBookingStatus(booking) {
  if (!booking) return "booked";
  if (booking.api_status === "confirmed") return "booked";
  if (booking.status === "cancelled") return "cancelled";
  if (booking.status === "completed") return "completed";
  if (isBookingPast(booking)) return "completed";
  return "booked";
}

function mapApiBooking(row) {
  const isoDate = String(row.slot_date || "").slice(0, 10);
  const [year, month, day] = isoDate.split("-").map(Number);
  const startTime = String(row.start_time || "").slice(0, 5).replace(":", ".");
  const endTime = String(row.end_time || "").slice(0, 5).replace(":", ".");
  const dateObj = year && month && day ? new Date(year, month - 1, day) : new Date();
  const status =
    row.status === "cancelled"
      ? "cancelled"
      : row.status === "completed"
        ? "completed"
        : "booked";

  return {
    id: row.id,
    student_id: row.student_id,
    student_name: row.student_name || "Siswa",
    therapist_id: row.therapist_id,
    therapist: row.therapist_name || "Terapis",
    service: row.service_type || row.specialty || "Terapi",
    room: row.room || "",
    slot_id: row.slot_id,
    slot_key: buildSlotKey(row.therapist_id, isoDate, startTime),
    day: DAY_NAMES_SHORT[dateObj.getDay()],
    date: pad2(day || dateObj.getDate()),
    iso_date: isoDate,
    month_label: `${MONTH_NAMES_ID[dateObj.getMonth()]} ${dateObj.getFullYear()}`,
    short_label: `${dateObj.getDate()} ${MONTH_SHORT_ID[dateObj.getMonth()]}`,
    time: `${startTime}–${endTime} WIB`,
    start_time: startTime,
    status,
    api_status: row.status,
    is_dummy: false,
    created_at: row.created_at,
  };
}

export function useBookings({ enabled = true } = {}) {
  const usingApi = Boolean(getAuthToken());
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");

  // Polling config (can be overridden via env or props later)
  const REFRESH_INTERVAL_MS = 30000; // 30 seconds

  const refreshBookings = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setBookings([]);
      setError("Silakan masuk untuk memuat data booking dari server.");
      return;
    }

    try {
      const response = await axios.get(
        `${API_URL}/api/bookings`,
        getAuthConfig(token),
      );
      const rows = response.data?.data;
      if (!Array.isArray(rows)) {
        throw new Error("Respons daftar booking dari server tidak valid.");
      }
      setBookings(rows.map(mapApiBooking));
      setError("");
    } catch (requestError) {
      setBookings([]);
      setError(getFriendlyApiError(requestError, "Gagal memuat riwayat booking."));
    }
  }, []);

  // Initial load + event listeners (always run when usingApi, regardless of enabled)
  useEffect(() => {
    if (!usingApi) return;
    refreshBookings();
    window.addEventListener(BOOKINGS_UPDATED_EVENT, refreshBookings);
    window.addEventListener("storage", refreshBookings);
    return () => {
      window.removeEventListener(BOOKINGS_UPDATED_EVENT, refreshBookings);
      window.removeEventListener("storage", refreshBookings);
    };
  }, [refreshBookings, usingApi]);

  // Polling interval (auto-refresh) — only when enabled
  useEffect(() => {
    if (!usingApi || !enabled) return;

    const intervalId = setInterval(() => {
      refreshBookings();
    }, REFRESH_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [usingApi, enabled, refreshBookings]);

  const createBookingRecord = async (booking) => {
    if (!getAuthToken()) {
      throw new Error("Silakan masuk untuk membuat booking.");
    }
    if (!booking.slotId) {
      throw new Error("Slot booking dari server tidak ditemukan. Muat ulang jadwal.");
    }

    try {
      const response = await axios.post(
        `${API_URL}/api/bookings`,
        {
          student_id: booking.studentId,
          slot_id: booking.slotId,
          service_type: booking.service || "Terapi",
        },
        getAuthConfig(),
      );
      const record = mapApiBooking(response.data?.data);
      setBookings((current) => [record, ...current]);
      setError("");
      window.dispatchEvent(new CustomEvent(BOOKINGS_UPDATED_EVENT));
      return record;
    } catch (requestError) {
      throw new Error(
        getFriendlyApiError(requestError, "Gagal menyimpan jadwal booking."),
      );
    }
  };

  const updateBookingStatus = async (bookingId, status) => {
    if (!getAuthToken()) {
      throw new Error("Silakan masuk untuk memperbarui status booking.");
    }

    try {
      await axios.patch(
        `${API_URL}/api/bookings/${bookingId}/status`,
        { status },
        getAuthConfig(),
      );
      setBookings((current) =>
        current.map((booking) =>
          booking.id === bookingId
            ? {
                ...booking,
                status: status === "cancelled" ? "cancelled" : "completed",
                api_status: status,
              }
            : booking,
        ),
      );
      setError("");
      window.dispatchEvent(new CustomEvent(BOOKINGS_UPDATED_EVENT));
    } catch (requestError) {
      throw new Error(
        getFriendlyApiError(requestError, "Gagal memperbarui status booking."),
      );
    }
  };

  return {
    bookings,
    activeBookings: bookings.filter(
      (booking) => getEffectiveBookingStatus(booking) === "booked",
    ),
    completedBookings: bookings.filter(
      (booking) => getEffectiveBookingStatus(booking) === "completed",
    ),
    addBooking: createBookingRecord,
    cancelBooking: (bookingId) => updateBookingStatus(bookingId, "cancelled"),
    completeBooking: (bookingId) => updateBookingStatus(bookingId, "completed"),
    error,
    refreshBookings,
    usingApi,
  };
}
