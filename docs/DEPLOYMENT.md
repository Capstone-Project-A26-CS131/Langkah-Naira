# Deployment Guide — Langkah Naira

Panduan deploy end-to-end ke production (Vercel, Neon DB, Streamlit Cloud).

---

## Overview Arsitektur Production

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend  │     │   Backend   │     │  Database   │
│  (Vercel)   │────►│  (Vercel)   │────►│   (Neon)    │
└─────────────┘     └─────────────┘     └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │ AI Service  │
                    │  (Vercel)   │
                    └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   Data Sci  │
                    │ (Streamlit) │
                    └─────────────┘
```

---

## 1. Neon Database (PostgreSQL)

### Buat Project Neon
1. Login [Neon Console](https://console.neon.tech)
2. Create Project → pilih region `Asia Southeast (Singapore)` / `us-east-2`
3. Catat connection strings:
   - `DATABASE_URL` (pooled, untuk aplikasi)
   - `DATABASE_URL_UNPOOLED` (direct, untuk migrasi DDL)

### Konfigurasi Branch
- Default branch: `production`
- Optional: buat branch `preview` untuk PR/preview deploy
- Enable **IP Allowlist** → add `0.0.0.0/0` (Vercel dynamic IPs) atau restrict ke Vercel IP ranges

### Neon Object Storage (S3-compatible)
1. Di project Neon → Storage → Create bucket `uploads`
2. Catat credentials:
   - `AWS_ACCESS_KEY_ID`
   - `AWS_SECRET_ACCESS_KEY`
   - `AWS_ENDPOINT_URL_S3` (format: `https://<branch-id>.storage.<region>.neon.tech`)
   - `AWS_REGION` (default `us-east-2`)
   - `S3_BUCKET_NAME=uploads`

### Run Migrations
```bash
# Local dengan DATABASE_URL_UNPOOLED
export DATABASE_URL_UNPOOLED="postgresql://user:pass@endpoint.neon.tech/neondb?sslmode=require"

psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/001_init.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/002_add_student_soft_delete.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/003_therapists_and_slots.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/004_bookings.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/005_therapist_additional_roles.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/006_therapist_service_schedules.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/007_employee_role.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/008_slot_switch_policy_and_session_rules.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/009_performance_indexes.sql
psql "$DATABASE_URL_UNPOOLED" -f backend/migrations/010_add_booking_code.sql
```

Atau via script (dev only):
```bash
cd backend
export DATABASE_URL_UNPOOLED="..."
npm run db:reset
```

### Verify Connection
```bash
psql "$DATABASE_URL" -c "SELECT NOW() as current_time;"
# Harus return timestamp tanpa error SSL
```

---

## 2. Backend API (Vercel)

### Repository Setup
1. Push repo ke GitHub (main branch)
2. Vercel → Add New Project → Import Git Repository
3. Root Directory: `backend`
4. Framework Preset: **Other** (bukan Next.js)

### Environment Variables (Vercel Dashboard)
| Variable | Value | Notes |
|----------|-------|-------|
| `PORT` | `5001` | Vercel ignore, tapi local dev butuh |
| `NODE_ENV` | `production` | |
| `CLIENT_ORIGIN` | `https://langkah-naira.vercel.app` | Comma-separated kalau multiple |
| `JWT_SECRET` | `<generate 32+ char hex>` | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `7d` | |
| `DATABASE_URL` | `<Neon pooled connection string>` | Required |
| `DATABASE_URL_UNPOOLED` | `<Neon unpooled connection string>` | Required untuk migrasi |
| `NEON_BRANCH` | `production` | |
| `NEON_BRANCH_ID` | `<branch-id dari Neon>` | Optional |
| `S3_BUCKET_NAME` | `uploads` | |
| `AWS_ACCESS_KEY_ID` | `<Neon storage access key>` | |
| `AWS_SECRET_ACCESS_KEY` | `<Neon storage secret key>` | |
| `AWS_ENDPOINT_URL_S3` | `https://<branch-id>.storage.<region>.neon.tech` | |
| `AWS_REGION` | `us-east-2` | |
| `AI_SERVICE_URL` | `https://langkah-naira-ai.vercel.app` | Production AI service URL |
| `AI_SERVICE_TIMEOUT_MS` | `8000` | |

### Vercel Config (`backend/vercel.json`)
```json
{
  "buildCommand": "npm install",
  "outputDirectory": ".",
  "devCommand": "npm run dev",
  "installCommand": "npm install",
  "framework": null,
  "rewrites": [{ "source": "/(.*)", "destination": "/src/app.js" }],
  "functions": { "src/app.js": { "maxDuration": 30 } }
}
```

### Deploy
- Push ke `main` → auto deploy
- Atau manual: `vercel --prod` dari folder `backend/`

### Verify Production
```bash
curl https://langkah-naira-backend.vercel.app/api/health
# Expected: {"success":true,"data":{"database":"connected","neon_db_time":"..."}}

curl https://langkah-naira-backend.vercel.app/api/docs
# Swagger UI load
```

---

## 3. AI Microservice (Vercel)

### Repository Setup
Vercel project terpisah (atau mono-repo dengan root directory `ai-service`)

### Environment Variables
| Variable | Value | Notes |
|----------|-------|-------|
| `GEMINI_API_KEY` | `<Google AI Studio key>` | Required untuk suggest-followup |
| `GEMINI_MODEL` | `gemini-1.5-flash` | Check quota di Google AI Studio |
| `GEMINI_TIMEOUT_MS` | `5000` | |
| `PREDICTOR` | `crf` | Default, jangan ubah |
| `MODEL_PATH` | `ml/models/crf_final_v1.crfsuite` | Relative to root |
| `MIN_FIELDS` | `2` | Out-of-context threshold |
| `ALLOWED_ORIGINS` | `https://langkah-naira.vercel.app,https://langkah-naira-backend.vercel.app` | CORS |

### File Model
- `ml/models/crf_final_v1.crfsuite` harus ikut deploy (sudah di repo)
- Vercel Hobby limit 250MB, file ~85KB OK

### Deploy
```bash
cd ai-service
vercel --prod
```

### Verify Production
```bash
curl https://langkah-naira-ai.vercel.app/health
# Expected: {"status":"healthy","predictor":"crf-final-v1","is_real_model":true}

curl -X POST https://langkah-naira-ai.vercel.app/api/v1/extract-registration \
  -H "Content-Type: application/json" \
  -d '{"raw_text":"Test daftar anak Rizky lahir 10 Maret 2019 di Bekasi"}'
```

---

## 4. Frontend (Vercel)

### Repository Setup
Vercel project terpisah, Root Directory: `frontend`
Framework Preset: **Vite** (auto-detect)

### Environment Variables
| Variable | Value |
|----------|-------|
| `VITE_API_URL` | `https://langkah-naira-backend.vercel.app` |
| `VITE_DS_DASHBOARD_URL` | `https://langkah-naira-dashboard.streamlit.app` |
| `AI_SERVICE_URL` | `https://langkah-naira-ai.vercel.app` |
| `AI_SERVICE_TIMEOUT_MS` | `8000` |

### Build Config
- Build Command: `npm run build` (default)
- Output Directory: `dist` (default)
- Install Command: `npm install` (default)

### SPA Fallback (`frontend/vercel.json` optional)
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

### Deploy
Push ke `main` atau `vercel --prod` dari `frontend/`

### Verify Production
```bash
curl https://langkah-naira.vercel.app
# HTML load, tidak 404

# Check console: no CORS error, API calls ke backend production
```

---

## 5. Data Science Dashboard (Streamlit Community Cloud)

### Repository Setup
1. Login [Streamlit Community Cloud](https://share.streamlit.io)
2. New App → Connect GitHub repo
3. Branch: `main`
4. Main file path: `data-science/dashboard/app.py`
5. Requirements file: `requirements.txt` (di root repo)

### Environment Variables (Streamlit Secrets)
Di Streamlit Cloud → App → Settings → Secrets:
```toml
DATABASE_URL = "postgresql://user:pass@endpoint-pooler.neon.tech/neondb?sslmode=require"
```

### Python Version
- Streamlit Cloud pakai Python 3.11+ (specify di `runtime.txt` kalau perlu)
- `runtime.txt` content: `python-3.11.9`

### Deploy
- Auto deploy on push ke `main`
- Manual: "Reboot app" di dashboard

### Verify Production
```bash
curl https://langkah-naira-dashboard.streamlit.app
# Streamlit app load

# Embed mode
curl "https://langkah-naira-dashboard.streamlit.app/?embed=true"
# Clean UI tanpa sidebar Streamlit
```

---

## 6. CORS & Integration Checklist

### Backend CORS (`CLIENT_ORIGIN`)
```
https://langkah-naira.vercel.app
http://localhost:5173
```
No trailing slash. Comma-separated.

### AI Service CORS (`ALLOWED_ORIGINS`)
```
https://langkah-naira.vercel.app
https://langkah-naira-backend.vercel.app
```

### Frontend → Backend
- `VITE_API_URL` points to backend production
- Axios interceptor attach JWT dari localStorage

### Backend → AI Service
- `AI_SERVICE_URL` points to AI service production
- Timeout 8000ms (Vercel function max 30s, tapi AI service cold start bisa 5-10s)

### Frontend → Streamlit Embed
- `<iframe src="https://langkah-naira-dashboard.streamlit.app/?embed=true" ...>`
- Allow `iframe` di CSP (backend helmet config sudah allow)

---

## 7. DNS & Custom Domain (Optional)

### Vercel Custom Domain
1. Vercel Project → Settings → Domains
2. Add `api.langkahnaira.id` (backend), `langkahnaira.id` (frontend)
3. Configure DNS:
   - Type `CNAME` → `cname.vercel-dns.com`
   - Atau `A` → `76.76.21.21` (Vercel IP)

### Update CORS & Env
- `CLIENT_ORIGIN` add custom domain
- `VITE_API_URL` update ke custom domain backend
- Redeploy frontend & backend

---

## 8. Monitoring & Health Checks

### Endpoints
| Service | Health Endpoint | Expected |
|---------|----------------|----------|
| Backend | `GET /api/health` | `{"success":true,"data":{"database":"connected"}}` |
| AI Service | `GET /health` | `{"status":"healthy","predictor":"crf-final-v1"}` |
| Frontend | `GET /` | HTML 200 |
| Streamlit | `GET /` | Streamlit app load |
| Streamlit Embed | `GET /?embed=true` | Clean UI |

### Uptime Monitoring
- Vercel Analytics (built-in)
- Optional: UptimeRobot / Better Uptime ping `/api/health` tiap 5 menit

---

## 9. Rollback Procedure

### Vercel Rollback
1. Vercel Dashboard → Deployments
2. Klik "..." pada deployment sebelumnya → "Promote to Production"
3. Atau CLI: `vercel rollback <deployment-url>`

### Database Rollback
- Neon: Point-in-time restore (PITR) ke branch `production` timestamp sebelumnya
- Atau restore dari backup SQL (pg_dump)

### Quick Rollback Commands
```bash
# Backend rollback ke deployment sebelumnya
cd backend
vercel rollback

# Frontend rollback
cd frontend
vercel rollback

# AI Service rollback
cd ai-service
vercel rollback
```

---

## 10. Common Deployment Issues

| Issue | Cause | Fix |
|-------|-------|-----|
| `ECONNREFUSED` database | Wrong `DATABASE_URL`, Neon branch sleeping | Use pooled URL, check branch active, allowlist `0.0.0.0/0` |
| CORS error | `CLIENT_ORIGIN` mismatch | Exact match origin, no trailing slash, HTTPS |
| AI service 504 | Cold start > 8s timeout | Increase `AI_SERVICE_TIMEOUT_MS`, warm up via `/health` |
| File upload 400 | S3 credentials wrong, bucket not exist | Verify Neon Object Storage credentials, bucket `uploads` exists |
| Build fail Tailwind | `content` paths wrong in `tailwind.config.js` | Check paths include all `src/**/*.{js,jsx,ts,tsx}` |
| Streamlit deploy fail | `requirements.txt` missing, Python version | Root `requirements.txt` exists, add `runtime.txt` |
| JWT invalid | `JWT_SECRET` mismatch between deployments | Same secret di semua env, generate sekali saja |
| Rate limit 429 | Vercel IP shared, limit per IP | Increase limit atau custom key (user ID) |

---

## 11. Post-Deploy Verification Checklist

- [ ] Backend `/api/health` → database connected
- [ ] Backend `/api/docs` → Swagger UI load
- [ ] AI Service `/health` → predictor loaded
- [ ] AI Service `/api/v1/extract-registration` → return parsed JSON
- [ ] Frontend load → no console error
- [ ] Frontend login → JWT stored, redirect ke portal
- [ ] Parent portal → daftar anak, formulir, booking works
- [ ] Admin portal → verifikasi, terapis, slot, analytics works
- [ ] Analytics embed → Streamlit iframe load
- [ ] File upload foto → S3 URL returned
- [ ] Booking create → anti double-booking works
- [ ] Switch booking → status `switched`, quota restored

---

## 12. Environment Summary

| Service | Platform | URL | Root Dir |
|---------|----------|-----|----------|
| Frontend | Vercel | https://langkah-naira.vercel.app | `frontend/` |
| Backend | Vercel | https://langkah-naira-backend.vercel.app | `backend/` |
| AI Service | Vercel | https://langkah-naira-ai.vercel.app | `ai-service/` |
| Database | Neon | (internal) | - |
| Object Storage | Neon | (S3 endpoint) | - |
| Dashboard | Streamlit Cloud | https://langkah-naira-dashboard.streamlit.app | `data-science/` |

---

## Referensi
- [`backend/README.md`](../backend/README.md) — Backend setup detail
- [`frontend/README.md`](../frontend/README.md) — Frontend setup detail
- [`ai-service/README.md`](../ai-service/README.md) — AI service detail
- [`data-science/README.md`](../data-science/README.md) — Data Science detail
- [`docs/api-contract.md`](api-contract.md) — API kontrak