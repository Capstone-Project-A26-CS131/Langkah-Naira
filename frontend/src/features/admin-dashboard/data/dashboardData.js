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

export const dashboardStats = [
  {
    id: "students",
    label: "Siswa Terdaftar",
    value: "0",
    accentBorder: "border-l-[#EE726F]",
    iconBg: "bg-[#FFF0EF]",
    iconColor: "text-[#EE726F]",
  },
  {
    id: "sessions",
    label: "Sesi Terjadwal",
    value: "0",
    accentBorder: "border-l-[#5B4B9A]",
    iconBg: "bg-[#F2EFFA]",
    iconColor: "text-[#5B4B9A]",
  },
  {
    id: "therapists",
    label: "Guru Terapis Aktif",
    value: "0",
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
