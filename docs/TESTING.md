# Testing Guide — Langkah Naira

Strategi testing end-to-end untuk backend, frontend, AI service, dan integrasi.

---

## Test Pyramid

```
         E2E (Playwright + Postman)
        /                          \
   Integration (API contracts)     \
  /                                  \
Unit (Jest, Vitest, Pytest)           \
----------------------------------------
```

Target coverage:
- Backend: ≥80% statements, ≥70% branches
- Frontend: ≥70% components
- AI Service: ≥90% (sudah 191 tests)
- Integration: Critical paths 100%

---

## 1. Backend Testing (Jest + Supertest)

### Setup
```bash
cd backend
npm install
npm test
```

### Structure
```
backend/tests/
├── auth.test.js           # Register, login, me, update profile
├── students.test.js       # Register, CRUD, verification, soft delete
├── therapists.test.js     # CRUD, slots, service schedules
├── bookings.test.js       # Create, status transition, switch, double-booking
├── ai.test.js             # Extract registration, suggest followup
├── analytics.test.js      # Overview with filters
└── helpers/
    ├── authHelper.js      # Generate tokens, create test users
    └── dbHelper.js        # Seed/cleanup test data
```

### Running Tests
```bash
# All tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm test -- --coverage

# Single file
npm test -- auth.test.js

# Verbose
npm test -- --verbose
```

### Test Patterns

#### Auth Helper
```javascript
const { createTestUser, getAuthToken } = require('./helpers/authHelper')

// Create user + get token
const { user, token } = await createTestUser({ role: 'parent' })

// Use in request
await request(app)
  .post('/api/students/register')
  .set('Authorization', `Bearer ${token}`)
  .send(payload)
```

#### Database Cleanup
```javascript
const { cleanupTestData } = require('./helpers/dbHelper')

afterAll(async () => {
  await cleanupTestData()
})
```

#### Double Booking Test (Critical)
```javascript
test('POST /api/bookings - prevents double booking with concurrent requests', async () => {
  const slot = await createTestSlot({ max_quota: 1 })
  const student = await createTestStudent({ status: 'approved' })
  const token = await getParentToken(student.parent_id)

  // Fire concurrent requests
  const promises = Array(5).fill().map(() =>
    request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({ student_id: student.id, slot_id: slot.id, service_type: 'Test' })
  )

  const results = await Promise.all(promises)
  const success = results.filter(r => r.status === 201)
  const conflicts = results.filter(r => r.status === 409)

  expect(success).toHaveLength(1)
  expect(conflicts).toHaveLength(4)
})
```

---

## 2. Frontend Testing (Vitest + React Testing Library) — TODO

### Planned Setup
```bash
cd frontend
npm install -D vitest @testing-library/react @testing-library/user-event jsdom
```

### Config (`vite.config.js`)
```javascript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
  },
})
```

### Test Structure (Planned)
```
frontend/tests/
├── setup.js
├── components/
│   ├── ui/Button.test.jsx
│   └── forms/StudentForm.test.jsx
├── features/
│   ├── auth/LoginForm.test.jsx
│   ├── registration/RegistrationWizard.test.jsx
│   └── booking/SlotSelector.test.jsx
├── lib/
│   ├── authSession.test.js
│   └── studentValidation.test.js
└── integration/
    └── apiIntegration.test.jsx
```

### Run
```bash
npm run test
npm run test:coverage
```

---

## 3. AI Service Testing (Pytest)

### Setup
```bash
cd ai-service
python -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt
```

### Run
```bash
# All tests (191 tests)
python -m pytest tests -v

# Coverage
python -m pytest tests --cov=app --cov-report=term-missing

# Specific module
python -m pytest tests/test_crf_predictor.py -v
python -m pytest tests/test_followup.py -v

# Manual Gemini test (needs API key)
python -m tests.manual_followup_gemini
```

### Test Modules
```
ai-service/tests/
├── test_crf_predictor.py      # CRF extraction, out-of-context, normalization
├── test_followup.py           # Followup validation, template fallback, Gemini mock
├── test_schemas.py            # Pydantic validation
├── test_factory.py            # Predictor factory
├── manual_followup_gemini.py  # Manual Gemini integration test
└── conftest.py                # Fixtures
```

### Key Test Cases
- Valid extraction returns 6 fields (some null)
- Empty/invalid raw_text → 422 VALIDATION_ERROR
- Out-of-context (15 messages) → 422 OUT_OF_CONTEXT
- MIN_FIELDS threshold (2) enforced
- Followup missing_fields validation (1-6 items, allowlist)
- Gemini fallback to template on error/timeout
- No PHI in logs (error type + duration only)

---

## 4. Data Science Testing

### Notebook Validation
```bash
cd data-science
# Run notebook headless
jupyter nbconvert --execute --to notebook \
  notebooks/Capstone_Project_Langkah_Naira.ipynb \
  --output /tmp/test_output.ipynb
```

### Model Inference Test
```bash
python src/inference_service.py
# Expected: JSON with risk_probability, risk_tier, recommended_action
```

### Unit Tests (Planned)
```bash
# Dashboard components
python -m pytest dashboard/test_components.py -v

# Recommendation module
python -m pytest dashboard/test_rekomendasi_ruangan.py -v
```

---

## 5. Integration Testing (Postman)

### Collection
File: `docs/postman_collection.json` (100 requests)

### Run Locally
```bash
# Install Postman CLI
npm install -g postman-cli

# Login
postman login

# Run collection
postman collection run docs/postman_collection.json \
  -e docs/postman_environment_local.json \
  --iteration-data docs/postman_test_data.json
```

### CI Integration (Planned)
```yaml
# .github/workflows/postman-ci.yml
name: Postman API Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: postmanlabs/postman-cli-action@v1
        with:
          api-key: ${{ secrets.POSTMAN_API_KEY }}
          collection: docs/postman_collection.json
          environment: docs/postman_environment_production.json
```

### Test Data Variables
| Variable | Source |
|----------|--------|
| `base_url` | Environment (local/production) |
| `admin_token` | Auto-saved from login request |
| `therapist_token` | Auto-saved |
| `parent_token` | Auto-saved |
| `student_id` | Auto-saved from register |
| `therapist_id` | Auto-saved from create therapist |
| `slot_id` | Auto-saved from create slot |
| `booking_id` | Auto-saved from create booking |

---

## 6. E2E Testing (Playwright) — Planned

### Setup
```bash
cd frontend
npm install -D @playwright/test
npx playwright install
```

### Test Scenarios (Priority)
1. **Parent flow**: Register → login → fill form → upload photo → submit → verify status
2. **Admin flow**: Login → view pending → approve/reject → create therapist → create slot
3. **Booking flow**: Parent books slot → admin/therapist completes → switch student
4. **AI Autofill**: Paste WhatsApp text → click autofill → verify form populated
5. **Analytics**: Admin views dashboard → filter → verify KPIs update

### Config (`playwright.config.js`)
```javascript
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 2,
  workers: 2,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: 'npm run dev',
    port: 5173,
    reuseExistingServer: !process.env.CI,
  },
})
```

---

## 7. Contract Testing

### API Contract Validation
- Backend: Swagger/OpenAPI spec at `/api/docs.json`
- Postman collection assertions validate response schema
- Frontend: TypeScript interfaces mirror API types (manual sync)

### Breaking Change Detection
```bash
# Compare OpenAPI specs
npx @redocly/openapi-cli@latest diff \
  docs/openapi_old.json docs/openapi_new.json
```

---

## 8. Performance Testing

### Backend Load Test (Planned)
```bash
# Using Postman performance or k6
k6 run scripts/load_test.js \
  -e BASE_URL=https://langkah-naira-backend.vercel.app \
  -e VUS=50 -e DURATION=60s
```

### Target SLAs
| Endpoint | p95 Latency | Error Rate |
|----------|-------------|------------|
| `/api/auth/login` | <500ms | <0.1% |
| `/api/students/register` | <800ms | <0.5% |
| `/api/bookings` | <1000ms | <0.5% |
| `/api/analytics/overview` | <2000ms | <1% |
| `/api/ai/extract-registration` | <8000ms | <2% |

---

## 9. Test Data Management

### Seed Scripts
```bash
# Backend: Seed test users, students, therapists, slots
cd backend
node scripts/seed_test_data.js

# AI Service: Generate synthetic test data
cd ai-service
python -m ml.make_synthetic --n-train 100 --n-test 50 --seed 123
```

### Test Database
- Use Neon branch `preview` or separate test database
- Cleanup after each test suite (`afterAll` hooks)
- Parallel tests use unique IDs (UUID) to avoid collisions

---

## 10. CI/CD Pipeline (Current & Target)

### Current (GitHub Actions)
```yaml
# .github/workflows/keep_alive.yml only
```

### Target Pipeline
```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]
jobs:
  backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm', cache-dependency-path: 'backend/package-lock.json' }
      - run: cd backend && npm ci && npm test
  
  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm', cache-dependency-path: 'frontend/package-lock.json' }
      - run: cd frontend && npm ci && npm run build && npm run test
  
  ai-service:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: '3.11' }
      - run: cd ai-service && pip install -r requirements-dev.txt && python -m pytest tests --cov=app
  
  postman:
    runs-on: ubuntu-latest
    needs: [backend]
    steps:
      - uses: actions/checkout@v4
      - uses: postmanlabs/postman-cli-action@v1
        with:
          collection: docs/postman_collection.json
          environment: docs/postman_environment_production.json
```

---

## 11. Debugging Failed Tests

### Common Issues

| Issue | Debug Steps |
|-------|-------------|
| Test timeout | Increase `testTimeout` in Jest config, check async operations |
| DB connection fail | Verify `DATABASE_URL` in test env, check Neon branch active |
| Flaky double-booking test | Ensure test uses unique slot/student per run, check FOR UPDATE lock |
| AI service 503 in test | Mock `CRFPredictor` or use `dummy` predictor in test env |
| Frontend test act() warnings | Wrap async updates in `act()`, use `waitFor` |

### Debug Commands
```bash
# Backend: Run single test with debug
node --inspect-brk node_modules/.bin/jest tests/auth.test.js -t "login"

# Frontend: Debug in browser
npm run test -- --browser

# AI Service: Verbose pytest
python -m pytest tests/test_crf_predictor.py::test_out_of_context -vvs
```

---

## 12. Quality Gates

### Pre-Merge Checklist
- [ ] All unit tests pass (`npm test` / `pytest`)
- [ ] Build succeeds (`npm run build`)
- [ ] Lint passes (`npm run lint`)
- [ ] No new TypeScript errors (`tsc --noEmit` for frontend)
- [ ] Postman collection runs green on staging
- [ ] Coverage not decreased (baseline: backend 80%, AI 90%)

### Post-Merge
- CI runs on `main`
- Deploy preview environments (Vercel preview deployments)
- Monitor error rates in production (Vercel Analytics, Sentry - TODO)

---

## Referensi

- [`docs/DEPLOYMENT.md`](DEPLOYMENT.md) — Deploy environments for testing
- [`docs/api-contract.md`](api-contract.md) — API contracts for assertions
- [`docs/postman_collection.json`](postman_collection.json) — Integration test suite
- `backend/README.md` — Backend test commands
- `ai-service/README.md` — AI service test commands