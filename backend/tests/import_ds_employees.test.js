const {
  buildEmployeeRows,
  loadEmployeeRows,
  parseCsv,
} = require('../scripts/import_ds_employees');

describe('Data Science employee import', () => {
  test('parses quoted CSV fields, escaped quotes, and CRLF rows', () => {
    expect(parseCsv('name,role\r\n"Dewi, S.Psi","Guru ""Senior"""\r\n')).toEqual([
      ['name', 'role'],
      ['Dewi, S.Psi', 'Guru "Senior"'],
    ]);
  });

  test('maps all DS employees without creating user accounts', () => {
    const rows = loadEmployeeRows();
    const nips = new Set(rows.map((row) => row.nip));

    expect(rows).toHaveLength(11);
    expect(nips.size).toBe(rows.length);
    expect(rows.every((row) => row.user_id === null)).toBe(true);
    expect(rows.every((row) => row.name && row.jabatan && row.specialty)).toBe(true);
    expect(rows.filter((row) => row.jabatan === 'Guru').every((row) => row.default_max_slots > 1)).toBe(true);
    expect(rows.filter((row) => row.jabatan !== 'Guru' && row.service_schedules.length === 0)
      .every((row) => row.default_max_slots === 1)).toBe(true);
    const dualRoleEmployee = rows.find((row) => row.additional_roles.includes('Guru'));
    expect(dualRoleEmployee).toBeDefined();
    expect(dualRoleEmployee.jabatan).toBe('Wakasek');
    expect(dualRoleEmployee.default_max_slots).toBe(15);
    expect(dualRoleEmployee.service_schedules.map((schedule) => schedule.service_type)).toEqual([
      'Terapi ABA',
      'Terapi Wicara',
      'Sensory Integration (SI)',
    ]);
    expect(dualRoleEmployee.service_schedules.map((schedule) => schedule.day_of_week)).toEqual([
      1, 2, 3,
    ]);
    expect(rows.find((row) => row.name === 'Mardiawati')).toMatchObject({
      jabatan: 'Prompter',
      additional_roles: ['Manajemen'],
    });
    expect(rows.find((row) => row.name.startsWith('Ferdy Muzzamil'))).toMatchObject({
      jabatan: 'Konsultan',
      additional_roles: ['Manajemen'],
    });
  });

  test('rejects duplicate employee identifiers before database writes', () => {
    const employee = {
      nip: 'NIP-1',
      nama_lengkap: 'Karyawan Uji',
      jabatan: 'Guru',
      spesialisasi_layanan: 'Terapi ABA',
      is_praktisi_terapi: 'True',
      status_aktif: 'Aktif',
      kapasitas_sesi_harian: '5',
    };

    expect(() => buildEmployeeRows({
      employees: [employee, employee],
      sourceEmployees: [{ nip: 'NIP-1' }],
      rooms: [],
    })).toThrow('NIP duplikat');
  });
});
