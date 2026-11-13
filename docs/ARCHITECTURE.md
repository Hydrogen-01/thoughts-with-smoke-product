# Architecture

## High-level design

```text
Browser
  ├── React + TypeScript UI
  ├── Supabase Auth client (session and access token)
  └── Typed API client / API adapter
           │ HTTPS + Bearer JWT
           ▼
      FastAPI /api/v1
       ├── Auth dependency (verify Supabase JWT)
       ├── API routers
       ├── Pydantic schemas
       ├── Services / business rules
       └── SQLAlchemy async repositories/session
                    │
                    ▼
            Supabase PostgreSQL
```

## Repository layout

```text
thoughts-with-smoke-product/
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── lib/api/
│   │   ├── hooks/
│   │   ├── pages/
│   │   └── styles/
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── api/v1/
│   │   ├── core/
│   │   ├── db/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── repositories/
│   │   └── services/
│   ├── alembic/
│   ├── tests/
│   └── pyproject.toml
├── docs/
├── .env.example
├── .gitignore
└── README.md
```

## Architectural rules
- React components never directly query PostgreSQL or Supabase tables.
- React components use feature hooks/services; services use the typed API client.
- API client is the single place for base URL, Bearer token and response/error handling.
- FastAPI routes perform HTTP concerns and delegate business rules to services.
- Services enforce ownership and domain rules.
- SQLAlchemy models are not returned directly; use Pydantic response schemas.
- Use Alembic for schema changes.
- Keep mock API adapter implementing the same interface as the real adapter.

## Deployment target
- Frontend: Vercel or equivalent static hosting.
- Backend: Render/Railway or equivalent Python ASGI hosting.
- Database/Auth: Supabase.
- Configure CORS to exact deployed frontend origin(s).
