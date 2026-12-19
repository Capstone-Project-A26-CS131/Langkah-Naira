# Security Guide — Langkah Naira

Praktik keamanan, threat model, dan incident response untuk aplikasi Langkah Naira.

---

## Threat Model (STRIDE)

| Threat | Mitigation |
|--------|------------|
| **Spoofing** | JWT signing (HS256), token expiry 7d, rate limit login/register |
| **Tampering** | HTTPS enforced (Vercel), DB constraints, input validation (Joi) |
| **Repudiation** | Audit logs (booking status changes, verifikasi, switch), immutable timestamps |
| **Information Disclosure** | RBAC strict, field-level filtering, no PHI in logs, error messages generic |
| **Denial of Service** | Rate limiting (express-rate-limit), Vercel DDoS protection, query timeouts |
| **Elevation of Privilege** | Role middleware (`authorize`), ownership checks (parent only own students) |

---

## Authentication & Authorization

### JWT
- Algorithm: HS256
- Secret: `JWT_SECRET` (min 32 char, rotate annually)
- Payload: `{ id, email, role, iat, exp }`
- Expiry: 7 days (`JWT_EXPIRES_IN`)
- Storage: Client localStorage (frontend), HttpOnly cookie (alternatif future)
- Refresh: Not implemented (TODO: refresh token rotation)

### Roles & Permissions

| Endpoint | admin | therapist | employee | parent |
|----------|-------|-----------|----------|--------|
| `POST /api/auth/register` | - | - | - | ✅ (role=parent only) |
| `POST /api/auth/login` | ✅ | ✅ | ✅ | ✅ |
| `GET /api/auth/me` | ✅ | ✅ | ✅ | ✅ |
| `PUT /api/auth/me` | ✅ | ✅ | ✅ | ✅ |
| `POST /api/auth/users` | ✅ | - | - | - |
| `PATCH /api/auth/users/:id/password` | ✅ | - | - | - |
| `POST /api/auth/staff` | ✅ | - | - | - |
| `POST /api/auth/parents` | ✅ | - | - | - |
| `GET /api/students` | ✅ | ✅ | - | - |
| `GET /api/students/my-students` | - | - | - | ✅ |
| `GET /api/students/unlinked` | ✅ | - | - | - |
| `POST /api/students/register` | - | - | - | ✅ |
| `PUT /api/students/:id` | ✅ | - | - | ✅ (own only) |
| `PATCH /api/students/:id/verify` | ✅ | - | - | - |
| `DELETE /api/students/:id` | ✅ | - | - | ✅ (own, not approved) |
| `POST /api/therapists` | ✅ | - | - | - |
| `PUT /api/therapists/:id` | ✅ | - | - | - |
| `DELETE /api/therapists/:id` | ✅ | - | - | - |
| `POST /api/therapists/slots` | ✅ | - | - | - |
| `POST /api/therapists/:id/ensure-week-slots` | ✅ | - | - | ✅ |
| `POST /api/bookings` | ✅ | - | - | ✅ (own students) |
| `PATCH /api/bookings/:id/status` | ✅ | ✅ (own) | - | ✅ (own, cancel only) |
| `POST /api/bookings/:id/switch` | ✅ | ✅ (own) | - | - |
| `PATCH /api/bookings/:id/detail` | ✅ | - | - | - |
| `GET /api/analytics/overview` | ✅ | - | - | - |
| `POST /api/ai/extract-registration` | ✅ | - | - | ✅ |
| `POST /api/ai/suggest-followup` | ✅ | - | - | - |

### Ownership Checks
- Parent: `student.parent_id === user.id`
- Therapist: `booking.therapist_id === therapist.id` AND `therapist.user_id === user.id`
- Admin: bypass ownership

---

## Input Validation

### Backend (Joi)
- All endpoints: `validate(schema)` middleware
- Schemas defined per module (`*.schema.js`)
- Whitelist approach: only allowed fields processed
- Enum strict validation
- Conditional validation (if `is_allergic` → `allergy_detail` required)
- Max lengths on all string fields
- File upload: multer limits (2MB, JPG/PNG/WEBP)

### Frontend
- Mirror validation in `lib/studentValidation.js`
- Prevents round-trip errors
- Not a substitute for server validation

---

## Rate Limiting

| Endpoint | Limit | Window | Key |
|----------|-------|--------|-----|
| `POST /api/auth/register` | 10 | 15 min | IP |
| `POST /api/auth/login` | 15 | 15 min | IP |

- Implemented: `express-rate-limit`
- Trust proxy enabled for Vercel (`app.set('trust proxy', 1)`)
- Response: 429 with `Retry-After` header
- TODO: Per-user limits for authenticated endpoints

---

## CORS Policy

### Backend
```javascript
const allowedOrigins = [
  'https://langkah-naira.vercel.app',
  'http://localhost:5173',
  ...process.env.CLIENT_ORIGIN?.split(',') || []
]
```
- No wildcard (`*`)
- Credentials: true
- Exact match required

### AI Service
```python
ALLOWED_ORIGINS = [
  'https://langkah-naira.vercel.app',
  'https://langkah-naira-backend.vercel.app'
]
```

---

## Data Protection

### PII / PHI Handling
- **Student data**: Full name, birth date, medical info (allergies, diagnosis), emergency contacts
- **Parent data**: Name, email, phone
- **Therapist data**: Name, NIP, phone, email

### Encryption
- **In transit**: TLS 1.2+ (Vercel/Neon enforced)
- **At rest**: Neon managed encryption (AES-256)
- **Passwords**: bcryptjs (cost 10) — never logged
- **JWT**: Signed, not encrypted (no sensitive data in payload)

### Data Minimization
- AI Service: Only 6 fields extracted, no raw text stored
- Gemini followup: Only field labels sent, no user text
- Logs: No PII, only error type + duration
- Database: Soft delete (`deleted_at`) not hard delete

### Retention
- No automated retention policy (TODO)
- Manual purge via admin soft delete
- Backup: Neon PITR (7 days default)

---

## File Upload Security

### Constraints
- Max size: 2MB
- Allowed MIME: `image/jpeg`, `image/png`, `image/webp`
- Field name: `photo` (strict)
- Storage: Neon Object Storage (S3-compatible, private bucket)

### Processing
- Multer memory storage → stream to S3
- No local disk write
- Filename: UUID + original extension
- No EXIF stripping (TODO: add sharp processing)

---

## Secrets Management

### Environment Variables
| Category | Variables | Rotation |
|----------|-----------|----------|
| Auth | `JWT_SECRET` | Annual / on leak |
| Database | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon managed |
| Storage | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Quarterly |
| AI | `GEMINI_API_KEY` | Per Google policy |
| External | None | - |

### Rules
- **Never commit** `.env`, `.env.local`, `*.pem`, `*.key`
- Use `.env.example` as template
- Vercel/Streamlit: Set in dashboard (encrypted)
- Local: `.gitignore` includes `.env*`
- Rotate `JWT_SECRET` → invalidate all sessions

---

## Dependency Security

### Scanning
```bash
# Backend
cd backend && npm audit

# Frontend
cd frontend && npm audit

# AI Service
cd ai-service && pip-audit

# All (GitHub)
# Dependabot alerts enabled
```

### Policy
- `npm audit fix` for non-breaking
- Pin versions in `package-lock.json` / `requirements.txt`
- Review `moderate`+`high` monthly
- No unpinned dependencies

---

## Logging & Monitoring

### What We Log
- Request: method, path, status, duration, user ID (if auth), IP
- Errors: stack trace (server only), error code, message
- Auth events: login success/fail, token refresh, password change
- Business events: booking create/switch/cancel, verification, student register

### What We DON'T Log
- Passwords, tokens, raw_text (AI), medical details, phone numbers
- Full request/response bodies
- PII in structured logs

### Tools
- Vercel Analytics (built-in)
- Console logs (development)
- TODO: Structured logging (pino), error tracking (Sentry)

---

## Incident Response

### Severity Levels
| Level | Criteria | Response Time |
|-------|----------|---------------|
| **P0 Critical** | Data breach, auth bypass, production down | <1 hour |
| **P1 High** | Major feature broken, security vuln with exploit | <4 hours |
| **P2 Medium** | Minor feature degraded, security vuln no exploit | <24 hours |
| **P3 Low** | Cosmetic, documentation, non-urgent | Next sprint |

### Playbook

#### P0: Data Breach / Auth Bypass
1. **Contain**: Revoke `JWT_SECRET` → force logout all users
2. **Assess**: Check logs for unauthorized access, query DB for anomalies
3. **Notify**: Team lead, Dicoding mentor, affected users (if PII exposed)
4. **Remediate**: Patch vuln, rotate all secrets, deploy hotfix
5. **Postmortem**: Write within 48h, update threat model

#### P1: SQL Injection / RCE Attempt
1. Block offending IP at Vercel/WAF
2. Review query patterns, ensure parameterized queries (pg uses `$1`)
3. Deploy WAF rule if pattern detected

#### P2: Rate Limit Bypass / DoS
1. Increase rate limit thresholds temporarily
2. Add Vercel Edge middleware for early reject
3. Review `express-rate-limit` config

---

## Security Checklist (Pre-Deploy)

- [ ] `JWT_SECRET` generated, not default
- [ ] `DATABASE_URL` uses pooled connection, SSL required
- [ ] `CLIENT_ORIGIN` exact match, no wildcard
- [ ] Rate limits configured on auth endpoints
- [ ] File upload: size + type validated
- [ ] CORS headers correct on all services
- [ ] No secrets in repo (run `git secrets --scan`)
- [ ] Dependencies audited (`npm audit`, `pip-audit`)
- [ ] Error messages generic in production
- [ ] HTTPS only (Vercel enforces)
- [ ] Admin accounts use strong passwords, 2FA on Vercel/Neon/GitHub
- [ ] Backup/restore tested (Neon PITR)

---

## Vulnerability Disclosure

Report security issues to: **security@langkahnaira.id** (alias to team lead)

Include:
- Description & impact
- Steps to reproduce
- Affected component/endpoint
- Suggested fix (optional)

We aim to:
- Acknowledge within 24h
- Fix critical within 72h
- Credit reporter (if desired)

---

## Compliance Notes

- **Medical data**: Not a healthcare provider under HIPAA/PDPA, but treat student health data as sensitive
- **Children data**: Parental consent via registration flow (parent creates account)
- **Data localization**: Neon region `us-east-2` (US) — evaluate for Indonesian PDP compliance
- **Audit trail**: Booking status changes, verifikasi, switch logged with user + timestamp

---

## Future Improvements

- [ ] Refresh token rotation + HttpOnly cookies
- [ ] 2FA for admin (TOTP)
- [ ] Audit log endpoint (admin only)
- [ ] Structured logging + Sentry integration
- [ ] WAF rules (Vercel Edge)
- [ ] Automated secret rotation (Neon/Vercel)
- [ ] Penetration testing (annual)
- [ ] Data retention policy + automated purge
- [ ] PDP compliance review (Indonesia)