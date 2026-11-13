# Thoughts with Smoke — Track A Starter

**Tagline:** Where Thoughts Take Shape.

This package is the source-of-truth starter for Track A: an AI-assisted, rapid MVP build using Antigravity, React, FastAPI, Supabase, Git and GitHub.

## Product goal

Build a polished, responsive personal note-taking and thought-management application. Track A creates the reference product. Track B will later reuse the frozen frontend and independently implement a new backend.

## Read first

1. `docs/PROJECT_CHARTER.md`
2. `docs/PRODUCT_REQUIREMENTS.md`
3. `docs/ARCHITECTURE.md`
4. `docs/UI_DESIGN_SYSTEM.md`
5. `docs/DATABASE_AND_API.md`
6. `docs/SECURITY_AND_ENVIRONMENT.md`
7. `docs/ANTIGRAVITY_RULES.md`
8. `ANTIGRAVITY_MASTER_PROMPT.md`

## Proposed repository layout

```text
thoughts-with-smoke-product/
├── frontend/
├── backend/
├── docs/
├── .gitignore
├── README.md
└── .env.example
```

## Rapid-build priorities

- Build a coherent, working MVP before optional features.
- Use Supabase for hosted PostgreSQL and Supabase Auth.
- Keep FastAPI as the application's business/API layer.
- Keep the frontend API client isolated so Track B can replace the backend without redesigning the UI.
- Do not commit secrets, `.env` files, service-role keys, access tokens or database passwords.

## Definition of a successful first release

A user can register/sign in, create and edit notes, search them, organize them, archive/pin them, delete/restore them, and use the app on desktop and mobile. User A must never access User B's notes. The app must have a documented setup path, tests for critical backend behavior, and a reproducible Git release.
