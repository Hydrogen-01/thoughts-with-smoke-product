# Antigravity Working Rules

1. Read project documentation before implementation.
2. Inspect existing code before editing.
3. Do not delete or replace working files without explaining the reason.
4. Work in small milestones and run checks after each milestone.
5. Never invent test results, deployments, credentials or GitHub actions.
6. Use `.env.example`; never commit real secrets.
7. Keep frontend API calls behind a typed adapter.
8. Keep business logic out of FastAPI route handlers.
9. Use migrations, not runtime schema creation.
10. Enforce user ownership on every user-scoped backend operation.
11. Add tests for authorization boundaries and core CRUD behavior.
12. Use accessible, responsive components and real interaction states.
13. Do not add optional infrastructure unless the MVP requires it.
14. If credentials are missing, finish the mock/local implementation and explain exactly what is needed.
15. At every milestone report changed files, commands run, test outcomes, blockers and next action.
16. Keep a `docs/DECISION_LOG.md` and `docs/IMPLEMENTATION_LOG.md`.
17. Do not claim the app is production-ready merely because it runs locally.
18. Preserve Track B portability: document API contracts and avoid frontend/backend implementation coupling.
