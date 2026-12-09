jest.mock('../src/config/db', () => ({
  connect: jest.fn(),
  query: jest.fn(),
}));
jest.mock('bcryptjs', () => ({
  genSalt: jest.fn(),
  hash: jest.fn(),
}));

const pool = require('../src/config/db');
const bcrypt = require('bcryptjs');
const {
  createUserByAdminSchema,
  createStaffByAdminSchema,
  createParentByAdminSchema,
} = require('../src/modules/auth/auth.schema');
const {
  createStaffWithAccountByAdmin,
  createParentByAdmin,
} = require('../src/modules/auth/auth.controller');

const validStaff = {
  name: 'Karyawan Contoh',
  email: 'karyawan@example.com',
  password: 'Karyawan123',
  role: 'employee',
  jabatan: 'Kepsek',
};

const createResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('Create staff account and employee profile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    bcrypt.genSalt.mockResolvedValue('salt');
    bcrypt.hash.mockResolvedValue('hashed-password');
  });

  test('validates every supported employee position', () => {
    const positions = ['Guru', 'Prompter', 'Konsultan', 'Wakasek', 'Kepsek', 'Ketua Yayasan'];
    for (const jabatan of positions) {
      expect(createStaffByAdminSchema.validate({
        ...validStaff,
        jabatan,
      }).error).toBeUndefined();
    }
  });

  test('does not allow creating new admin accounts through the legacy user endpoint', () => {
    const account = {
      name: 'Admin Baru',
      email: 'admin-baru@example.com',
      password: 'Admin123',
    };

    expect(createUserByAdminSchema.validate({
      ...account,
      role: 'therapist',
    }).error).toBeUndefined();
    expect(createUserByAdminSchema.validate({
      ...account,
      role: 'admin',
    }).error).toBeDefined();
  });

  test('creates an employee login and employee profile in one transaction', async () => {
    const user = { id: 'user-id', name: validStaff.name, email: validStaff.email, role: 'employee' };
    const employee = { id: 'employee-id', name: validStaff.name, jabatan: validStaff.jabatan };
    const client = {
      query: jest.fn()
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [user], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [employee], rowCount: 1 })
        .mockResolvedValueOnce({}),
      release: jest.fn(),
    };
    pool.connect.mockResolvedValue(client);
    const res = createResponse();
    const next = jest.fn();

    await createStaffWithAccountByAdmin({ body: validStaff }, res, next);

    expect(client.query.mock.calls.map(([query]) => query)).toEqual([
      'BEGIN',
      expect.stringContaining('INSERT INTO users'),
      expect.stringContaining('INSERT INTO therapists'),
      'COMMIT',
    ]);
    expect(client.query.mock.calls[2][1]).toContain(validStaff.jabatan);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      data: { user, employee },
    }));
    expect(next).not.toHaveBeenCalled();
    expect(client.release).toHaveBeenCalled();
  });

  test('rolls back the account when the employee NIP already exists', async () => {
    const client = {
      query: jest.fn()
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({
          rows: [{ id: 'user-id', name: validStaff.name, email: validStaff.email }],
          rowCount: 1,
        })
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({}),
      release: jest.fn(),
    };
    pool.connect.mockResolvedValue(client);
    const res = createResponse();
    const next = jest.fn();

    await createStaffWithAccountByAdmin({
      body: { ...validStaff, nip: 'NIP-DUPLIKAT' },
    }, res, next);

    expect(client.query.mock.calls.map(([query]) => query).slice(-1)).toEqual(['ROLLBACK']);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      error: 'DUPLICATE_NIP',
    }));
    expect(next).not.toHaveBeenCalled();
    expect(client.release).toHaveBeenCalled();
  });

  test('validates parent account input and optional student links', () => {
    expect(createParentByAdminSchema.validate({
      name: validStaff.name,
      email: validStaff.email,
      password: validStaff.password,
    }).error).toBeUndefined();
    expect(createParentByAdminSchema.validate({
      name: validStaff.name,
      email: validStaff.email,
      password: validStaff.password,
      student_ids: ['STU-1', 'STU-1'],
    }).error).toBeDefined();
  });

  test('creates a parent account and links unassigned students atomically', async () => {
    const parent = {
      name: 'Wali Siswa',
      email: 'wali@example.com',
      password: 'Wali123',
      student_ids: ['STU-1'],
    };
    const user = { id: 'parent-id', name: parent.name, email: parent.email, role: 'parent' };
    const student = { id: 'STU-1', full_name: 'Siswa Contoh' };
    const client = {
      query: jest.fn()
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({ rows: [user], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [{ id: student.id }], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [student], rowCount: 1 })
        .mockResolvedValueOnce({}),
      release: jest.fn(),
    };
    pool.connect.mockResolvedValue(client);
    const res = createResponse();
    const next = jest.fn();

    await createParentByAdmin({ body: parent }, res, next);

    expect(client.query.mock.calls.map(([query]) => query)).toEqual([
      'BEGIN',
      expect.stringContaining("VALUES ($1, $2, $3, 'parent', $4)"),
      expect.stringContaining('FOR UPDATE'),
      expect.stringContaining('UPDATE students'),
      'COMMIT',
    ]);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      data: { user, students: [student] },
    }));
    expect(next).not.toHaveBeenCalled();
    expect(client.release).toHaveBeenCalled();
  });
});
