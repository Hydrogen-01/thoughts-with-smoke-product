# Security and Environment

## Secret handling
- `.env` and `.env.*` files are ignored by Git; `.env.example` is safe to commit.
- Never put Supabase service-role keys, database passwords, JWT signing secrets or private keys in frontend variables.
- Vite variables prefixed with `VITE_` are public and shipped to the browser.
- Do not paste credentials into ChatGPT/Antigravity prompts unless the specific secure workflow requires it. Prefer entering them into local environment files or deployment secret settings.

## Authentication
- Supabase Auth handles user signup/signin and issues access tokens.
- Frontend sends the access token to FastAPI as a Bearer token.
- Backend verifies signature, issuer, expiration and audience using the correct Supabase project signing configuration.
- Prefer JWKS-based verification for asymmetric signing keys.
- Do not decode a JWT and trust its claims without signature verification.
- Do not accept user identity from a request body or query parameter.

## Authorization
- Every user-owned resource query is scoped by authenticated owner ID.
- Apply ownership checks to note, category, tag and checklist operations.
- Test cross-user access attempts.
- If using Supabase RLS, confirm the actual database connection propagates the user JWT. A backend connection using a privileged role may bypass RLS; in that case backend ownership checks are mandatory and RLS must not be described as the only protection.

## CORS
Allow only local development origin(s) and exact deployed frontend origin(s). Do not use `*` with credentials in production.

## Environment variables

### Frontend `.env`
```dotenv
VITE_API_BASE_URL=http://localhost:8000
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

### Backend `.env`
```dotenv
APP_ENV=development
APP_NAME=Thoughts with Smoke API
API_V1_PREFIX=/api/v1
FRONTEND_ORIGINS=http://localhost:5173
DATABASE_URL=postgresql+asyncpg://USER:PASSWORD@HOST:PORT/postgres?ssl=require
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_JWKS_URL=https://YOUR_PROJECT_REF.supabase.co/auth/v1/.well-known/jwks.json
SUPABASE_JWT_ISSUER=https://YOUR_PROJECT_REF.supabase.co/auth/v1
SUPABASE_JWT_AUDIENCE=authenticated
```

The exact connection string format depends on whether Supabase direct connection or a pooler is used and whether the deployment host supports IPv6. Choose the appropriate Supabase connection option and document it. URL-encode special characters in passwords.

## Minimum production checks
- HTTPS only.
- Strong database credentials.
- No service-role key in frontend.
- Restricted CORS.
- JWT verification enabled.
- Cross-user authorization tests pass.
- Debug mode disabled.
- Logs redact secrets.
- Database backups and recovery options reviewed.
