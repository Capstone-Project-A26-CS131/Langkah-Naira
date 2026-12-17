import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { getAuthConfig, getAuthToken, API_URL } from "../../../lib/backendApi";
import { getFriendlyApiError } from "../../../lib/apiError";

const DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];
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
const REFRESH_INTERVAL_MS = 30000;
const STALE_TIME_MS = 10000;

function pad2(num) {
  return String(num).padStart(2, "0");
}

export function toLocalIsoDate(dateObj) {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
}

function getActiveMonday(weekOffset = 0) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayOfWeek = base.getDay(); // 0=Min, 1=Sen, 2=Sel, 3=Rab, 4=Kam, 5=Jum, 6=Sab

  // Jika hari ini Kamis (4), Jumat (5), Sabtu (6), atau Minggu (0),
  // langsung arahkan ke Senin berikutnya karena jadwal Senin-Rabu minggu ini sudah lewat.
  let diffToMonday;
  if (dayOfWeek === 0) {
    diffToMonday = 1;
  } else if (dayOfWeek >= 4) {
    diffToMonday = 8 - dayOfWeek;
  } else {
    diffToMonday = 1 - dayOfWeek;
  }

  diffToMonday += weekOffset * 7;
  base.setDate(base.getDate() + diffToMonday);
  return base;
}

export function getWeekDays(weekOffset = 0, serviceType = "") {
  const monday = getActiveMonday(weekOffset);
  const normalizedSvc = String(serviceType || "")
    .trim()
    .toLowerCase();

  // Jika Terapi ABA atau Terapi Wicara, hanya tampilkan Hari Senin (1 hari)
  const daysCount =
    normalizedSvc.includes("aba") || normalizedSvc.includes("wicara") ? 1 : 3;

  return Array.from({ length: daysCount }, (_, idx) => {
    const date = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + idx,
    );
    return {
      day: DAY_NAMES[date.getDay()],
      date: pad2(date.getDate()),
      isoDate: toLocalIsoDate(date),
      monthLabel: `${MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`,
      shortLabel: `${date.getDate()} ${MONTH_SHORT_ID[date.getMonth()]}`,
      fullDateLabel: `${date.getDate()} ${MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`,
    };
  });
}

export function getMonthMondays(cycleOffset = 0) {
  // Setiap 1 halaman = 4 pekan (4 hari Senin berturut-turut)
  const startMonday = getActiveMonday(cycleOffset * 4);

  return Array.from({ length: 4 }, (_, idx) => {
    const date = new Date(
      startMonday.getFullYear(),
      startMonday.getMonth(),
      startMonday.getDate() + idx * 7,
    );
    return {
      day: DAY_NAMES[date.getDay()], // "Sen"
      date: pad2(date.getDate()),
      isoDate: toLocalIsoDate(date),
      monthLabel: `${MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`,
      shortLabel: `${date.getDate()} ${MONTH_SHORT_ID[date.getMonth()]}`,
      fullDateLabel: `${date.getDate()} ${MONTH_NAMES_ID[date.getMonth()]} ${date.getFullYear()}`,
      weekBadge: `Pekan ${idx + 1}`,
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

function computeSessionEndMs(isoDate, startTime) {
  if (!isoDate || !startTime) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = startTime.split(".").map(Number);
  if (!year || !month || !day || Number.isNaN(hour)) return null;
  return new Date(year, month - 1, day, hour + 1, minute || 0, 0, 0).getTime();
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
  if (typeof booking.session_end_ms === "number") {
    return booking.session_end_ms <= Date.now();
  }
  const startTime = booking.start_time || extractStartTime(booking.time);
  const sessionEndMs = computeSessionEndMs(booking.iso_date, startTime);
  return sessionEndMs !== null ? sessionEndMs <= Date.now() : false;
}

export function getEffectiveBookingStatus(booking) {
  if (!booking) return "booked";
  if (booking.api_status === "confirmed") return "booked";
  if (booking.status === "cancelled") return "cancelled";
  if (booking.status === "completed") return "completed";
  if (booking.status === "no_show") return "no_show";
  if (booking.status === "switched") return "switched";
  if (isBookingPast(booking)) return "completed";
  return "booked";
}

function mapApiBookingStatus(apiStatus) {
  if (apiStatus === "cancelled") return "cancelled";
  if (apiStatus === "completed") return "completed";
  if (apiStatus === "no_show") return "no_show";
  if (apiStatus === "switched") return "switched";
  return "booked";
}

function mapApiBooking(row) {
  const isoDate = String(row.slot_date || "").slice(0, 10);
  const [year, month, day] = isoDate.split("-").map(Number);
  const startTime = String(row.start_time || "")
    .slice(0, 5)
    .replace(":", ".");
  const endTime = String(row.end_time || "")
    .slice(0, 5)
    .replace(":", ".");
  const dateObj =
    year && month && day ? new Date(year, month - 1, day) : new Date();
  const status = mapApiBookingStatus(row.status);
  const sessionEndMs = computeSessionEndMs(isoDate, startTime);

  return {
    id: row.id,
    booking_code: row.booking_code,
    student_id: row.student_id,
    student_name: row.student_name || "Siswa",
    therapist_id: row.therapist_id,
    therapist: row.therapist_name || "Terapis",
    service: row.service_type || row.specialty || "Terapi",
    room: row.room || "",
    slot_id: row.slot_id,
    slot_key: buildSlotKey(row.therapist_id, isoDate, startTime),
    day: DAY_NAMES[dateObj.getDay()],
    date: pad2(day || dateObj.getDate()),
    iso_date: isoDate,
    month_label: `${MONTH_NAMES_ID[dateObj.getMonth()]} ${dateObj.getFullYear()}`,
    short_label: `${dateObj.getDate()} ${MONTH_SHORT_ID[dateObj.getMonth()]}`,
    time: `${startTime}–${endTime} WIB`,
    start_time: startTime,
    session_end_ms: sessionEndMs,
    status,
    api_status: row.status,
    is_dummy: false,
    created_at: row.created_at,
  };
}

const store = {
  token: "",
  bookings: [],
  loading: false,
  refreshing: false,
  error: "",
  lastFetchedAt: 0,
};

const listeners = new Set();
let inFlightPromise = null;
let inFlightToken = "";
let enabledPollingConsumers = 0;
let pollingIntervalId = null;
let globalListenersAttached = false;

function notifyListeners() {
  const snapshot = {
    bookings: store.bookings,
    loading: store.loading,
    refreshing: store.refreshing,
    error: store.error,
  };
  listeners.forEach((listener) => listener(snapshot));
}

function syncStoreToken() {
  const currentToken = getAuthToken();
  if (currentToken === store.token) return currentToken;

  store.token = currentToken;
  store.bookings = [];
  store.loading = false;
  store.refreshing = false;
  store.error = currentToken
    ? ""
    : "Silakan masuk untuk memuat data booking dari server.";
  store.lastFetchedAt = 0;
  inFlightPromise = null;
  inFlightToken = "";
  notifyListeners();
  return currentToken;
}

async function fetchSharedBookings({ force = false } = {}) {
  const token = syncStoreToken();
  if (!token) {
    store.bookings = [];
    store.loading = false;
    store.refreshing = false;
    store.error = "Silakan masuk untuk memuat data booking dari server.";
    notifyListeners();
    return [];
  }

  if (
    !force &&
    store.lastFetchedAt > 0 &&
    Date.now() - store.lastFetchedAt < STALE_TIME_MS
  ) {
    return store.bookings;
  }

  if (inFlightPromise && inFlightToken === token) {
    return inFlightPromise;
  }

  const hasExistingData = store.lastFetchedAt > 0 || store.bookings.length > 0;
  store.loading = !hasExistingData;
  store.refreshing = hasExistingData;
  notifyListeners();

  inFlightToken = token;
  inFlightPromise = (async () => {
    try {
      const response = await axios.get(
        `${API_URL}/api/bookings`,
        getAuthConfig(token),
      );
      const rows = response.data?.data;
      if (!Array.isArray(rows)) {
        throw new Error("Respons daftar booking dari server tidak valid.");
      }
      if (getAuthToken() !== token) return store.bookings;

      store.bookings = rows.map(mapApiBooking);
      store.error = "";
      store.lastFetchedAt = Date.now();
      return store.bookings;
    } catch (requestError) {
      if (getAuthToken() !== token) return store.bookings;
      if (!hasExistingData) {
        store.bookings = [];
      }
      store.error = getFriendlyApiError(
        requestError,
        "Gagal memuat riwayat booking.",
      );
      return store.bookings;
    } finally {
      if (inFlightToken === token) {
        inFlightPromise = null;
        inFlightToken = "";
        store.loading = false;
        store.refreshing = false;
        notifyListeners();
      }
    }
  })();

  return inFlightPromise;
}

function handleStorageSync() {
  const prevToken = store.token;
  const currentToken = syncStoreToken();
  if (currentToken && (currentToken !== prevToken || listeners.size > 0)) {
    fetchSharedBookings({ force: true });
  }
}

function handleVisibilityChange() {
  if (
    typeof document === "undefined" ||
    document.visibilityState !== "visible"
  ) {
    return;
  }
  if (enabledPollingConsumers > 0 && getAuthToken()) {
    const isStale =
      store.lastFetchedAt === 0 ||
      Date.now() - store.lastFetchedAt >= REFRESH_INTERVAL_MS;
    if (isStale) {
      fetchSharedBookings({ force: true });
    }
  }
}

function updateGlobalSubscriptions() {
  if (typeof window === "undefined") return;

  if (listeners.size > 0 && !globalListenersAttached) {
    window.addEventListener("storage", handleStorageSync);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    globalListenersAttached = true;
  } else if (listeners.size === 0 && globalListenersAttached) {
    window.removeEventListener("storage", handleStorageSync);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    globalListenersAttached = false;
  }

  if (enabledPollingConsumers > 0 && getAuthToken()) {
    if (!pollingIntervalId) {
      pollingIntervalId = window.setInterval(() => {
        if (
          typeof document === "undefined" ||
          document.visibilityState === "visible"
        ) {
          fetchSharedBookings({ force: true });
        }
      }, REFRESH_INTERVAL_MS);
    }
  } else if (pollingIntervalId) {
    window.clearInterval(pollingIntervalId);
    pollingIntervalId = null;
  }
}

export function useBookings({ enabled = true, autoFetch = true } = {}) {
  const usingApi = Boolean(getAuthToken());
  const [snapshot, setSnapshot] = useState(() => {
    syncStoreToken();
    return {
      bookings: store.bookings,
      loading: store.loading,
      refreshing: store.refreshing,
      error: store.error,
    };
  });

  const refreshBookings = useCallback(async (options) => {
    const force =
      options && typeof options === "object" && "force" in options
        ? Boolean(options.force)
        : true;
    return fetchSharedBookings({ force });
  }, []);

  useEffect(() => {
    const listener = (nextSnapshot) => {
      setSnapshot(nextSnapshot);
    };
    listeners.add(listener);
    syncStoreToken();
    setSnapshot({
      bookings: store.bookings,
      loading: store.loading,
      refreshing: store.refreshing,
      error: store.error,
    });

    if (usingApi && autoFetch) {
      fetchSharedBookings({ force: false });
    }
    updateGlobalSubscriptions();

    return () => {
      listeners.delete(listener);
      updateGlobalSubscriptions();
    };
  }, [usingApi, autoFetch]);

  useEffect(() => {
    if (!usingApi || !enabled) return undefined;
    enabledPollingConsumers += 1;
    updateGlobalSubscriptions();
    if (
      autoFetch &&
      store.lastFetchedAt > 0 &&
      Date.now() - store.lastFetchedAt >= REFRESH_INTERVAL_MS
    ) {
      fetchSharedBookings({ force: true });
    }
    return () => {
      enabledPollingConsumers = Math.max(0, enabledPollingConsumers - 1);
      updateGlobalSubscriptions();
    };
  }, [usingApi, enabled, autoFetch]);

  const createBookingRecord = useCallback(async (booking) => {
    if (!getAuthToken()) {
      throw new Error("Silakan masuk untuk membuat booking.");
    }
    if (!booking.slotId) {
      throw new Error(
        "Slot booking dari server tidak ditemukan. Muat ulang jadwal.",
      );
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
      store.bookings = [
        record,
        ...store.bookings.filter((item) => item.id !== record.id),
      ];
      store.error = "";
      store.lastFetchedAt = Date.now();
      notifyListeners();
      window.dispatchEvent(new CustomEvent(BOOKINGS_UPDATED_EVENT));
      return record;
    } catch (requestError) {
      throw new Error(
        getFriendlyApiError(requestError, "Gagal menyimpan jadwal booking."),
      );
    }
  }, []);

  const updateBookingStatus = useCallback(async (bookingId, status) => {
    if (!getAuthToken()) {
      throw new Error("Silakan masuk untuk memperbarui status booking.");
    }

    try {
      await axios.patch(
        `${API_URL}/api/bookings/${bookingId}/status`,
        { status },
        getAuthConfig(),
      );
      const mappedStatus = mapApiBookingStatus(status);
      store.bookings = store.bookings.map((booking) =>
        booking.id === bookingId
          ? {
              ...booking,
              status: mappedStatus,
              api_status: status,
            }
          : booking,
      );
      store.error = "";
      store.lastFetchedAt = Date.now();
      notifyListeners();
      window.dispatchEvent(new CustomEvent(BOOKINGS_UPDATED_EVENT));
    } catch (requestError) {
      throw new Error(
        getFriendlyApiError(requestError, "Gagal memperbarui status booking."),
      );
    }
  }, []);

  const cancelBooking = useCallback(
    (bookingId) => updateBookingStatus(bookingId, "cancelled"),
    [updateBookingStatus],
  );
  const completeBooking = useCallback(
    (bookingId) => updateBookingStatus(bookingId, "completed"),
    [updateBookingStatus],
  );

  const activeBookings = useMemo(
    () =>
      snapshot.bookings.filter(
        (booking) => getEffectiveBookingStatus(booking) === "booked",
      ),
    [snapshot.bookings],
  );

  const completedBookings = useMemo(
    () =>
      snapshot.bookings.filter(
        (booking) => getEffectiveBookingStatus(booking) === "completed",
      ),
    [snapshot.bookings],
  );

  return {
    bookings: snapshot.bookings,
    loading: snapshot.loading,
    refreshing: snapshot.refreshing,
    activeBookings,
    completedBookings,
    addBooking: createBookingRecord,
    cancelBooking,
    completeBooking,
    error: snapshot.error,
    refreshBookings,
    usingApi,
  };
}
