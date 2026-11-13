# Decision Log — Thoughts with Smoke

This log records major technical and architectural decisions made throughout the project lifecycle.

---

## Decision 001: Frontend Build Tooling and Design System Architecture
* **Date:** 2026-11-14
* **Status:** Approved & Implemented (Task A.1)
* **Context:**
  The project requires a fast, modular, type-safe, and calm editorial interface following the "Thoughts with Smoke" design guidelines with zero coupling to backend implementations during Stage A.
* **Decision:**
  1. Selected **Vite + React 18 + TypeScript** with standard project configuration.
  2. Selected **Tailwind CSS v3** coupled with `@radix-ui` unstyled primitives following shadcn/ui conventions (`class-variance-authority`, `clsx`, `tailwind-merge`).
  3. Established official brand tokens:
     - Orange: `#F48037` (`--primary`, key accents, active states)
     - Light: `#F2F3F4` (`--background` in light mode)
     - Grey: `#5E6064` (`--muted-foreground`, borders, subtle details)
     - Charcoal: `#212121` (`--foreground` in light mode, `--background` in dark mode)
  4. Enforced strict separation between UI primitives and business logic.
* **Consequences:**
  - Fast builds (HMR < 100ms, production build ~2.2s).
  - High accessibility (WAI-ARIA compliant Dialogs, Dropdowns, Tooltips, keyboard focus rings).
  - Ready for mock API adapter layer in Task A.2 without rework.
