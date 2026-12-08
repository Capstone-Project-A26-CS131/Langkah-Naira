const request = require('supertest');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  connect: jest.fn(),
  end: jest.fn(),
}));

const app = require('../src/app');

describe('Swagger / OpenAPI Documentation', () => {
  test('GET / menyertakan tautan dokumentasi /api/docs', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.docs).toBe('/api/docs');
  });

  test('GET /api/docs.json mengembalikan spesifikasi OpenAPI 3.0.3 lengkap', async () => {
    const res = await request(app).get('/api/docs.json');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.info.title).toBe('Langkah Naira REST API');
    expect(res.body.components.securitySchemes.bearerAuth).toBeDefined();

    const paths = Object.keys(res.body.paths);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/api/health',
        '/api/auth/register',
        '/api/auth/login',
        '/api/students/register',
        '/api/therapists',
        '/api/therapists/slots',
        '/api/bookings',
        '/api/analytics/overview',
        '/api/ai/extract-registration',
      ])
    );
  });

  test.each(['/api/docs', '/api/docs/'])(
    'GET %s merender Swagger UI HTML dengan CDN jsDelivr tanpa blokir CSP',
    async (route) => {
      const res = await request(app).get(route);
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/html/);
      expect(res.headers['content-security-policy']).toBeUndefined();
      expect(res.text).toContain('Langkah Naira API Docs');
      expect(res.text).toContain('SwaggerUIBundle');
      expect(res.text).toContain('/api/docs.json');
    }
  );
});
