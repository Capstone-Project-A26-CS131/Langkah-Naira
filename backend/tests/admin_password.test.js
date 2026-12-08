jest.mock('../src/config/db', () => ({
  connect: jest.fn(),
  query: jest.fn(),
}));
jest.mock('../src/utils/queryWithRetry', () => jest.fn());
jest.mock('bcryptjs', () => ({
  genSalt: jest.fn(),
  hash: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const queryWithRetry = require('../src/utils/queryWithRetry');
const {
  adminPasswordResetSchema,
  userIdParamSchema,
} = require('../src/modules/auth/auth.schema');
const {
  listAccountsByAdmin,
  resetAccountPasswordByAdmin,
} = require('../src/modules/auth/auth.controller');

const createResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn().mockReturnThis(),
});

describe('Admin password management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    bcrypt.genSalt.mockResolvedValue('salt');
    bcrypt.hash.mockResolvedValue('hashed-password');
  });

  test('validates account ID and password complexity', () => {
    expect(userIdParamSchema.validate({ id: '550e8400-e29b-41d4-a716-446655440000' }).error).toBeUndefined();
    expect(userIdParamSchema.validate({ id: 'not-a-uuid' }).error).toBeDefined();
    expect(adminPasswordResetSchema.validate({ new_password: 'Strong123' }).error).toBeUndefined();
    expect(adminPasswordResetSchema.validate({ new_password: 'weakpass' }).error).toBeDefined();
  });

  test('lists only safe account fields for parent and employee roles', async () => {
    queryWithRetry.mockResolvedValue({ rows: [{ id: 'account-id', role: 'employee' }] });
    const res = createResponse();

    await listAccountsByAdmin({}, res, jest.fn());

    const [query] = queryWithRetry.mock.calls[0];
    expect(query).toContain("role IN ('parent', 'employee', 'therapist')");
    expect(query).toContain('SELECT id, name, email, role, phone, is_active, created_at');
    expect(query).not.toContain('password');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      data: { users: [{ id: 'account-id', role: 'employee' }] },
    }));
  });

  test('hashes a new password and limits reset targets to non-admin accounts', async () => {
    queryWithRetry.mockResolvedValue({
      rows: [{ id: '550e8400-e29b-41d4-a716-446655440000', role: 'parent' }],
    });
    const res = createResponse();

    await resetAccountPasswordByAdmin({
      params: { id: '550e8400-e29b-41d4-a716-446655440000' },
      body: { new_password: 'Strong123' },
    }, res, jest.fn());

    expect(bcrypt.genSalt).toHaveBeenCalledWith(10);
    expect(bcrypt.hash).toHaveBeenCalledWith('Strong123', 'salt');
    expect(queryWithRetry.mock.calls[0][0]).toContain("role IN ('parent', 'employee', 'therapist')");
    expect(queryWithRetry.mock.calls[0][1]).toEqual(['hashed-password', '550e8400-e29b-41d4-a716-446655440000']);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('does not reset accounts outside the allowed roles', async () => {
    queryWithRetry.mockResolvedValue({ rows: [] });
    const res = createResponse();

    await resetAccountPasswordByAdmin({
      params: { id: '550e8400-e29b-41d4-a716-446655440000' },
      body: { new_password: 'Strong123' },
    }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      error: 'ACCOUNT_NOT_FOUND',
    }));
  });
});
