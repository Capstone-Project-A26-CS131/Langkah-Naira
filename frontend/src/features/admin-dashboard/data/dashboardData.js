import syntheticDataset from "../../../data/syntheticDataset.json";

export const SERVICE_META = {
  "Terapi ABA": {
    room: "Ruang Terapi ABA 1",
    scheduleDays: "Senin (Pekan 1–4) · 08.00–11.30 WIB",
    maxSlots: 15,
  },
  "Sensory Integration (SI)": {
    room: "Ruang Sensory Integration (SI)",
    scheduleDays: "Senin – Rabu · 08.00–11.30 WIB",
    maxSlots: 15,
  },
  "Terapi Wicara": {
    room: "Ruang Terapi Wicara 1",
    scheduleDays: "Senin (Pekan 1–4) · 08.00–10.40 WIB",
    maxSlots: 15,
  },
};

const SERVICE_KEYS = Object.keys(SERVICE_META);

const ACCENT_PALETTE = [
  { accentCls: "bg-[#EFE5FB] text-[#5B4B9A]", barCls: "bg-[#5B4B9A]" },
  { accentCls: "bg-[#E9F9EF] text-[#1E974B]", barCls: "bg-[#22B559]" },
  { accentCls: "bg-[#E0F2FE] text-[#0077B6]", barCls: "bg-[#0077B6]" },
  { accentCls: "bg-[#FFF7DC] text-[#B8860B]", barCls: "bg-[#F5BE1A]" },
  { accentCls: "bg-[#FFF0EF] text-[#EE726F]", barCls: "bg-[#EE726F]" },
];

function getInitials(fullName = "") {
  const baseName = String(fullName).split(",")[0].trim();
  const words = baseName.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return baseName.slice(0, 2).toUpperCase() || "GR";
}

function formatJabatanLabel(role = "") {
  const clean = String(role).trim();
  const lower = clean.toLowerCase();
  if (lower === "wakasek" || lower === "wakil kepala sekolah") return "Wakasek";
  if (lower === "kepsek" || lower === "kepala sekolah") return "Kepsek";
  return clean || "Staf";
}

export const syntheticEmployees = syntheticDataset.employees || [];
export const syntheticTeachers = syntheticDataset.teachers || [];
export const syntheticStudents = syntheticDataset.students || [];
export const syntheticSchedules = syntheticDataset.schedules || [];
export const dsRooms = syntheticDataset.rooms || [];
export const dsKpiSummary = syntheticDataset.kpi_summary || null;
export const dsAnalysisPeriod = syntheticDataset.analysis_period || "";

export const therapistsQuota = syntheticTeachers.map((teacher, idx) => {
  const specialty = SERVICE_META[teacher.specialty]
    ? teacher.specialty
    : SERVICE_KEYS[idx % SERVICE_KEYS.length];
  const meta = SERVICE_META[specialty];
  const palette = ACCENT_PALETTE[idx % ACCENT_PALETTE.length];
  const maxSlots = Number(teacher.weekly_capacity) || meta.maxSlots;
  const utilizationPct = Number(teacher.utilization_pct || 0);
  const usedSlots = Math.min(
    maxSlots,
    Math.max(0, Math.round((utilizationPct / 100) * maxSlots)),
  );

  return {
    id: teacher.terapis_id || `TRP-${String(idx + 1).padStart(3, "0")}`,
    nip: teacher.nip,
    name: teacher.name,
    nickname: teacher.nickname,
    jabatan: formatJabatanLabel(teacher.role),
    canTeach: true,
    isPractitioner: true,
    isManagement: false,
    initials: getInitials(teacher.name),
    specialty,
    room: teacher.room || meta.room,
    scheduleDays: meta.scheduleDays,
    phone: teacher.phone,
    email: teacher.email,
    education: teacher.education,
    joinedAt: teacher.joined_at,
    dailyCapacity: Number(teacher.daily_capacity) || 5,
    utilizationPct,
    usedSlots,
    maxSlots,
    status: usedSlots >= maxSlots ? "Penuh" : "Tersedia",
    accentCls: palette.accentCls,
    barCls: palette.barCls,
  };
});

export const employeesData = syntheticEmployees.map((emp, idx) => {
  const matchedTherapist = therapistsQuota.find((t) => t.nip === emp.nip);
  if (matchedTherapist) {
    return matchedTherapist;
  }
  const palette = ACCENT_PALETTE[idx % ACCENT_PALETTE.length];
  const isPractitioner = Boolean(emp.is_practitioner);
  return {
    id: emp.terapis_id || `EMP-${String(idx + 1).padStart(3, "0")}`,
    nip: emp.nip,
    name: emp.name,
    nickname: emp.nickname,
    jabatan: formatJabatanLabel(emp.role),
    canTeach: false,
    isPractitioner,
    isManagement: !isPractitioner,
    initials: getInitials(emp.name),
    specialty: emp.specialty || "",
    room: emp.room || "",
    scheduleDays: isPractitioner ? "Sesuai jadwal pendampingan / asesmen" : "",
    phone: emp.phone,
    email: emp.email,
    education: emp.education,
    joinedAt: emp.joined_at,
    dailyCapacity: Number(emp.daily_capacity) || 0,
    utilizationPct: Number(emp.utilization_pct || 0),
    usedSlots: 0,
    maxSlots: 0,
    status: isPractitioner ? "Praktisi Pendamping" : "Non-Pengajar",
    accentCls: palette.accentCls,
    barCls: palette.barCls,
  };
});

export const dashboardStats = [
  {
    id: "students",
    label: "Siswa Terdaftar",
    value: String(syntheticDataset.summary?.total_students ?? syntheticStudents.length),
    accentBorder: "border-l-[#EE726F]",
    iconBg: "bg-[#FFF0EF]",
    iconColor: "text-[#EE726F]",
  },
  {
    id: "sessions",
    label: "Sesi Terjadwal",
    value: String(syntheticDataset.summary?.total_master_sessions ?? syntheticSchedules.length),
    accentBorder: "border-l-[#5B4B9A]",
    iconBg: "bg-[#F2EFFA]",
    iconColor: "text-[#5B4B9A]",
  },
  {
    id: "therapists",
    label: "Guru Terapis Aktif",
    value: String(syntheticDataset.summary?.total_teachers ?? therapistsQuota.length),
    accentBorder: "border-l-[#F5BE1A]",
    iconBg: "bg-[#FFF9E6]",
    iconColor: "text-[#E5A900]",
  },
  {
    id: "pending",
    label: "Perlu Verifikasi",
    value: "0",
    accentBorder: "border-l-[#22B559]",
    iconBg: "bg-[#E9F9EF]",
    iconColor: "text-[#22B559]",
  },
];

export const initialStudents = syntheticStudents.map((student, idx) => {
  const firstSchedule = syntheticSchedules.find((sch) => sch.nis === student.nis);
  const assignedTeacher =
    therapistsQuota.find((t) => t.specialty === firstSchedule?.service) ||
    therapistsQuota[idx % therapistsQuota.length];

  return {
    id: student.siswa_id || `NIS-${student.nis}`,
    nis: student.nis,
    name: student.name,
    registered: syntheticDataset.academic_year || "TA Ganjil 2026/2027",
    diagnosis: student.diagnosis,
    therapist: assignedTeacher?.name || "Belum ditentukan",
    date: firstSchedule ? firstSchedule.day_week : "Belum terjadwal",
    time: firstSchedule ? `${firstSchedule.time} WIB` : "-",
    status: firstSchedule ? "Terkonfirmasi" : "Belum terjadwal",
    room: assignedTeacher ? SERVICE_META[assignedTeacher.specialty]?.room : "-",
  };
});

export const calendarDays = [
  { day: "01", highlight: "green-circle" },
  { day: "02" },
  { day: "03" },
  { day: "04" },
  { day: "05" },
  { day: "06" },
  { day: "07" },
  { day: "08" },
  { day: "09" },
  { day: "10" },
  { day: "11" },
  { day: "12" },
  { day: "13" },
  { day: "14" },
  { day: "15" },
  { day: "16", highlight: "yellow-circle" },
  { day: "17" },
  { day: "18" },
  { day: "19" },
  { day: "20" },
  { day: "21" },
  { day: "22" },
  { day: "23" },
  { day: "24" },
  { day: "25" },
  { day: "26" },
  { day: "27", range: "start" },
  { day: "28", range: "middle" },
  { day: "29", range: "end" },
  { day: "30" },
  { day: "01", muted: true },
  { day: "02", muted: true },
  { day: "03", muted: true },
  { day: "04", muted: true },
  { day: "05", muted: true },
];

const totalSessions = Math.max(
  1,
  syntheticDataset.summary?.total_scheduled_sessions || syntheticSchedules.length,
);
const serviceCounts = syntheticDataset.summary?.service_counts || {};

const PROGRAM_COLORS = [
  {
    key: "Terapi ABA",
    label: "Terapi ABA",
    dotColor: "bg-[#5B4B9A]",
    barColor: "#5B4B9A",
    topColor: "#7565B5",
    sideColor: "#483A80",
  },
  {
    key: "Terapi Wicara",
    label: "Terapi Wicara",
    dotColor: "bg-[#22B559]",
    barColor: "#22B559",
    topColor: "#3CD073",
    sideColor: "#199446",
  },
  {
    key: "Sensory Integration (SI)",
    label: "Sensory Integration",
    dotColor: "bg-[#F5BE1A]",
    barColor: "#F5BE1A",
    topColor: "#FFD147",
    sideColor: "#D9A307",
  },
];

export const programPerformance = PROGRAM_COLORS.map((item) => {
  const count = serviceCounts[item.key] || 0;
  const percent = Math.round((count / totalSessions) * 100);
  return {
    ...item,
    sublabel: `${count} dari ${totalSessions} sesi (12 pekan)`,
    percent,
  };
});

const TOP_CARD_STYLES = [
  { cardBg: "bg-[#26B863]", badgeBg: "bg-white/25 text-white", rank: "1st" },
  { cardBg: "bg-[#5B4B9A]", badgeBg: "bg-white/20 text-white", rank: "2nd" },
  { cardBg: "bg-[#F5BC18]", badgeBg: "bg-black/15 text-white", rank: "3rd" },
];

const sessionCountsByNis = syntheticDataset.summary?.student_session_counts || {};

export const topStudents = [...syntheticStudents]
  .sort((a, b) => (sessionCountsByNis[b.nis] || 0) - (sessionCountsByNis[a.nis] || 0))
  .slice(0, 3)
  .map((student, idx) => {
    const count = sessionCountsByNis[student.nis] || 0;
    const style = TOP_CARD_STYLES[idx] || TOP_CARD_STYLES[2];
    return {
      name: student.name,
      detail: `${student.diagnosis} · NIS ${student.nis}`,
      score: `${count} Sesi`,
      rank: style.rank,
      cardBg: style.cardBg,
      badgeBg: style.badgeBg,
      initials: getInitials(student.name),
    };
  });

export const recentActivities = syntheticSchedules.slice(0, 3).map((sch, idx) => {
  const teacher =
    therapistsQuota.find((t) => t.specialty === sch.service) ||
    therapistsQuota[idx % therapistsQuota.length];
  return {
    id: idx + 1,
    title: `${sch.service} — ${sch.student_name}`,
    date: `${sch.day_week} · ${sch.time} WIB`,
    desc: `Sesi ${sch.duration_min} menit untuk siswa ${sch.diagnosis} bersama ${teacher?.name || "Terapis Naira"} (${SERVICE_META[sch.service]?.room || "Ruang Terapi"}).`,
  };
});
