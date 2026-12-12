/**
 * Helper client-side untuk fitur pesan pelengkap data (follow-up) WhatsApp.
 * Menyediakan fallback lokal agar frontend dapat langsung berfungsi tanpa menunggu backend.
 */

const FIELD_LABELS = {
  child_name: "nama lengkap anak",
  birth_place: "tempat lahir anak",
  birth_date: "tanggal lahir anak",
  special_needs_diagnosis: "keluhan atau kondisi yang dialami anak",
  living_with: "dengan siapa anak tinggal",
  parent_phone: "nomor WhatsApp yang bisa dihubungi",
};

const FIELD_ORDER = [
  "child_name",
  "birth_place",
  "birth_date",
  "special_needs_diagnosis",
  "living_with",
  "parent_phone",
];

function formatFieldList(fields) {
  const labels = FIELD_ORDER.filter((name) => fields.includes(name)).map(
    (name) => FIELD_LABELS[name],
  );
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} dan ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")} dan ${labels[labels.length - 1]}`;
}

export function generateLocalFollowupMessage(missingFields = []) {
  if (!missingFields || missingFields.length === 0) {
    return "Semua data pendaftaran sudah lengkap.";
  }
  const fieldText = formatFieldList(missingFields);
  return `Halo Bapak/Ibu, boleh dibantu informasi ${fieldText} untuk melengkapi pendaftaran di LK Naira Kencana? Terima kasih.`;
}

export async function fetchAiFollowupMessage(missingFields = []) {
  try {
    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";
    const response = await fetch(`${apiUrl}/api/ai/suggest-followup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ missing_fields: missingFields }),
    });

    if (!response.ok) {
      throw new Error("Gagal mengambil saran dari server");
    }

    const data = await response.json();
    return data.message || generateLocalFollowupMessage(missingFields);
  } catch (error) {
    console.warn("Backend/AI service belum siap, menggunakan templat lokal:", error);
    return generateLocalFollowupMessage(missingFields);
  }
}
