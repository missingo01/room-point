# Room Point Decisions Log

This file records meaningful engineering, product, architecture, security, and operational decisions made during code changes. It is part of the project handoff and must be updated with the same change set as the decision it explains.

## Maintenance rule

For every meaningful code or infrastructure change, add an entry containing:

- Date.
- Decision.
- Context and reason.
- Alternatives considered.
- Trade-off or risk accepted.
- Files or systems affected.

Do not log trivial formatting-only edits. If a decision changes a previous decision, link the earlier entry and explain the migration impact.

## Decision entries

### 2026-12-24 — Persist decision and flow documentation in the repository

- **Decision:** Maintain this `Decisions.md` file and [`FLOW.md`](FLOW.md) as mandatory project documentation, and enforce that rule in `AGENTS.md`.
- **Reason:** The project needs an auditable record of why implementation choices were made and how execution moves through the system; relying on conversational memory is not durable enough.
- **Alternatives considered:** Keep notes only in chat; store notes only in the Phase 0 handoff; use an external workspace note.
- **Trade-off accepted:** Repository documentation adds a small maintenance cost to each meaningful change, but it remains versioned, reviewable, and available to every future coding agent.
- **Affected files:** `AGENTS.md`, `Decisions.md`, `FLOW.md`.

### 2026-12-23 — Keep GitHub Pages static and host the backend externally

- **Decision:** Keep the Next.js frontend as a GitHub Pages static export and use an external HTTPS backend. Do not use Next.js API routes, Route Handlers, or Server Actions for backend execution.
- **Reason:** GitHub Pages serves static files and cannot execute a server runtime. Keeping the boundary explicit prevents private credentials, database access, and privileged operations from entering the Pages artifact.
- **Alternatives considered:** Move the web application to a server-capable host; add a separate Node API service.
- **Trade-off accepted:** Cross-origin API configuration and deployment coordination are required, but the frontend hosting decision remains compatible with the existing public Pages deployment.
- **Affected files:** Phase 0 handoff, architecture documentation, frontend backend adapter, Supabase Edge Function API.

### 2026-12-23 — Use Supabase Free in Mumbai for the initial backend

- **Decision:** Use Supabase Auth, PostgreSQL, private Storage, and Edge Functions in separate Free staging and production projects in Mumbai (`ap-south-1`), with a local Supabase CLI environment.
- **Reason:** It provides the required Auth, relational database, RLS, private media, and HTTPS function runtime in one managed boundary while honoring the current $0 launch constraint.
- **Alternatives considered:** Supabase plus a separate API service; another managed database/auth provider; a self-hosted backend.
- **Trade-off accepted:** Free-plan quotas, inactivity pausing, limited backup posture, and manual encrypted exports are accepted for the initial launch. No paid overage or upgrade is implicit.
- **Affected files:** `supabase/`, `.env.example`, backend plan, Phase 0 handoff, hosted-state verification.

### 2026-12-23 — Keep shops as a separate backend domain

- **Decision:** Include commercial shops in backend v1 as listing kind `shop` with category `shop`, separate fields, moderation projection, and discovery behavior from residential listings.
- **Reason:** The frontend already has a distinct shop directory and wizard. Keeping the domain separate prevents commercial fields and rules from contaminating residential categories and queries.
- **Alternatives considered:** Keep shops frontend-only; mix shops into the residential listing enum.
- **Trade-off accepted:** The backend has an additional domain and test surface, but the data model and public projections remain clearer and safer.
- **Affected files:** migration, Edge Function API, OpenAPI contract, frontend adapter, Phase 0 documentation.

### 2026-12-23 — Preserve mock mode while adding real backend mode

- **Decision:** Default the frontend to `mock` mode and support explicit `staging`/`production` modes through public environment configuration. Real mode fails clearly when required public configuration is missing.
- **Reason:** Existing prototype workflows and browser acceptance tests must remain usable while backend deployment is staged separately.
- **Alternatives considered:** Replace mock mode immediately; silently fall back to mock data when a real API is unavailable.
- **Trade-off accepted:** Two execution paths must be maintained temporarily, but silent production fallback is avoided because it could hide backend outages or create misleading user behavior.
- **Affected files:** `src/lib/backend/`, auth form, listings page, enquiry composer, `.env.example`.

### 2026-12-24 — Provision local Supabase with Docker and keep hosted environments separate

- **Decision:** Use the repository Supabase CLI configuration for local development, run it in Docker, seed only synthetic data, and keep staging/production as separate Free Mumbai projects with separate project-scoped credentials and operational records.
- **Reason:** Stage 1.1 requires isolation across database, Auth, Storage, API origin, logs, backups, and test data. The existing local configuration provides the disposable environment while the two hosted project references provide the hosted isolation boundary.
- **Alternatives considered:** Use one hosted project for all environments; use local-only SQLite/Postgres without Supabase Auth/Storage parity; copy staging data into production.
- **Trade-off accepted:** Free-plan hosted backups remain manual encrypted exports and remote migrations/functions are staged separately; this avoids cross-environment data leakage and accidental production writes.
- **Affected files:** `supabase/config.toml`, `supabase/seed.sql`, `supabase/migrations/20261223000000_room_point_initial_schema.sql`, `instructions/ROOM_POINT_PHASE_1_STAGE_1_1_ENVIRONMENTS.md`, `scripts/verify-stage1-environments.ps1`.

### 2026-12-24 — Compare Storage owner IDs as text in Storage RLS policies

- **Decision:** Compare `storage.objects.owner_id` with `auth.uid()::text` in Storage insert/read/delete policies.
- **Reason:** Supabase Storage exposes `storage.objects.owner_id` as text, while `auth.uid()` returns UUID. Direct comparison prevents the migration from applying.
- **Alternatives considered:** Cast `owner_id` to UUID; change the managed Storage table; remove owner checks.
- **Trade-off accepted:** Text comparison preserves the managed table type and avoids invalid casts while retaining owner-scoped access checks.
- **Affected files:** `supabase/migrations/20261223000000_room_point_initial_schema.sql`.

