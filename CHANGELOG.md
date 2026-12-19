# Changelog — Langkah Naira

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] - 2026-12-19

### Added
- Initial release of Langkah Naira MVP
- **Backend API** (Node.js/Express):
  - Authentication module: JWT register/login, profile management, admin user management
  - Students module: Registration form (50+ fields), photo upload, verification workflow, soft delete
  - Therapists module: CRUD therapists, slot/quota management, service schedules, ensure-week-slots
  - Bookings module: Anti double-booking with FOR UPDATE, status transitions, switch policy
  - AI wrapper: Extract registration, suggest follow-up (admin only)
  - Analytics: Overview endpoint with filtering (admin only)
  - Database migrations 001-010 (users, students, therapists, slots, bookings, indexes)
- **Frontend** (React/Vite/Tailwind):
  - Parent portal: Registration form with AI autofill, my students, booking, edit/delete
  - Employee portal: Schedule view, booking management, student list
  - Admin dashboard: Verification, therapist/slot management, analytics embed, AI follow-up draft
  - Shared UI components (Shadcn-style), auth context, API interceptors
- **AI Microservice** (FastAPI):
  - CRF model for registration extraction (6 fields: child_name, birth_place, birth_date, special_needs_diagnosis, living_with, parent_phone)
  - Gemini-powered follow-up message generation with template fallback
  - Out-of-context detection (MIN_FIELDS=2)
  - 191 automated tests
- **Data Science**:
  - Star schema ETL (fact_sesi_terapi + 3 dim tables)
  - BQ1-BQ5 business questions analysis
  - ML models: HistGradientBoosting (switch risk), Ridge Regression (weekly demand)
  - Streamlit dashboard with embed mode, multi-sheet Excel export
- **Documentation**:
  - API contract (docs/api-contract.md)
  - ERD diagram (docs/ERD.md, Mermaid)
  - Postman collection (100 requests, docs/postman_collection.json)
  - DEPLOYMENT.md guide
  - Service READMEs (backend, frontend, ai-service, data-science)

### Changed
- Migration 007: users.role CHECK constraint expanded to include 'employee'
- Migration 008: Booking status enum added 'no_show', 'switched'; switch tracking columns
- Migration 010: Human-readable booking_code (LN-YYYYMMDD-XXXXXX)

### Security
- JWT with httpOnly-ready structure, 7d expiry
- Rate limiting on auth endpoints (register 10/15min, login 15/15min per IP)
- CORS allowlist configured per environment
- Neon Object Storage for file uploads (max 2MB, JPG/PNG/WEBP)
- Input validation via Joi (backend) + client-side mirror

---

## [Unreleased]

### Planned
- Frontend unit tests (Vitest + React Testing Library)
- E2E tests (Playwright) with Postman integration
- Postman CI workflow (.github/workflows/postman-ci.yml)
- ADR documents for key architecture decisions
- CONTRIBUTING.md with branch/commit conventions
- TESTING.md and SECURITY.md
- Automated dependency updates (Dependabot/Renovate)
- Observability: structured logging, error tracking (Sentry)
- Performance: query optimization, caching layer (Redis/Upstash)

---

## Version History

| Version | Date | Description |
|---------|------|-------------|
| 1.0.0 | 2026-12-19 | Initial MVP release for Capstone A26-CS131 |
| 0.x.x | 2026-10 to 2026-12 | Development iterations (not versioned) |

---

## Release Process

1. Update version in `package.json` (backend, frontend, ai-service)
2. Update CHANGELOG.md with release notes
3. Create git tag: `git tag -a v1.0.0 -m "Release v1.0.0"`
4. Push tag: `git push origin v1.0.0`
5. Vercel auto-deploys from main branch
6. Streamlit Cloud auto-deploys from main branch

---

## Migration Notes

### v1.0.0 (Fresh Install)
- Run all migrations 001-010 in order
- Seed admin user: `INSERT INTO users (name, email, password, role) VALUES ('Admin', 'admin@lknaira.id', '<hashed>', 'admin');`
- Import Data Science employees: `npm run db:import-ds-employees -- --apply`

### Upgrading from Pre-1.0
- Backup database first
- Run pending migrations sequentially
- Verify booking_code backfill (migration 010)
- Clear browser cache for frontend (new build hash)