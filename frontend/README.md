# Langkah Naira — Frontend

Client web (React 18, Vite, Tailwind CSS) untuk portal orang tua, karyawan, dan admin LK Naira Kencana.

---

## Quick Start

### Prerequisites
- Node.js ≥ 18
- Backend API running (`http://localhost:5001` default)

### Install & Run

```bash
cd frontend
npm install
cp .env.example .env
# edit .env jika perlu (VITE_API_URL, VITE_DS_DASHBOARD_URL)
npm run dev          # development server di http://localhost:5173
npm run build        # production build ke dist/
npm run preview      # preview build production lokal
```

---

## Scripts

| Script | Deskripsi |
|--------|-----------|
| `npm run dev` | Vite dev server dengan HMR |
| `npm run build` | Build production (minify, hash assets) |
| `npm run preview` | Serve `dist/` untuk verifikasi build |

---

## Tech Stack

| Layer | Library |
|-------|---------|
| Framework | React 18 + Vite |
| Routing | React Router DOM v6 |
| Styling | Tailwind CSS v3 + `tailwindcss-animate` |
| UI Components | Shadcn/UI pattern (`class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`) |
| HTTP Client | Axios (instance di `lib/backendApi.js`) |
| State | React Context (`lib/authSession.js`) + local state |
| Icons | Lucide React |

---

## Environment Variables

| Var | Required | Default | Deskripsi |
|-----|----------|---------|-----------|
| `VITE_API_URL` | Yes | `http://localhost:5001` | Backend API base URL |
| `VITE_DS_DASHBOARD_URL` | No  | `http://localhost:8501` | Streamlit dashboard URL (embed) |
| `AI_SERVICE_URL` | No  | `https://localhost:8000` | AI microservice (tidak dipakai langsung, via backend) |
| `AI_SERVICE_TIMEOUT_MS` | No  | `8000` | Timeout AI service |

> `VITE_` prefix wajib agar variable terbaca Vite di build time.

---

## Project Structure

```
frontend/
├── public/                  # Static assets (vite copies to dist root)
├── src/
│   ├── main.jsx             # Entry point, providers, router
│   ├── App.jsx              # Root layout, routes definition
│   ├── styles/
│   │   ├── theme.css        # CSS variables, light/dark theme
│   │   ├── layout.css       # Global layout utilities
│   │   └── components.css   # Component-specific styles
│   ├── lib/
│   │   ├── apiError.js      # Error class & handler (Axios interceptor)
│   │   ├── authSession.js   # AuthContext (login, logout, token, role, user)
│   │   ├── backendApi.js    # Axios instance + request/response interceptors
│   │   ├── parentProfileSync.js # Sync parent name/phone ke profil & students
│   │   ├── studentValidation.js # Validasi formulir client-side (mirror Joi)
│   │   └── utils.js         # Helpers (formatDate, currency, cn, dll)
│   ├── components/
│   │   ├── ui/              # Shadcn-style primitives (Button, Input, Card, Table, dll)
│   │   ├── common/          # Shared components (Layout, Navbar, Sidebar, Loading, ErrorBoundary)
│   │   ├── forms/           # Reusable form fields (Select, DatePicker, FileUpload, MultiSelect)
│   │   └── layout/          # Page shells (AdminLayout, EmployeeLayout, ParentLayout)
│   ├── features/            # Feature-based modules (colocated routes, components, hooks)
│   │   ├── auth/            # Login, Register, ProtectedRoute
│   │   ├── home/            # Landing page publik
│   │   ├── registration/    # Formulir pendaftaran siswa (multi-step, autofill AI)
│   │   ├── parent-portal/   # Dashboard orang tua (my-students, status, edit, delete)
│   │   ├── employee-portal/ # Portal karyawan (jadwal, booking, siswa)
│   │   ├── booking/         # Booking flow (slot list, create, status, switch)
│   │   └── admin-dashboard/ # Admin panel (verifikasi, terapis, slot, analytics, AI follow-up)
│   ├── data/
│   │   └── appData.js       # Static data (enum options: agama, hobi, diagnosis, dll)
│   └── assets/
│       ├── images/          # Logo, illustrations
│       └── ds-charts/       # Static charts dari Data Science (BQ1–BQ5, ML eval)
├── index.html
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── jsconfig.json
├── components.json          # Shadcn/UI config (aliases, paths)
├── .env.example
└── package.json
```

---

## Authentication Flow

```
┌─────────────┐     POST /api/auth/login      ┌─────────────┐
│   Login     │ ─────────────────────────────► │   Backend   │
│   Page      │ ◄───────────────────────────── │   (JWT)     │
└─────────────┘     { token, user }           └─────────────┘
       │
       ▼
┌─────────────┐
│ AuthContext │  ──► localStorage: token, user, role
│  Provider   │
└─────────────┘
       │
       ▼
┌─────────────┐     Axios Interceptor         ┌─────────────┐
│  All API    │ ─────────────────────────────► │   Backend   │
│  Calls      │   Authorization: Bearer <token>│   (Protected)│
└─────────────┘                                └─────────────┘
```

### Role-Based Routing
- `ProtectedRoute` wrapper di `features/auth/ProtectedRoute.jsx`
- Redirect ke `/login` jika tidak auth
- Redirect ke `/` jika role tidak diizinkan akses route

### Token Management
- Disimpan di `localStorage` (persist refresh)
- Axios interceptor auto-attach `Authorization` header
- 401 response → auto logout + redirect login

---

## UI & Styling

### Tailwind Config
- `tailwind.config.js`: custom colors, animations, container
- `components.json`: Shadcn/UI aliases (`@/components/ui`, `@/lib/utils`)

### Theme
- CSS variables di `styles/theme.css` (light/dark mode ready)
- `tailwindcss-animate` untuk transisi (accordion, dialog, toast)

### Component Pattern
```jsx
// Shadcn-style: cn() utility untuk merge class
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

<Button className={cn("w-full", variant === 'outline' && "border-2")} />
```

---

## Portals & Features

| Portal | Route Prefix | Role | Fitur Utama |
|--------|--------------|------|-------------|
| **Public** | `/` | — | Landing, login, register parent |
| **Parent** | `/parent` | `parent` | Daftar anak, detail formulir, edit (sebelum approved), hapus, booking jadwal, riwayat |
| **Employee** | `/employee` | `employee`, `therapist` | Jadwal terapi, booking miliknya, update status (completed/no_show), daftar siswa |
| **Admin** | `/admin` | `admin` | Verifikasi siswa, CRUD terapis & slot, ensure-week-slots, analytics (embed Streamlit), AI follow-up draft, manajemen akun |

### Key Features

#### 1. Formulir Pendaftaran (`features/registration`)
- Multi-step form (50+ field) mirror formulir fisik
- Validasi client-side (`studentValidation.js`) + server-side (Joi)
- **AI Autofill**: Paste teks WhatsApp → `POST /api/ai/extract-registration` → autofill form
- File upload foto 3x4 (drag-drop, preview, max 2MB)
- Null-safe: empty string enum → `null` sebelum submit

#### 2. Anti Double-Booking (`features/booking`)
- Skeleton loading saat fetch slot
- Validasi bentrok jadwal siswa (client + server)
- Slot real-time: `remaining_quota`, `is_switchable`, `switch_policy`
- Switch policy UI: admin/therapist ganti siswa pada slot `confirmed`

#### 3. Admin Analytics (`features/admin-dashboard/AnalyticsPage`)
- Embed Streamlit dashboard via `<iframe src="...?embed=true">`
- Real-time KPI cards (fetch `/api/analytics/overview` + auto-refresh)
- Filter: tanggal, status, terapis, ruangan, layanan

#### 4. AI Follow-up Draft (`features/admin-dashboard/AIFollowup`)
- Pilih field kosong → `POST /api/ai/suggest-followup` → copy pesan WhatsApp
- Fallback template jika AI gagal

---

## API Integration

### `lib/backendApi.js`
```js
// Singleton axios instance
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 15000,
})

// Request interceptor: attach token
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Response interceptor: handle 401, normalize error
api.interceptors.response.use(
  res => res.data, // unwrap { success, data, message }
  err => Promise.reject(normalizeError(err)) // apiError.js
)
```

### Usage di Components
```js
import { api } from '@/lib/backendApi'

const students = await api.get('/students', { params: { page: 1, status: 'approved' } })
const booking = await api.post('/bookings', { student_id, slot_id, service_type })
```

### Error Handling (`lib/apiError.js`)
```js
// Normalized error object
{ code: 'VALIDATION_ERROR', message: '...', details: [{ field, message }] }
// atau
{ code: 'FORBIDDEN', message: 'Parent tidak boleh akses data anak lain' }
```

---

## Testing

Belum dikonfigurasi (TODO). Rekomendasi:
- **Unit**: Vitest + React Testing Library
- **E2E**: Playwright (bisa integrate Postman via `postman application test`)
- **Contract**: Postman collection di `../docs/postman_collection.json`

---

## Deployment (Vercel)

### Otomatis via GitHub
1. Connect repo ke Vercel
2. Root Directory: `frontend`
3. Framework Preset: **Vite**
4. Environment Variables: isi `VITE_API_URL` (production backend URL), `VITE_DS_DASHBOARD_URL`
5. Build Command: `npm run build` (auto-detect)
6. Output Directory: `dist`

### `vercel.json` (opsional, kalau perlu SPA fallback)
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

---

## Common Issues

| Masalah | Solusi |
|---------|--------|
| CORS error | Backend `CLIENT_ORIGIN` include frontend URL (no trailing slash) |
| 401 Unauthorized | Token expired / tidak dikirim → cek `localStorage`, interceptor |
| AI autofill gagal | Cek backend `AI_SERVICE_URL`, timeout 8s, AI service `/health` |
| Slot tidak muncul | Pastikan terapis punya `therapist_service_schedules`, jalankan `ensure-week-slots` |
| Build error Tailwind | `npm run build` butuh `NODE_ENV=production`, cek `content` di `tailwind.config.js` |
| Hydration mismatch | Client-only code (localStorage, window) bungkus `useEffect` atau `dynamic import` |

---

## Referensi

- [`docs/api-contract.md`](../docs/api-contract.md) — Kontrak REST API
- [`docs/postman_collection.json`](../docs/postman_collection.json) — Test suite 100 request
- `backend/README.md` — Backend setup, migrations, scripts
- `ai-service/README.md` — AI microservice (ekstraksi, follow-up)
- `data-science/README.md` — Dashboard Streamlit, ML pipeline
- [Vite Docs](https://vitejs.dev/), [Tailwind CSS](https://tailwindcss.com/), [React Router](https://reactrouter.com/)