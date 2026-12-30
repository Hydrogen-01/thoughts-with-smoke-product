# Track B Handoff Protocol

Track A creates the reference product. Track B is a separate learning/employment simulation in which the developer independently builds a new backend.

## Freeze requirements
Before handoff:
- Approve the frontend visually and functionally.
- Confirm frontend can run against mock API adapter (`VITE_USE_MOCK_API=true`).
- Document all API calls, payloads, responses, auth requirements and errors (`docs/DATABASE_AND_API.md`).
- Record the Track A frontend commit SHA and Git tag (after initializing Git).
- Export the database ER diagram and migration history (`backend/alembic/versions/0001_initial_schema.py`).
- Document setup and known limitations (`docs/SETUP_FROM_ZERO.md`).
- Ensure no secrets or production user data are included.

## Track B rules
- Create a separate repository.
- Copy only the approved frontend release and shared public specifications (`frontend/` + `docs/`).
- Do not copy Track A backend source code, SQLAlchemy models, repositories, services or migrations (`backend/`).
- Independently analyze requirements, design the database and implement FastAPI backend.
- Use the API contract as a product requirement, not as permission to copy implementation.
- Maintain a separate engineering journal and evaluation record.

## Frontend API dependencies (for Track B parity)
Every business call flows exclusively through `frontend/src/lib/api/client.interface.ts` (`ApiClient`) and `frontend/src/lib/api/health-client.ts` (`HealthClient`):
- **Health:** `GET /health` → `{ status: 'ok', timestamp }`
- **Notes:** `GET /api/v1/notes`, `POST /api/v1/notes`, `GET /api/v1/notes/{note_id}`, `PATCH /api/v1/notes/{note_id}`, `DELETE /api/v1/notes/{note_id}` (soft-delete), `POST /api/v1/notes/{note_id}/restore`, `DELETE /api/v1/notes/{note_id}/permanent`, `POST|DELETE /api/v1/notes/{note_id}/pin`, `POST|DELETE /api/v1/notes/{note_id}/archive`, `POST|DELETE /api/v1/notes/{note_id}/tags/{tag_id}`
- **Categories:** `GET|POST /api/v1/categories`, `PATCH|DELETE /api/v1/categories/{category_id}`
- **Tags:** `GET|POST /api/v1/tags`, `PATCH|DELETE /api/v1/tags/{tag_id}`
- **Checklist:** `GET|POST /api/v1/notes/{note_id}/checklist-items`, `PATCH|DELETE /api/v1/notes/{note_id}/checklist-items/{item_id}`, `POST /api/v1/notes/{note_id}/checklist-items/reorder`
- **Error envelope:** `{ message, code, status, details? }` (`404` for inaccessible/foreign resources)
- **Pagination:** keyset cursor Base64 JSON `{ t: ISO_UTC, id: UUID }` ordered by `(updated_at DESC, id DESC)`

## Release record template
- Frontend Git tag: _(pending `git init` & release tag)_
- Frontend commit SHA: _(pending `git init` & initial commit)_
- Date prepared: 2026-12-30
- API contract version: v1 (`/api/v1`)
- Known frontend dependencies: React 18, Vite 5, Tailwind CSS 3, Radix UI, Lucide icons (Three.js removed)
- Mock adapter status: Verified (default when `VITE_USE_MOCK_API=true` or Supabase env vars omitted)
- Known limitations:
  - Live Supabase/PostgreSQL integration requires user-supplied `.env` credentials (`alembic upgrade head` verified offline for Postgres DDL).
  - Pack "fresh/smoked" counter resets on page reload in UI memory (notes themselves persist in `localStorage` / backend DB).
  - Google OAuth and Phone OTP use demo flows in mock mode (`OTP: 123456`).
  - Category/label rename UI is exposed in the API and backend, not yet inline in the management dialog.
  - Automated browser screenshot check was skipped because `chrome_devtools` MCP was not connected.
- Required environment variables (names only):
  - Frontend: `VITE_USE_MOCK_API`, `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
  - Backend: `APP_ENV`, `APP_NAME`, `API_V1_PREFIX`, `FRONTEND_ORIGINS`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWKS_URL`, `SUPABASE_JWT_ISSUER`, `SUPABASE_JWT_AUDIENCE`, `SUPABASE_JWT_SECRET` (optional HS256 fallback)
