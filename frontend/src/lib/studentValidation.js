// Shared validation constants & helpers for student data completeness
// Mirrors backend validation rules from docs/api-contract.md and student.schema.js

// Core required fields (always required)
export const CORE_REQUIRED_FIELDS = [
  "full_name",
  "nickname",
  "gender",
  "religion",
  "birth_place",
  "birth_date",
  "living_with",
  "blood_type",
  "height_cm",
  "weight_kg",
  "emergency_contact_1_phone",
  "emergency_contact_1_relation",
  "preferred_schedule",
  "independence_eating",
  "independence_toilet",
  "independence_wakeup",
  "independence_dressing",
  "independence_school_prep",
  "independence_belongings",
  "social_frequency",
  "tv_hours_per_day",
  "gadget_hours_per_day",
];

// Conditional required fields (depend on other field values)
export const CONDITIONAL_REQUIRED = {
  // If is_allergic === true → allergy_detail required
  is_allergic: ["allergy_detail"],
  // If ever_hospitalized === true → hospitalized_detail required
  ever_hospitalized: ["hospitalized_detail"],
  // If is_special_needs === true → special_needs_diagnosis required
  is_special_needs: ["special_needs_diagnosis"],
  // If religion === 'Lainnya' → religion_other required
  religion: ["religion_other"],
  // If living_with === 'Lainnya' → living_with_other required
  living_with: ["living_with_other"],
  // If birth_history === 'Lainnya' → birth_history_other required
  birth_history: ["birth_history_other"],
  // If hobbies includes 'Lainnya' → hobbies_other required
  hobbies: ["hobbies_other"],
  // If health_aids includes 'Lainnya' → health_aids_other required
  health_aids: ["health_aids_other"],
  // If health_notes includes 'Lainnya' → health_notes_other required
  health_notes: ["health_notes_other"],
  // If personality_traits includes 'Lainnya' → personality_other required
  personality_traits: ["personality_other"],
  // If emotional_expressions includes 'Lainnya' → emotional_other required
  emotional_expressions: ["emotional_other"],
  // If family_activities includes 'Lainnya' → family_activities_other required
  family_activities: ["family_activities_other"],
};

/**
 * Get list of missing required fields for a student object.
 * Returns array of field keys that are empty/missing.
 */
export function getMissingRequiredFields(student) {
  if (!student) return [];

  const missing = [];

  // Check core required fields
  for (const field of CORE_REQUIRED_FIELDS) {
    const value = student[field];
    if (!value || (Array.isArray(value) && value.length === 0)) {
      missing.push(field);
    }
  }

  // Check conditional required fields
  for (const [triggerField, dependentFields] of Object.entries(CONDITIONAL_REQUIRED)) {
    const triggerValue = student[triggerField];

    let shouldCheck = false;
    if (typeof triggerValue === "boolean") {
      shouldCheck = triggerValue === true;
    } else if (Array.isArray(triggerValue)) {
      shouldCheck = triggerValue.includes("Lainnya");
    } else if (typeof triggerValue === "string") {
      shouldCheck = triggerValue === "Lainnya";
    }

    if (shouldCheck) {
      for (const depField of dependentFields) {
        const depValue = student[depField];
        if (!depValue || (Array.isArray(depValue) && depValue.length === 0)) {
          missing.push(depField);
        }
      }
    }
  }

  return missing;
}

/**
 * Get human-readable labels for field keys (for display in UI)
 */
export const FIELD_LABELS = {
  full_name: "Nama lengkap",
  nickname: "Nama panggilan",
  gender: "Jenis kelamin",
  religion: "Agama",
  religion_other: "Agama (lainnya)",
  birth_place: "Tempat lahir",
  birth_date: "Tanggal lahir",
  living_with: "Tinggal bersama",
  living_with_other: "Tinggal bersama (lainnya)",
  blood_type: "Golongan darah",
  height_cm: "Tinggi badan",
  weight_kg: "Berat badan",
  emergency_contact_1_phone: "Kontak darurat 1 (nomor)",
  emergency_contact_1_relation: "Kontak darurat 1 (hubungan)",
  emergency_contact_2_phone: "Kontak darurat 2 (nomor)",
  emergency_contact_2_relation: "Kontak darurat 2 (hubungan)",
  emergency_contact_3_phone: "Kontak darurat 3 (nomor)",
  emergency_contact_3_relation: "Kontak darurat 3 (hubungan)",
  preferred_schedule: "Waktu terapi pilihan",
  independence_eating: "Kemandirian makan",
  independence_toilet: "Kemandirian toilet",
  independence_wakeup: "Kemandirian bangun tidur",
  independence_dressing: "Kemandirian berpakaian",
  independence_school_prep: "Kemandirian persiapan sekolah",
  independence_belongings: "Kemandirian menjaga barang",
  social_frequency: "Frekuensi sosialisasi",
  tv_hours_per_day: "Durasi TV/hari",
  gadget_hours_per_day: "Durasi gawai/hari",
  special_needs_diagnosis: "Diagnosa kebutuhan khusus",
  allergy_detail: "Detail alergi",
  hospitalized_detail: "Detail rawat inap",
  hobbies: "Hobi",
  hobbies_other: "Hobi (lainnya)",
  health_aids: "Alat bantu kesehatan",
  health_aids_other: "Alat bantu (lainnya)",
  health_notes: "Catatan diagnosis",
  health_notes_other: "Catatan diagnosis (lainnya)",
  birth_history: "Riwayat kelahiran",
  birth_history_other: "Riwayat kelahiran (lainnya)",
  personality_traits: "Sifat kepribadian",
  personality_other: "Sifat (lainnya)",
  emotional_expressions: "Ekspresi emosi",
  emotional_other: "Ekspresi emosi (lainnya)",
  family_activities: "Kegiatan keluarga",
  family_activities_other: "Kegiatan keluarga (lainnya)",
};

/**
 * Convert missing field keys to human-readable labels
 */
export function getMissingFieldLabels(student) {
  const missingKeys = getMissingRequiredFields(student);
  return missingKeys.map((key) => FIELD_LABELS[key] || key);
}