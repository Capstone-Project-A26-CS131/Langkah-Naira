const fs = require('fs');
const path = require('path');

const REPOSITORY_ROOT = path.resolve(__dirname, '../..');
const PROCESSED_DIR = path.join(REPOSITORY_ROOT, 'data-science', 'data', 'processed');

const ADDITIONAL_ROLES_BY_DS_ID = new Map([
  ['TRP-003', ['Guru']],
  ['TRP-004', ['Manajemen']],
  ['TRP-007', ['Manajemen']],
]);

// Pemetaan jadwal layanan riil berdasarkan CSV_Dataset_Master_Data_Jadwal_Terapi.csv
const SERVICE_SCHEDULES_BY_DS_ID = new Map([
  ['TRP-003', [
    { service_type: 'Terapi ABA', day_of_week: 1, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi Wicara', day_of_week: 2, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Sensory Integration (SI)', day_of_week: 3, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
  ]],
  ['TRP-004', [
    { service_type: 'Pendamping / Prompter Terapi', day_of_week: 1, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Pendamping / Prompter Terapi', day_of_week: 2, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Pendamping / Prompter Terapi', day_of_week: 3, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Pendamping / Prompter Terapi', day_of_week: 4, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Pendamping / Prompter Terapi', day_of_week: 5, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
  ]],
  ['TRP-005', [
    { service_type: 'Terapi ABA', day_of_week: 1, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi ABA', day_of_week: 2, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi ABA', day_of_week: 3, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi ABA', day_of_week: 4, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi ABA', day_of_week: 5, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
  ]],
  ['TRP-006', [
    { service_type: 'Terapi Wicara', day_of_week: 1, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Terapi Wicara', day_of_week: 2, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Terapi Wicara', day_of_week: 3, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Terapi Wicara', day_of_week: 4, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Terapi Wicara', day_of_week: 5, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
  ]],
  ['TRP-007', [
    { service_type: 'Konsultan Psikologi & Asesmen', day_of_week: 1, start_time: '08:00', end_time: '11:00', session_duration_minutes: 60 },
    { service_type: 'Konsultan Psikologi & Asesmen', day_of_week: 3, start_time: '08:00', end_time: '11:00', session_duration_minutes: 60 },
    { service_type: 'Konsultan Psikologi & Asesmen', day_of_week: 5, start_time: '08:00', end_time: '11:00', session_duration_minutes: 60 },
  ]],
  ['TRP-008', [
    { service_type: 'Sensory Integration (SI)', day_of_week: 1, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Sensory Integration (SI)', day_of_week: 2, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Sensory Integration (SI)', day_of_week: 3, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Sensory Integration (SI)', day_of_week: 4, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Sensory Integration (SI)', day_of_week: 5, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
  ]],
  ['TRP-009', [
    { service_type: 'Terapi ABA', day_of_week: 1, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi ABA', day_of_week: 2, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi ABA', day_of_week: 3, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi ABA', day_of_week: 4, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Terapi ABA', day_of_week: 5, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
  ]],
  ['TRP-010', [
    { service_type: 'Terapi Wicara', day_of_week: 1, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Terapi Wicara', day_of_week: 2, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Terapi Wicara', day_of_week: 3, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Terapi Wicara', day_of_week: 4, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
    { service_type: 'Terapi Wicara', day_of_week: 5, start_time: '08:00', end_time: '11:40', session_duration_minutes: 40 },
  ]],
  ['TRP-011', [
    { service_type: 'Sensory Integration (SI)', day_of_week: 1, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Sensory Integration (SI)', day_of_week: 2, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Sensory Integration (SI)', day_of_week: 3, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
    { service_type: 'Sensory Integration (SI)', day_of_week: 4, start_time: '08:00', end_time: '11:30', session_duration_minutes: 45 },
  ]],
]);

// Override kapasitas harian resmi sesuai ketentuan roster praktisi (termasuk TRP-003 Pak Fikri = 5 sesi/hari)
const DAILY_CAPACITY_OVERRIDES = new Map([
  ['TRP-003', 5],
]);

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const UNKNOWN_SCHEDULE = 'Belum ditentukan';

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
  const csv = fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, '');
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

function buildEmployeeRows({ employees, sourceEmployees, rooms }) {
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

    const serviceSchedules = (SERVICE_SCHEDULES_BY_DS_ID.get(dsEmployeeId) || []).map((schedule) => ({
      ...schedule,
      room: roomByService.get(schedule.service_type) || 'Ruang Terapi & Kelas Pendamping',
      session_duration_minutes: schedule.session_duration_minutes || 45,
    }));

    const specialtyForDisplay = dsEmployeeId === 'TRP-003'
      ? specialty
      : (serviceSchedules[0]?.service_type || specialty);

    const fallbackRoom = (isPractitioner || dsEmployeeId === 'TRP-003')
      ? 'Ruang Terapi & Kelas Pendamping'
      : 'Belum ditentukan';

    const computedMaxSlots = dsEmployeeId === 'TRP-003'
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
      room: roomByService.get(specialty) || serviceSchedules[0]?.room || fallbackRoom,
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
  return buildEmployeeRows({ employees, sourceEmployees, rooms });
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