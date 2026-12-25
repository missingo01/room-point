# Room Point Phase 1 Stage 1.3 repository boundaries

Stage 1.3 is complete for the demo release. GitHub Pages serves the static Next.js frontend. Supabase runs the application backend. Real login and public signup remain disabled in staging and production.

## Implemented layout

| Path | Responsibility |
|---|---|
| `app/` | Next.js routes, static rendering, and browser interactions. `app/api/v1/` documents the external API boundary. |
| `src/lib/backend/` | Browser-safe HTTPS adapters and the Supabase browser client. API mode requests go to the configured Edge Function. Pages builds use mock mode. |
| `src/shared/contracts/` | Public API envelope, error and listing types. They describe data sent over HTTPS and can be imported without privileged dependencies. |
| `src/shared/validation/` | Browser-safe validation. The client checks the response envelope's object shape here before reading its fields. It preserves the existing HTTPS paths and error handling for valid responses. |
| `supabase/functions/` | The Deno `api` and `retention` entry points, service-role access, authorization, and privileged operations. |
| `src/server/` | A reserved location for server-only services, outside the Pages build graph. Current application backend code lives in `supabase/functions/`. |
| `supabase/migrations/`, `supabase/fixtures/`, `supabase/seed.sql` | Versioned SQL and synthetic environment data. |
| `tests/unit/`, `tests/e2e/`, `supabase/tests/` | Deterministic build policy checks, browser journeys, and Supabase CLI database-policy tests. Hosted integration probes live in `scripts/verify-stage1-environments.ps1`. |
| `docs/runbooks/` | Operational entry points for environments, build verification, and incident procedures. |

The [repository map](../docs/architecture/repository-map.md) records which directories are active and which are reserved. Next.js may prerender Server Components into static content during the build. That prerendering stays separate from application backend execution. [Next.js static export documentation](https://nextjs.org/docs/app/guides/static-exports)

## Build and verification

```sh
npm run test:pages-boundary
npm run build:pages
npm run check:pages-boundary
npm run check:pages-env
```

`build:pages` pins the approved mock configuration, clears generated analyzer route data from the previous build, and invokes `next build --analyze`. Turbopack records the actual module graph from that production export in `.next/diagnostics/analyze`. The verifier reads that build's snapshot with `next analyze export`. It rejects project backend, test, and operator modules in the frontend graph, Next.js route handlers, recognized server-only dependencies in browser output, and copied backend artifacts such as SQL. It also requires the analyzed browser chunk paths to match the actual files under `out/_next/static/chunks/`. This covers indirect imports before source names are lost to compilation. [Next.js Turbopack bundle analysis](https://nextjs.org/docs/app/guides/package-bundling)

Pull-request CI runs the policy tests and checks the production Pages export. The Pages deploy workflow repeats the boundary and environment checks before uploading only `out/`. Analyzer diagnostics stay in `.next/`. The [Stage 1.2 handoff](ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md) documents the separate variable and credential scan.

The Pages configuration disables Turbopack's filesystem build cache. A warm Next.js 16.5.1 build logged an analyzer panic after a test route was removed. The Pages verifier requires a fresh, complete snapshot. [Turbopack filesystem caching](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackFileSystemCache)

## Acceptance evidence — 25 December 2026

| Requirement | Verified result |
|---|---|
| Static frontend and application backend have distinct repository entry points | Public types moved into shared contracts. Frontend routes and adapters use the public surface. Deno and privileged operations remain under Supabase. |
| No server-only modules in the Pages build | The production mock export passed across 39 analyzed browser chunks and 291 exported files. Its browser chunk inventory matched the Turbopack graph. The Stage 1.2 environment check passed. |
| The gate rejects an actual backend import | A temporary Client Component that imported a `src/server/` file through an intermediate module caused the graph check to exit 1 and identify the backend path. The probe was removed and the clean Pages export passed again. |
| The guard handles incomplete analysis and unexpected artifacts | Five policy tests passed, including graph coverage, backend path, browser dependency, copied SQL, and chunk-inventory checks. |
| Real login remains disabled | Staging and production independently returned HTTP `200` for Auth and Room Point API health. Both reported public signup, email, and Google disabled. An anonymous request still received HTTP `401` on the protected route. |

Lint and TypeScript checks passed. The poisoned build and the clean rebuild both completed after the cache change, and the removed route was absent from the final analyzer data and static export. The GitHub workflow definitions were verified locally and remain in the working tree.

See the [Stage 1.4 handoff](ROOM_POINT_PHASE_1_STAGE_1_4_MIGRATIONS.md) for database migration tooling and upgrade evidence.
