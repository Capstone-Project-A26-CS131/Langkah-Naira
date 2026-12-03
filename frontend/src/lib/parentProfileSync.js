import { useEffect, useState } from "react";

const OVERRIDES_KEY = "ln_parent_profile_overrides_v1";
const ACTIVITIES_KEY = "ln_parent_profile_activities_v1";
const PROFILE_SYNC_EVENT = "ln:parent-profile-updated";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function emitUpdate() {
  window.dispatchEvent(new CustomEvent(PROFILE_SYNC_EVENT));
}

export function getParentProfileOverrides() {
  const data = readJson(OVERRIDES_KEY, {});
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

export function getParentProfileActivities() {
  const data = readJson(ACTIVITIES_KEY, []);
  return Array.isArray(data) ? data : [];
}

function normalizeEmail(email = "") {
  return String(email).trim().toLowerCase();
}

export function getOverrideForUser(user, overrides = getParentProfileOverrides()) {
  if (!user) return null;
  const emailKey = normalizeEmail(user.email || user.parent_email);
  const idKey = user.id || user.parent_id;
  return (idKey && overrides[idKey]) || (emailKey && overrides[emailKey]) || null;
}

export function recordParentProfileUpdate({
  user,
  name,
  phone,
  persistedOnServer = false,
}) {
  const emailKey = normalizeEmail(user?.email);
  const idKey = user?.id || "";
  const nowIso = new Date().toISOString();

  const overrides = { ...getParentProfileOverrides() };
  if (persistedOnServer) {
    if (emailKey) delete overrides[emailKey];
    if (idKey) delete overrides[idKey];
  } else {
    const entry = {
      name,
      phone: phone || "",
      email: emailKey,
      updated_at: nowIso,
    };
    if (emailKey) overrides[emailKey] = entry;
    if (idKey) overrides[idKey] = entry;
  }
  localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));

  const timeLabel = new Date(nowIso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const activity = {
    id: `parent-profile-${Date.now()}`,
    title: `Update Profil Wali — ${name}`,
    date: `${timeLabel} WIB`,
    desc: `Data kontak wali diperbarui${phone ? ` (No. WA/HP: ${phone})` : ""}${
      persistedOnServer ? "." : " (tersinkron lokal)."
    }`,
  };
  const nextActivities = [activity, ...getParentProfileActivities()].slice(0, 5);
  localStorage.setItem(ACTIVITIES_KEY, JSON.stringify(nextActivities));

  emitUpdate();
}

export function applyParentProfileOverride(
  student,
  overrides = getParentProfileOverrides(),
) {
  if (!student) return student;
  const emailKey = normalizeEmail(student.parent_email);
  const idKey = student.parent_id;
  const match = (idKey && overrides[idKey]) || (emailKey && overrides[emailKey]);
  if (!match) return student;

  return {
    ...student,
    parent_name: match.name || student.parent_name,
    parent_phone: match.phone !== undefined ? match.phone : student.parent_phone,
  };
}

export function useParentProfileSync() {
  const [state, setState] = useState(() => ({
    overrides: getParentProfileOverrides(),
    activities: getParentProfileActivities(),
  }));

  useEffect(() => {
    const sync = () => {
      setState({
        overrides: getParentProfileOverrides(),
        activities: getParentProfileActivities(),
      });
    };
    window.addEventListener(PROFILE_SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PROFILE_SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return state;
}
