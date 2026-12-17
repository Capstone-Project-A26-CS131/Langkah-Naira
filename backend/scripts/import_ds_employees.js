const fs = require('fs');
const path = require('path');

const REPOSITORY_ROOT = path.resolve(__dirname, '../..');
const PROCESSED_DIR = path.join(REPOSITORY_ROOT, 'data-science', 'data', 'processed');

// Aturan khusus peran tambahan dan kapasitas harian yang tidak ada di kolom CSV
const ADDITIONAL_ROLES_BY_DS_ID = new Map([
  ['TRP-003', ['Guru']],
  ['TRP-004', ['Manajemen']],
  ['TRP-007', ['Manajemen']],
]);

// Terapis universal yang menangani SEMUA 3 jenis terapi
const UNIVERSAL_THERAPIST_IDS = new Set([]); // Kosong - tidak ada terapis universal

const DUAL_ROLE_SERVICES_ORDER = [
  'Terapi ABA',
  'Terapi Wicara',
  'Sensory Integration (SI)',
];

const DEFAULT_FALLBACK_SCHEDULE = {
  start_time: '08:00',
  end_time: '11:30',
  session_duration_minutes: 60,
};

// Override kapasitas harian resmi sesuai ketentuan roster praktisi (termasuk TRP-003 Pak Fikri = 5 sesi/hari)
const DAILY_CAPACITY_OVERRIDES = new Map([
  ['TRP-003', 5],
]);

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const DAY_INDEX_BY_NAME = new Map(
  DAY_NAMES.map((name, index) => [name.toLowerCase(), index]),
);
const UNKNOWN_SCHEDULE = 'Belum ditentukan';

function parseDayOfWeekFromHariPekan(hariPekan) {
  const token = cleanString(hariPekan).split(/\s+/)[0]?.toLowerCase() || '';
  return DAY_INDEX_BY_NAME.has(token) ? DAY_INDEX_BY_NAME.get(token) : null;
}

function parseWeekNumber(hariPekan) {
  // Extract week number from "Senin 1", "Senin 2", "Selasa", "Rabu", etc.
  const match = cleanString(hariPekan).match(/\b(\d+)\b/);
  return match ? parseInt(match[1], 10) : 1;
}

function buildMasterScheduleRules(masterSchedules = []) {
  const operatingDaysSet = new Set();
  // Store schedule per service type per week
  const serviceWeeklySchedules = new Map(); // serviceType -> Map<weekNum, {start_time, end_time, session_duration_minutes}>

  // First pass: count max entries per day per service type
  const serviceDayCounts = new Map(); // serviceType -> Map<dayOfWeek, count>
  for (const row of masterSchedules) {
    const serviceType = cleanString(row.jenis_terapi);
    const dayOfWeek = parseDayOfWeekFromHariPekan(row.hari_pekan);
    if (dayOfWeek === null || !serviceType) continue;

    if (!serviceDayCounts.has(serviceType)) {
      serviceDayCounts.set(serviceType, new Map());
    }
    const dayMap = serviceDayCounts.get(serviceType);
    dayMap.set(dayOfWeek, (dayMap.get(dayOfWeek) || 0) + 1);
  }

  // Calculate max weeks per service type
  const serviceMaxWeeks = new Map();
  for (const [serviceType, dayMap] of serviceDayCounts.entries()) {
    let maxCount = 0;
    for (const count of dayMap.values()) {
      maxCount = Math.max(maxCount, count);
    }
    serviceMaxWeeks.set(serviceType, maxCount);
  }

  // Second pass: build weekly schedules with proper week numbers
  // Use per-day counters for services without explicit week numbers
  const dayCounters = new Map(); // serviceType|dayOfWeek -> counter

  for (const row of masterSchedules) {
    const serviceType = cleanString(row.jenis_terapi);
    const dayOfWeek = parseDayOfWeekFromHariPekan(row.hari_pekan);
    const weekNum = parseWeekNumber(row.hari_pekan);
    const startTime = cleanString(row.jam_mulai);
    const endTime = cleanString(row.jam_selesai);
    const duration = Number(row.durasi_menit);

    if (dayOfWeek !== null) operatingDaysSet.add(dayOfWeek);
    if (!serviceType || !startTime || !endTime) continue;

    let effectiveWeekNum = weekNum;
    const totalWeeks = serviceMaxWeeks.get(serviceType) || 1;

    // For services without explicit week numbers (weekNum === 1 but totalWeeks > 1)
    // Distribute across weeks based on day order
    if (totalWeeks > 1 && weekNum === 1) {
      const counterKey = `${serviceType}|${dayOfWeek}`;
      const counter = (dayCounters.get(counterKey) || 0) + 1;
      dayCounters.set(counterKey, counter);
      effectiveWeekNum = counter;
    }

    if (!serviceWeeklySchedules.has(serviceType)) {
      serviceWeeklySchedules.set(serviceType, new Map());
    }
    const weekMap = serviceWeeklySchedules.get(serviceType);

    const existing = weekMap.get(effectiveWeekNum);
    if (!existing) {
      weekMap.set(effectiveWeekNum, {
        start_time: startTime,
        end_time: endTime,
        session_duration_minutes: Number.isFinite(duration) && duration > 0 ? duration : 45,
      });
      continue;
    }

    if (startTime < existing.start_time) existing.start_time = startTime;
    if (endTime > existing.end_time) existing.end_time = endTime;
    if (Number.isFinite(duration) && duration > 0 && duration < existing.session_duration_minutes) {
      existing.session_duration_minutes = duration;
    }
  }

  const operatingDays = operatingDaysSet.size > 0
    ? [...operatingDaysSet].sort((a, b) => a - b)
    : [1, 2, 3];

  return { operatingDays, serviceWeeklySchedules: serviceWeeklySchedules, serviceSchedulesArray: new Map() };
}

function parseCsv(content) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];

    if (quoted) {
      if (character === '"' && content[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && content[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error('CSV memiliki tanda kutip yang tidak berpasangan.');
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.trim() !== '')) rows.push(row);
  }
  return rows;
}

function readCsvRecords(filename) {
  const csv = fs.readFileSync(filename, 'utf8').replace(/^﻿/, '');
  const [header, ...rows] = parseCsv(csv);
  if (!header || header.length === 0) {
    throw new Error(`CSV tidak memiliki header: ${filename}`);
  }

  const normalizedHeader = header.map((column) => column.trim());
  return rows.map((row, index) => {
    if (row.length !== normalizedHeader.length) {
      throw new Error(`Jumlah kolom tidak sesuai pada baris ${index + 2}: ${filename}`);
    }
    return Object.fromEntries(normalizedHeader.map((column, columnIndex) => [
      column,
      row[columnIndex].trim(),
    ]));
  });
}

function cleanString(value) {
  const text = String(value || '').trim();
  return ['-', 'nan', 'none', 'null'].includes(text.toLowerCase()) ? '' : text;
}

function parseBoolean(value, fieldName) {
  const normalized = cleanString(value).toLowerCase();
  if (['true', '1', 'yes', 'aktif', 'active'].includes(normalized)) return true;
  if (['false', '0', 'no', 'nonaktif', 'inactive'].includes(normalized)) return false;
  throw new Error(`Nilai ${fieldName} tidak valid pada dataset DS.`);
}

function buildEmployeeRows({
  employees,
  sourceEmployees,
  rooms,
  masterSchedules = [],
}) {
  const { operatingDays, serviceWeeklySchedules } = buildMasterScheduleRules(masterSchedules);

  // Determine ALL days_of_week for each service type from master schedules
  const serviceDayMap = new Map(); // serviceType -> Set of dayOfWeek
  for (const row of masterSchedules) {
    const serviceType = cleanString(row.jenis_terapi);
    const dayOfWeek = parseDayOfWeekFromHariPekan(row.hari_pekan);
    if (dayOfWeek !== null && serviceType) {
      if (!serviceDayMap.has(serviceType)) {
        serviceDayMap.set(serviceType, new Set());
      }
      serviceDayMap.get(serviceType).add(dayOfWeek);
    }
  }

  const sourceByNip = new Map();
  for (const employee of sourceEmployees) {
    const nip = cleanString(employee.nip);
    if (!nip) continue;
    if (sourceByNip.has(nip)) throw new Error('NIP duplikat pada dataset karyawan DS.');
    sourceByNip.set(nip, employee);
  }

  const roomByService = new Map(
    rooms.map((room) => [cleanString(room.jenis_layanan_utama), cleanString(room.nama_ruangan)]),
  );
  const seenNips = new Set();

  return employees.map((employee) => {
    const nip = cleanString(employee.nip);
    const name = cleanString(employee.nama_lengkap);
    const jabatan = cleanString(employee.jabatan);
    const specialty = cleanString(employee.spesialisasi_layanan);
    const dsEmployeeId = cleanString(employee.terapis_id);
    const sourceEmployee = sourceByNip.get(nip);
    const isPractitioner = parseBoolean(employee.is_praktisi_terapi, 'is_praktisi_terapi');
    const isActive = parseBoolean(employee.status_aktif, 'status_aktif');
    const rawDailyCapacity = Number(employee.kapasitas_sesi_harian);

    if (!nip || !name || !jabatan || !specialty || !sourceEmployee) {
      throw new Error('Dataset karyawan DS memiliki NIP, nama, jabatan, atau spesialisasi yang kosong/tidak cocok.');
    }
    if (seenNips.has(nip)) throw new Error('Dataset terapis DS memiliki NIP duplikat.');
    if (!Number.isInteger(rawDailyCapacity) || rawDailyCapacity < 0) {
      throw new Error(`Kapasitas harian tidak valid untuk karyawan dengan NIP ${nip}.`);
    }
    seenNips.add(nip);

    const dailyCapacity = DAILY_CAPACITY_OVERRIDES.has(dsEmployeeId)
      ? DAILY_CAPACITY_OVERRIDES.get(dsEmployeeId)
      : rawDailyCapacity;

    const additionalRoles = ADDITIONAL_ROLES_BY_DS_ID.get(dsEmployeeId) || [];
    const isUniversalTherapist = UNIVERSAL_THERAPIST_IDS.has(dsEmployeeId);
    let rawSchedules = [];

    // Helper: get weekly schedules for a service type
    const getWeeklySchedules = (serviceType) => {
      const weekMap = serviceWeeklySchedules.get(serviceType);
      if (!weekMap) return [];
      // Convert Map to array sorted by week number
      return [...weekMap.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([week, sched]) => ({
          week,
          start_time: sched.start_time,
          end_time: sched.end_time,
          session_duration_minutes: sched.session_duration_minutes,
        }));
    };

    if (isUniversalTherapist) {
      // Terapis universal (Fikri, Mardiawati, Ferdy) - jadwal untuk SEMUA 3 layanan
      // Ikuti pola master data: 4 minggu per layanan, semua hari yang ada di CSV
      for (const serviceType of DUAL_ROLE_SERVICES_ORDER) {
        const weeklySchedules = getWeeklySchedules(serviceType);
        if (weeklySchedules.length === 0) continue;

        const daysOfWeek = serviceDayMap.get(serviceType);
        if (!daysOfWeek || daysOfWeek.size === 0) {
          // Fallback: ABA & Wicara = Senin, SI = Senin-Selasa-Rabu
          const normalizedService = serviceType.toLowerCase();
          if (normalizedService.includes('aba') || normalizedService.includes('wicara')) {
            daysOfWeek.add(1);
          } else {
            daysOfWeek.add(1);
            daysOfWeek.add(2);
            daysOfWeek.add(3);
          }
        }

        // Untuk setiap hari yang layanan ini berjalan, buat jadwal per minggu
        for (const dayOfWeek of daysOfWeek) {
          for (const ws of weeklySchedules) {
            rawSchedules.push({
              service_type: serviceType,
              day_of_week: dayOfWeek,
              start_time: ws.start_time,
              end_time: ws.end_time,
              session_duration_minutes: ws.session_duration_minutes,
              week: ws.week,
            });
          }
        }
      }
    } else if (additionalRoles.includes('Guru')) {
      const availableServices = DUAL_ROLE_SERVICES_ORDER.filter((type) =>
        serviceWeeklySchedules.has(type),
      );
      const servicesToAssign = availableServices.length > 0
        ? availableServices
        : DUAL_ROLE_SERVICES_ORDER;

      // Assign one service per operating day
      for (let i = 0; i < Math.min(servicesToAssign.length, operatingDays.length); i++) {
        const serviceType = servicesToAssign[i];
        const dayOfWeek = operatingDays[i];
        const weeklySchedules = getWeeklySchedules(serviceType);

        if (weeklySchedules.length > 0) {
          // Use first week as template
          const ws = weeklySchedules[0];
          rawSchedules.push({
            service_type: serviceType,
            day_of_week: dayOfWeek,
            start_time: ws.start_time,
            end_time: ws.end_time,
            session_duration_minutes: ws.session_duration_minutes,
          });
        }
      }
    } else if (isPractitioner) {
      const weeklySchedules = getWeeklySchedules(specialty);
      if (weeklySchedules.length > 0) {
        const dayOfWeek = serviceDayMap.get(specialty) || operatingDays[0];
        for (const ws of weeklySchedules) {
          rawSchedules.push({
            service_type: specialty,
            day_of_week: dayOfWeek,
            start_time: ws.start_time,
            end_time: ws.end_time,
            session_duration_minutes: ws.session_duration_minutes,
            week: ws.week,
          });
        }
      } else {
        // Fallback to old behavior
        const summary = { start_time: '08:00', end_time: '11:30', session_duration_minutes: 60 };
        const normalizedSpecialty = specialty.toLowerCase();
        let days = operatingDays;
        if (normalizedSpecialty.includes('aba') || normalizedSpecialty.includes('wicara')) {
          days = [1];
        } else if (normalizedSpecialty.includes('sensory') || normalizedSpecialty.includes('si')) {
          days = [1, 2, 3];
        }
        for (const dayOfWeek of days) {
          rawSchedules.push({
            service_type: specialty,
            day_of_week: dayOfWeek,
            start_time: summary.start_time,
            end_time: summary.end_time,
            session_duration_minutes: summary.session_duration_minutes,
          });
        }
      }
    }

    const serviceSchedules = rawSchedules.map((schedule) => ({
      service_type: schedule.service_type,
      day_of_week: schedule.day_of_week,
      start_time: schedule.start_time,
      end_time: schedule.end_time,
      session_duration_minutes: schedule.session_duration_minutes || 45,
      room: roomByService.get(schedule.service_type) || 'Ruang Terapi & Kelas Pendamping',
    }));

    // Universal therapists menampilkan "Semua Layanan" sebagai specialty utama
    const specialtyForDisplay = isUniversalTherapist
      ? 'Semua Layanan (ABA, Wicara, SI)'
      : (dsEmployeeId === 'TRP-003'
          ? specialty
          : (serviceSchedules[0]?.service_type || specialty));

    const fallbackRoom = (isPractitioner || isUniversalTherapist)
      ? 'Ruang Terapi & Kelas Pendamping'
      : 'Belum ditentukan';

    const computedMaxSlots = isUniversalTherapist
      ? 15 // Universal therapists handle all 3 services across multiple days
      : dsEmployeeId === 'TRP-003'
        ? 15
        : serviceSchedules.length > 0
          ? Math.max(1, dailyCapacity)
          : jabatan.toLowerCase() === 'guru'
            ? Math.max(1, dailyCapacity * 3)
            : 1;

    return {
      terapis_id: dsEmployeeId,
      user_id: null,
      nip,
      name,
      jabatan,
      education: cleanString(employee.pendidikan_terakhir),
      specialty: specialtyForDisplay,
      phone: cleanString(sourceEmployee.nomor_hp),
      email: cleanString(sourceEmployee.alamat_email).toLowerCase(),
      room: isUniversalTherapist
        ? (serviceSchedules[0]?.room || fallbackRoom)
        : (roomByService.get(specialty) || serviceSchedules[0]?.room || fallbackRoom),
      schedule_days: serviceSchedules.length
        ? serviceSchedules.map((schedule) =>
          `${DAY_NAMES[schedule.day_of_week]} ${schedule.start_time}-${schedule.end_time} (${schedule.service_type})`,
        ).join('; ')
        : UNKNOWN_SCHEDULE,
      daily_capacity: dailyCapacity,
      default_max_slots: computedMaxSlots,
      additional_roles: ADDITIONAL_ROLES_BY_DS_ID.get(dsEmployeeId) || [],
      service_schedules: serviceSchedules,
      is_active: isActive,
    };
  });
}

function loadEmployeeRows() {
  const employees = readCsvRecords(path.join(PROCESSED_DIR, 'dim_terapis_clean.csv'));
  const sourceEmployees = readCsvRecords(
    path.join(PROCESSED_DIR, 'CSV_Dataset_Karyawan_Update.csv'),
  );
  const rooms = readCsvRecords(path.join(PROCESSED_DIR, 'dim_ruangan_clean.csv'));
  const masterSchedules = readCsvRecords(
    path.join(PROCESSED_DIR, 'CSV_Dataset_Master_Data_Jadwal_Terapi.csv'),
  );
  return buildEmployeeRows({ employees, sourceEmployees, rooms, masterSchedules });
}

async function importEmployeeRows(rows) {
  require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL belum dikonfigurasi di backend/.env.');
  }

  const pool = require('../src/config/db');
  const client = await pool.connect();
  let deactivatedCount = 0;
  try {
    await client.query('BEGIN');
    for (const migrationName of [
      '005_therapist_additional_roles.sql',
      '006_therapist_service_schedules.sql',
      '008_slot_switch_policy_and_session_rules.sql',
    ]) {
      const migrationSql = fs.readFileSync(
        path.resolve(__dirname, `../migrations/${migrationName}`),
        'utf8',
      );
      await client.query(migrationSql);
    }

    const nips = rows.map((employee) => employee.nip);
    const deactivated = await client.query(
      `UPDATE therapists
       SET is_active = FALSE, updated_at = NOW()
       WHERE (nip IS NULL OR NOT (nip = ANY($1::varchar[])))
         AND is_active IS DISTINCT FROM FALSE`,
      [nips],
    );
    deactivatedCount = deactivated.rowCount;

    for (const employee of rows) {
      const therapistResult = await client.query(
        `INSERT INTO therapists (
          user_id, nip, name, jabatan, education, specialty, phone, email,
          room, schedule_days, default_max_slots, is_active, additional_roles
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        ON CONFLICT (nip) WHERE nip IS NOT NULL DO UPDATE SET
          name = EXCLUDED.name,
          jabatan = EXCLUDED.jabatan,
          education = EXCLUDED.education,
          specialty = EXCLUDED.specialty,
          phone = EXCLUDED.phone,
          email = EXCLUDED.email,
          room = EXCLUDED.room,
          schedule_days = EXCLUDED.schedule_days,
          default_max_slots = EXCLUDED.default_max_slots,
          is_active = EXCLUDED.is_active,
          additional_roles = EXCLUDED.additional_roles,
          updated_at = NOW()
        RETURNING id`,
        [
          employee.user_id,
          employee.nip,
          employee.name,
          employee.jabatan,
          employee.education || null,
          employee.specialty,
          employee.phone || null,
          employee.email || null,
          employee.room,
          employee.schedule_days,
          employee.default_max_slots,
          employee.is_active,
          employee.additional_roles,
        ],
      );

      const therapistId = therapistResult.rows[0].id;
      await client.query(
        'DELETE FROM therapist_service_schedules WHERE therapist_id = $1',
        [therapistId],
      );

      for (const schedule of employee.service_schedules) {
        await client.query(
          `INSERT INTO therapist_service_schedules (
            therapist_id, service_type, day_of_week, start_time, end_time,
            room, session_duration_minutes
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (therapist_id, service_type, day_of_week) DO UPDATE SET
            start_time = EXCLUDED.start_time,
            end_time = EXCLUDED.end_time,
            room = EXCLUDED.room,
            session_duration_minutes = EXCLUDED.session_duration_minutes,
            updated_at = NOW()`,
          [
            therapistId,
            schedule.service_type,
            schedule.day_of_week,
            schedule.start_time,
            schedule.end_time,
            schedule.room,
            schedule.session_duration_minutes,
          ],
        );
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      error.rollbackError = rollbackError.message;
    }
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
  return deactivatedCount;
}

async function main(args = process.argv.slice(2)) {
  if (args.some((argument) => argument !== '--apply')) {
    throw new Error('Gunakan tanpa argumen untuk dry-run, atau tambahkan --apply untuk menyimpan ke database.');
  }

  const rows = loadEmployeeRows();
  const roleCounts = rows.reduce((counts, row) => {
    counts[row.jabatan] = (counts[row.jabatan] || 0) + 1;
    return counts;
  }, {});
  console.log(`Roster DS tervalidasi: ${rows.length} karyawan.`);
  console.log(`Jumlah per jabatan: ${JSON.stringify(roleCounts)}`);

  if (!args.includes('--apply')) {
    console.log('Dry-run saja; database tidak diubah. Jalankan dengan --apply untuk mengimpor.');
    return;
  }

  const deactivatedCount = await importEmployeeRows(rows);
  console.log(`${deactivatedCount} profil di luar roster DS dinonaktifkan.`);
  console.log(`${rows.length} profil karyawan berhasil disinkronkan ke tabel therapists.`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Gagal mengimpor roster DS:', error.message);
    if (error.rollbackError) console.error('Rollback juga gagal:', error.rollbackError);
    process.exitCode = 1;
  });
}

  module.exports = { buildEmployeeRows, loadEmployeeRows, parseCsv, readCsvRecords };