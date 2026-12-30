# Setup From Zero — Mac

## 1. Create the local project directory

```bash
mkdir -p ~/Projects/THOUGHTS-WITH-SMOKE
cd ~/Projects/THOUGHTS-WITH-SMOKE
mkdir -p 00_SHARED_DOCUMENTATION 01_AI_FULLSTACK_PRODUCT 02_BACKEND_JOB_SIMULATION 03_ENGINEERING_EVALUATION
```

Extract/copy this starter package into `01_AI_FULLSTACK_PRODUCT`.

## 2. Create GitHub repository

On GitHub:
1. Create a new repository named `thoughts-with-smoke-product`.
2. Choose Private initially (you can make it public later).
3. Do not initialize with a README, license or .gitignore if you will push the local starter as-is.
4. Copy the HTTPS or SSH repository URL.

Then in Terminal, from the product folder:

```bash
git init
git branch -M main
git add .
git commit -m "chore: initialize Thoughts with Smoke Track A"
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

Replace the placeholder with your actual repository URL. Do not type the placeholder literally.

## 3. Create Supabase project

1. Sign in to Supabase.
2. Create a new organization if needed, then create a project named `thoughts-with-smoke`.
3. Choose a strong database password and store it in a password manager.
4. Select a nearby region with good latency for your users and hosting region.
5. Wait for provisioning to complete.
6. In Project Settings / API, copy the Project URL and public anon/publishable key.
7. In the database connection panel, select a connection method suitable for your local machine and eventual hosting provider. Use a pooler if the host cannot use the direct connection.
8. Store the database URL securely. Do not commit it.

Supabase dashboard labels may change. Use the current dashboard's API and Connect/Database panels.

## 4. Open project in Antigravity

1. Open the local `01_AI_FULLSTACK_PRODUCT` folder as the workspace.
2. Copy `ANTIGRAVITY_MASTER_PROMPT.md` into the agent's task prompt.
3. Ensure all files in `docs/` are present in the workspace.
4. Ask the agent to inspect first and implement Stage A only.
5. Review the plan and file changes before approving broad edits.

## 5. First local verification

The agent should provide exact install/run commands after scaffolding. Typical development commands will be documented in the generated frontend/backend READMEs.

## 6. Important
- Keep credentials in local `.env` files and deployment secret settings.
- Never commit `.env`.
- Do not expose Supabase service-role keys to the browser.
- Confirm Git status before every push.


---

## 7. Run Locally (After Track A Build)

### Frontend (Mock Mode — works out of the box)
```bash
cd frontend
npm install
npm run dev
# Opens at http://localhost:5173/
```
Demo login accounts in mock mode:
- `elena@thoughtswithsmoke.dev` / `password123`
- `marcus@thoughtswithsmoke.dev` / `password123`
- Phone OTP demo code: `123456`

### Backend (FastAPI + Python 3.12 via `uv`)
```bash
cd backend
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -e ".[dev]"
cp .env.example .env  # fill in DATABASE_URL and SUPABASE_URL
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --reload --port 8000
```

### Switch Frontend to Live Supabase + FastAPI
```bash
cd frontend
cp .env.example .env
# Set:
#   VITE_USE_MOCK_API=false
#   VITE_API_BASE_URL=http://localhost:8000
#   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
#   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
npm run dev
```

### Run Tests & Checks
```bash
# Frontend
cd frontend && npm run lint && npm test && npm run build

# Backend
cd backend && .venv/bin/pytest -v && .venv/bin/ruff check app tests
```
