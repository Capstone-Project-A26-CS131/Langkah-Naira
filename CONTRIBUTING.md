# Contributing Guide — Langkah Naira

Terima kasih ingin berkontribusi. Ikuti panduan ini agar PR cepat direview dan merge.

---

## Branch Naming

| Type     | Format                    | Contoh                          |
| -------- | ------------------------- | ------------------------------- |
| Feature  | `feat/<short-desc>`     | `feat/parent-booking-history` |
| Bugfix   | `fix/<short-desc>`      | `fix/slot-quota-sync`         |
| Refactor | `refactor/<short-desc>` | `refactor/auth-middleware`    |
| Docs     | `docs/<short-desc>`     | `docs/api-contract-update`    |
| Chore    | `chore/<short-desc>`    | `chore/update-dependencies`   |
| Test     | `test/<short-desc>`     | `test/booking-unit-tests`     |

Aturan:

- Lowercase, kebab-case
- Maks 50 karakter setelah prefix
- Gunakan imperative mood: "add", "fix", "update" (bukan "added", "fixed")

---

## Commit Convention

Format: **Conventional Commits** (angular style)

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types

| Type         | Kapan Dipakai                           |
| ------------ | --------------------------------------- |
| `feat`     | Fitur baru user-facing                  |
| `fix`      | Bug fix                                 |
| `refactor` | Refactor tanpa behavior change          |
| `docs`     | Dokumentasi saja                        |
| `chore`    | Maintenance (deps, config, scripts)     |
| `test`     | Tambah/modify test                      |
| `style`    | Formatting, whitespace, no logic change |
| `perf`     | Performance improvement                 |
| `ci`       | CI/CD changes                           |

### Scope (opsional)

- `auth`, `students`, `therapists`, `bookings`, `ai`, `analytics`
- `fe` (frontend), `be` (backend), `ai-svc` (ai-service), `ds` (data-science)

### Examples

```
feat(be/students): add unlinked students endpoint for admin

fix(fe/booking): prevent double booking on rapid click

refactor(be/auth): extract token validation to middleware

docs(api): update analytics endpoint response schema

chore(deps): update express to 4.21.2

test(be/bookings): add unit test for status transition guard
```

### Breaking Changes

Tambah `BREAKING CHANGE:` di footer atau `!` setelah type:

```
feat(be/auth)!: change JWT payload structure

BREAKING CHANGE: payload now uses 'sub' instead of 'id'
```

---

## Pull Request Workflow

### 1. Before Opening PR

- [ ] Branch dari `main` dan up-to-date (`git pull origin main`)
- [ ] Lint pass: `npm run lint` (backend/frontend)
- [ ] Test pass: `npm test` (backend), `npm run test` (frontend - TODO)
- [ ] Build pass: `npm run build` (frontend)
- [ ] No console.error / debugger di code
- [ ] Self-review diff (`git diff main...HEAD`)

### 2. PR Template

Gunakan template `.github/pull_request_template.md` (akan dibuat). Minimal isi:

- **Description**: Apa yang diubah & why
- **Type**: feat/fix/refactor/docs/chore/test
- **Testing**: Steps to verify (manual/auto)
- **Screenshots**: Kalau UI change
- **Breaking changes**: Yes/No + migration steps
- **Checklist**: All items checked

### 3. Review Process

- Minimal **1 approval** dari tim lain
- CI harus hijau (GitHub Actions)
- No unresolved conversation
- Squash merge (default), delete branch after merge

### 4. After Merge

- Pull `main` lokal
- Delete local branch: `git branch -d <branch-name>`

---

## Code Style

### Backend (Node.js/Express)

- ESLint + Prettier (config di repo)
- 2 spaces indent, single quotes, trailing comma
- Async/await over promises
- Error handling: try/catch + next(err) ke global errorHandler
- Joi validation di schema file, dipanggil via `validate(schema)` middleware

### Frontend (React/Vite)

- ESLint + Prettier (config di repo)
- Functional components + hooks
- PascalCase component files: `StudentCard.jsx`
- camelCase hooks: `useAuthSession.js`
- Path aliases: `@/components`, `@/lib`, `@/features`
- CSS: Tailwind utility-first, custom CSS minimal

### AI Service (Python/FastAPI)

- Black + isort (line length 88)
- Type hints wajib (Pydantic models)
- Async endpoints
- Structured logging (no print)

### Data Science

- Jupyter notebooks: clear outputs before commit
- Requirements pinned di root `requirements.txt`
- Model artifacts (`.joblib`) di `models/` — track via Git LFS kalau >10MB

---

## Testing Requirements

### Backend

- Unit test: Jest + Supertest
- Coverage target: belum diset (TODO)
- Run: `npm test` (dari folder `backend/`)

### Frontend

- Unit test: Vitest + React Testing Library (TODO setup)
- E2E: Playwright (TODO setup)

### AI Service

- Pytest: `python -m pytest tests -v` (191 tests)
- Coverage: `pytest --cov=app tests`

### Integration

- Postman collection: `docs/postman_collection.json`
- CI: belum dikonfigurasi (TODO)

---

## Environment Setup

### Local Development

```bash
# Clone
git clone https://github.com/Capstone-Project-A26-CS131/Langkah-Naira.git
cd Langkah-Naira

# Backend
cd backend
npm install
cp .env.example .env
# Edit .env dengan Neon local/dev credentials
npm run dev

# Frontend
cd ../frontend
npm install
cp .env.example .env
npm run dev

# AI Service
cd ../ai-service
python -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

# Data Science
cd ../data-science
pip install -r ../requirements.txt
streamlit run dashboard/app.py
```

### Database

- Gunakan Neon branch `preview` atau local PostgreSQL
- Jangan pakai production `DATABASE_URL` untuk development

---

## Security

- **Jangan commit secrets** (.env, .pem, key files)
- Gunakan `.env.example` sebagai template
- Rotate `JWT_SECRET` kalau kebocoran
- Report security issue via private channel (email maintainer)

---

## Issue Reporting

Gunakan GitHub Issues dengan template:

- **Bug**: Steps to reproduce, expected vs actual, logs/screenshots
- **Feature**: Use case, acceptance criteria, mockup kalau UI
- **Question**: Label `question`, search existing issues dulu

---

## License

MIT License — lihat `LICENSE` file.

---

## Contacts

| Role                 | Name                      | GitHub                                                             |
| -------------------- | ------------------------- | ------------------------------------------------------------------ |
| AI Full-Stack (Lead) | Selly Supriyatin          | [github.com/seriouselly](https://github.com/seriouselly)            |
| AI Engineer          | Radityo Thurayya Putra    | [github.com/RaditPtr](https://github.com/RaditPtr)                  |
| Data Science         | Muhammad Haffel Ar Royyan | [github.com/felraeign](https://github.com/felraeign)                |
| Full-Stack           | Alfaizuna Aulia Ulloh     | [github.com/alfaizuna](https://github.com/alfaizuna)                |
| Full-Stack           | Muhammad Arifin           | [github.com/muhammadarifin30](https://github.com/muhammadarifin30)  |

Tag maintainer di PR untuk review cepat.
