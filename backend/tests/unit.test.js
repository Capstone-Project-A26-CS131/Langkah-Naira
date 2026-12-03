const express = require('express');
const request = require('supertest');
const Joi = require('joi');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  end: jest.fn(),
}));

const pool = require('../src/config/db');
const queryWithRetry = require('../src/utils/queryWithRetry');
const { generateStudentId } = require('../src/utils/generateId');
const { successResponse, errorResponse, paginatedResponse, validationErrorResponse } = require('../src/utils/response');
const validate = require('../src/middleware/validate');
const { authorize } = require('../src/middleware/auth');
const errorHandler = require('../src/middleware/errorHandler');

describe('Backend Unit Tests (Utils & Middleware)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('queryWithRetry', () => {
    test('[+] Berhasil pada percobaan pertama tanpa retry', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });

      const res = await queryWithRetry('SELECT 1', []);

      expect(pool.query).toHaveBeenCalledTimes(1);
      expect(res.rows).toEqual([{ id: 1 }]);
    });

    test('[+] Retry 1x saat ECONNRESET atau Connection terminated lalu berhasil', async () => {
      const resetErr = new Error('read ECONNRESET');
      resetErr.code = 'ECONNRESET';
      pool.query
        .mockRejectedValueOnce(resetErr)
        .mockResolvedValueOnce({ rows: [{ ok: true }] });

      const res1 = await queryWithRetry('SELECT 1', []);
      expect(pool.query).toHaveBeenCalledTimes(2);
      expect(res1.rows).toEqual([{ ok: true }]);

      pool.query.mockClear();
      pool.query
        .mockRejectedValueOnce(new Error('Connection terminated unexpectedly'))
        .mockResolvedValueOnce({ rows: [{ ok: true }] });

      const res2 = await queryWithRetry('SELECT 2', [10]);
      expect(pool.query).toHaveBeenCalledTimes(2);
      expect(res2.rows).toEqual([{ ok: true }]);
    });

    test('[-] Tidak retry pada error non-koneksi dan melempar error jika retry juga gagal', async () => {
      const uniqueErr = new Error('duplicate key');
      uniqueErr.code = '23505';
      pool.query.mockRejectedValueOnce(uniqueErr);

      await expect(queryWithRetry('INSERT INTO users ...', [])).rejects.toThrow('duplicate key');
      expect(pool.query).toHaveBeenCalledTimes(1);

      pool.query.mockClear();
      const resetErr = new Error('read ECONNRESET');
      resetErr.code = 'ECONNRESET';
      pool.query.mockRejectedValueOnce(resetErr).mockRejectedValueOnce(resetErr);

      await expect(queryWithRetry('SELECT 1', [])).rejects.toThrow('read ECONNRESET');
      expect(pool.query).toHaveBeenCalledTimes(2);
    });
  });

  describe('generateStudentId', () => {
    const year = new Date().getFullYear();

    test('[+] Menghasilkan STU-YYYY-001 jika belum ada siswa pada tahun berjalan', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const id = await generateStudentId();

      expect(id).toBe(`STU-${year}-001`);
    });

    test('[+] Menginkremen nomor urut dengan padding 3 digit', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ id: `STU-${year}-009` }] });
      expect(await generateStudentId()).toBe(`STU-${year}-010`);

      pool.query.mockResolvedValueOnce({ rows: [{ id: `STU-${year}-099` }] });
      expect(await generateStudentId()).toBe(`STU-${year}-100`);
    });
  });

  describe('response helpers & validate middleware', () => {
    const createMockRes = () => {
      const res = {};
      res.status = jest.fn().mockReturnValue(res);
      res.json = jest.fn().mockReturnValue(res);
      return res;
    };

    test('[+] Format successResponse, errorResponse, paginatedResponse, validationErrorResponse konsisten', () => {
      const res = createMockRes();

      successResponse(res, 'OK', { a: 1 }, 201);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({ success: true, message: 'OK', data: { a: 1 } });

      successResponse(res, 'NoData');
      expect(res.json).toHaveBeenCalledWith({ success: true, message: 'NoData' });

      errorResponse(res, 'Bad', 'BAD_REQ', 400);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Bad',
        error: 'BAD_REQ',
      });

      paginatedResponse(res, 'List', [{ id: 1 }], { page: 1, limit: 10, total: 1, totalPages: 1 });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'List',
        data: [{ id: 1 }],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });

      validationErrorResponse(res, [{ field: 'name', message: 'Wajib' }]);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Data yang dikirim tidak valid.',
        error: 'VALIDATION_ERROR',
        details: [{ field: 'name', message: 'Wajib' }],
      });
    });

    test('[+] Middleware validate menghapus field tidak dikenal dan mengembalikan semua error sekaligus', () => {
      const schema = Joi.object({
        name: Joi.string().min(3).required(),
        age: Joi.number().integer().min(1).required(),
      });
      const middleware = validate(schema);

      const reqValid = { body: { name: 'Naira', age: 6, extra: 'ignored' } };
      const resValid = createMockRes();
      const nextValid = jest.fn();
      middleware(reqValid, resValid, nextValid);
      expect(nextValid).toHaveBeenCalled();
      expect(reqValid.body).toEqual({ name: 'Naira', age: 6 });

      const reqInvalid = { body: { name: 'A', age: 0 } };
      const resInvalid = createMockRes();
      const nextInvalid = jest.fn();
      middleware(reqInvalid, resInvalid, nextInvalid);
      expect(nextInvalid).not.toHaveBeenCalled();
      expect(resInvalid.status).toHaveBeenCalledWith(400);
    });
  });

  describe('authorize middleware', () => {
    const createMockRes = () => {
      const res = {};
      res.status = jest.fn().mockReturnValue(res);
      res.json = jest.fn().mockReturnValue(res);
      return res;
    };

    test('[-] Mengembalikan 401 jika req.user kosong dan 403 jika role tidak diizinkan', () => {
      const guard = authorize('admin');
      const res1 = createMockRes();
      const next1 = jest.fn();
      guard({}, res1, next1);
      expect(res1.status).toHaveBeenCalledWith(401);
      expect(next1).not.toHaveBeenCalled();

      const res2 = createMockRes();
      const next2 = jest.fn();
      guard({ user: { role: 'parent' } }, res2, next2);
      expect(res2.status).toHaveBeenCalledWith(403);
      expect(next2).not.toHaveBeenCalled();

      const res3 = createMockRes();
      const next3 = jest.fn();
      guard({ user: { role: 'admin' } }, res3, next3);
      expect(next3).toHaveBeenCalled();
    });
  });

  describe('errorHandler middleware', () => {
    const createTestApp = () => {
      const testApp = express();
      testApp.get('/multer-size', (req, res, next) => next({ name: 'MulterError', code: 'LIMIT_FILE_SIZE' }));
      testApp.get('/multer-field', (req, res, next) => next({ name: 'MulterError', code: 'LIMIT_UNEXPECTED_FILE' }));
      testApp.get('/multer-other', (req, res, next) => next({ name: 'MulterError', code: 'LIMIT_PART_COUNT', message: 'Too many parts' }));
      testApp.get('/json-parse', (req, res, next) => next({ type: 'entity.parse.failed' }));
      testApp.get('/jwt-expired', (req, res, next) => next({ name: 'TokenExpiredError' }));
      testApp.get('/jwt-invalid', (req, res, next) => next({ name: 'JsonWebTokenError' }));
      testApp.get('/pg-23505', (req, res, next) => next({ code: '23505' }));
      testApp.get('/pg-23503', (req, res, next) => next({ code: '23503' }));
      testApp.get('/pg-23514', (req, res, next) => next({ code: '23514' }));
      testApp.get('/pg-22p02', (req, res, next) => next({ code: '22P02' }));
      testApp.get('/pg-23502', (req, res, next) => next({ code: '23502' }));
      testApp.get('/pg-22001', (req, res, next) => next({ code: '22001' }));
      testApp.get('/operational', (req, res, next) => next({ isOperational: true, statusCode: 422, errorCode: 'CUSTOM_OP', message: 'Custom error' }));
      testApp.get('/unexpected', (req, res, next) => next(new Error('Sensitive DB stack detail')));
      testApp.use(errorHandler);
      return testApp;
    };

    test('[+] Memetakan seluruh error Multer, JSON, JWT, Postgres, operational, dan 500 dengan benar', async () => {
      const testApp = createTestApp();

      const cases = [
        ['/multer-size', 400, 'FILE_TOO_LARGE'],
        ['/multer-field', 400, 'INVALID_FILE_FIELD'],
        ['/multer-other', 400, 'UPLOAD_ERROR'],
        ['/json-parse', 400, 'INVALID_JSON'],
        ['/jwt-expired', 401, 'TOKEN_EXPIRED'],
        ['/jwt-invalid', 401, 'INVALID_TOKEN'],
        ['/pg-23505', 409, 'DUPLICATE_ENTRY'],
        ['/pg-23503', 400, 'FOREIGN_KEY_VIOLATION'],
        ['/pg-23514', 400, 'CHECK_CONSTRAINT_VIOLATION'],
        ['/pg-22p02', 400, 'INVALID_DATA_FORMAT'],
        ['/pg-23502', 400, 'NULL_VALUE_VIOLATION'],
        ['/pg-22001', 400, 'DATA_TOO_LONG'],
        ['/operational', 422, 'CUSTOM_OP'],
        ['/unexpected', 500, 'INTERNAL_SERVER_ERROR'],
      ];

      for (const [route, expectedStatus, expectedCode] of cases) {
        const res = await request(testApp).get(route);
        expect(res.statusCode).toBe(expectedStatus);
        expect(res.body.error).toBe(expectedCode);
      }

      const unexpectedRes = await request(testApp).get('/unexpected');
      expect(unexpectedRes.body.message).not.toContain('Sensitive DB stack detail');
    });
  });
});
