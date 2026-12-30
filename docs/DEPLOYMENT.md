# Deployment Guide — Thoughts with Smoke

Production deployment uses:
- **Frontend:** Vercel (`frontend/` with [vercel.json](../frontend/vercel.json))
- **Backend:** Render (`backend/` with [render.yaml](../render.yaml)) or Railway ([Procfile](../backend/Procfile))
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (Email + Google OAuth)

---

## 1. Deploy Backend on Render

1. Open https://dashboard.render.com/ → **New → Blueprint** (or **Web Service**).
2. Connect your GitHub repo: `https://github.com/Hydrogen-01/thoughts-with-smoke-product`.
3. Render reads `render.yaml` automatically (`rootDir: backend`, Python `3.12.13`, health check `/health`).
4. Set these environment variables in Render (**never commit secrets**):
   - `APP_ENV` = `production`
   - `FRONTEND_ORIGINS` = `https://YOUR-VERCEL-APP.vercel.app` *(exact origin, no trailing slash, no `*`!)*
   - `DATABASE_URL` = your Supabase **Session or Transaction Pooler** URL (recommended for Render IPv4 compatibility):
     - Format: `postgresql+asyncpg://postgres.<ref>:<URL_ENCODED_PASSWORD>@aws-0-<region>.pooler.supabase.com:6543/postgres?ssl=require`
     - `app/db/session.py` automatically disables `asyncpg` statement caching when using `pooler.supabase.com` / port `6543`.
   - `SUPABASE_URL` = `https://vukigyemeunpstrpdicm.supabase.co`
   - `SUPABASE_JWKS_URL` = `https://vukigyemeunpstrpdicm.supabase.co/auth/v1/.well-known/jwks.json`
   - `SUPABASE_JWT_ISSUER` = `https://vukigyemeunpstrpdicm.supabase.co/auth/v1`
   - `SUPABASE_JWT_AUDIENCE` = `authenticated`
5. Deploy and verify `https://YOUR-RENDER-SERVICE.onrender.com/health` returns `{ "status": "ok", ... }`.

---

## 2. Deploy Frontend on Vercel

1. Open https://vercel.com/new → import `Hydrogen-01/thoughts-with-smoke-product`.
2. Set **Root Directory** to **`frontend`**.
3. Build settings (auto-detected):
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Set these Environment Variables in Vercel:
   - `VITE_USE_MOCK_API` = `false`
   - `VITE_API_BASE_URL` = `https://YOUR-RENDER-SERVICE.onrender.com` *(no trailing slash)*
   - `VITE_SUPABASE_URL` = `https://vukigyemeunpstrpdicm.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = your public `sb_publishable_...` key *(never service-role key!)*
5. Click **Deploy** and copy your live `https://YOUR-VERCEL-APP.vercel.app` URL.

---

## 3. Update Allowed Origins (Critical!)

1. **Render:** Update `FRONTEND_ORIGINS` to your exact Vercel URL (`https://YOUR-VERCEL-APP.vercel.app`) and redeploy if changed.
2. **Supabase → Authentication → URL Configuration:**
   - **Site URL:** `https://YOUR-VERCEL-APP.vercel.app`
   - **Redirect URLs:** keep `http://localhost:5173/**` and add `https://YOUR-VERCEL-APP.vercel.app/**`.
3. **Google Cloud Console → Google Auth Platform → Clients → your Web client:**
   - Under **Authorized JavaScript origins**, add `https://YOUR-VERCEL-APP.vercel.app`.
   - *(Authorized redirect URI stays `https://vukigyemeunpstrpdicm.supabase.co/auth/v1/callback`!)*

---

## 4. Production Smoke Test
- Open your live Vercel URL.
- Test **Sign in with Email** and **Continue with Google**.
- Click **Pull & Light**, write a note, wait for **`Saved`**, click **Finish & Ash**, and refresh the page to confirm persistence.
