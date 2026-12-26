# Room Point Execution Flow

This file documents how code execution moves between entry points, components, adapters, functions, and data stores. Update it whenever a meaningful route, function, integration, or control-flow change is made.

## Runtime entry points

### Development and build

1. `npm run dev` starts the Next.js development server through `next dev`.
2. `npm run build` compiles the normal Next.js application. `npm run build:pages` runs `scripts/build-pages.mjs` to start Next.js with the Pages base path, mock mode, and blank API and Supabase settings. Next.js writes the static artifact to `out/`.
3. `npm run lint`, `npm run typecheck`, and `npm run test:e2e` validate the repository through the scripts in `package.json`.
4. The production frontend entry point is a browser-loaded static page from GitHub Pages. GitHub Pages does not execute backend code.

### Pages artifact verification

1. The Pages build job in `ci.yml` runs independently of browser acceptance. `build:pages` runs `next build --analyze`, producing the static export in `out/` and the module snapshot in `.next/diagnostics/analyze/`.
2. `verify:pages` checks the required routes and runs the boundary tests, graph check, and credential scan. The graph check compares Turbopack's client chunks to the artifact before it can be uploaded.
3. After a successful push CI run from this repository's `main`, `deploy-pages.yml` checks out the exact tested SHA, rebuilds, and reruns `verify:pages` before uploading `out/`. The separate deploy job needs that artifact and waits for approval in `github-pages`.

### Backend release

1. A dispatch of `deploy-backend.yml` on `main` calls the read-only `ci.yml` at the same commit. A failed, skipped, or cancelled CI result blocks the deploy job.
2. On success the job enters the selected environment. GitHub holds production jobs for owner approval and restricts both backend environments to `main`.
3. A rehearsal acknowledges the gate after review. An applied release checks out the same SHA and calls `deploy-supabase.ps1` with the selected project's protected credentials. Each hosted environment has a separate project-scoped token. The migration-only option applies SQL and exits before deploying either Edge Function, with Vault updates skipped.

### Next.js page entry points

- `app/(public)/listings/page.tsx` renders public listing discovery.
- `app/(auth)/auth-form.tsx` renders demo-only account previews and creates the local demo session in mock mode. Hosted API modes display the launch notice for account access.
- `app/(student)/student/enquiry-composer.tsx` handles enquiry creation for a student and chooses real or mock behavior.
- Other App Router pages render the student, owner, moderator, and public UI surfaces. Their backend interaction should go through shared adapters rather than direct database access.

## Frontend mode selection

1. A browser bundle loads `src/lib/backend/config.ts`.
2. `NEXT_PUBLIC_BACKEND_MODE` selects `mock`, `staging`, or `production`; any unsupported or missing value becomes `mock`.
3. `isRealBackend` is true only for `staging` or `production`.
4. Real mode requires `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; `assertBackendConfiguration()` throws when a required value is absent.
5. Mock mode continues to use the existing browser-local demo workflows. Real mode must not silently fall back to mock data when the API is unavailable.

## Account access

```text
AuthForm in mock mode
  -> handleDemoSignIn()
  -> roommx-demo-session-v1 in browser storage
  -> demo owner or student page
```

- Demo preview form submissions stay in the browser. They do not initiate account registration, recovery, or a login request.
- The static `/auth/callback` page shows the launch notice. The Supabase browser client skips automatic URL session handling in the current release.
- Hosted Auth still serves project health and validates bearer tokens for protected API operations. The projects have public signup, email sign-in, and Google disabled until the launch setup.

### Stage 2.1 provider integration

1. The application provider entry point is `getAccountAuth()` in `src/lib/backend/auth.ts`. While the fixed gate is off, calling it raises `AUTH_DISABLED` before client creation. The current forms use their browser-only previews.
2. The test harness starts a disposable loopback Supabase project with confirmation email enabled and injects its public and service keys into the test process. It instantiates `createAuthProvider()` with the enabled test client.
3. Registration sends a fixed callback URL. The local mail capture yields the provider verification link, and the integration test follows it to the application callback, exchanges its PKCE code, and checks the provider user.
4. Recovery follows the same provider exchange with a recovery event. Password updates require that event and the matching user, then sign the local session out.
5. Session reads and refreshes validate the provider user and reject expired, deleted, or banned accounts. The adapter exposes subscription events and a disposal function.
6. The harness removes its synthetic identity, stops the disposable stack, clears its process credentials, and removes the temporary workspace.

### Stage 2.2 static-site session flow

```text
getAccountAuth()
  -> fixed disabled gate raises AUTH_DISABLED before creating a client

Enabled disposable Auth harness (future application gate stays off)
  -> createStaticSessionOptions() in src/features/auth/session.ts
  -> custom SDK storage + unique document storage/channel key
  -> createClient() -> createAuthProvider(..., sessionStore)
  -> session JSON -> closure-owned memory only
  -> PKCE writes -> validate shape -> project/path-scoped sessionStorage record
  -> provider redirect -> dispose old document client -> construct new client
  -> map new SDK verifier keys to stable PKCE records -> exchange code once
  -> checkedSession() -> provider getUser() -> validated user
```

1. Normal application client construction uses the same options factory, with persistence and automatic refresh disabled by the fixed gate. No browser storage is needed in that state. The enabled custom adapter never uses `localStorage`. Its `persistSession` option selects the adapter, whose account-session values live in memory.
2. A PKCE record expires ten minutes after its write. Reads prune invalid/expired records, without renewing their lifetime. Missing/blocked tab storage prevents account-link completion and never triggers a persistent-token fallback.
3. The SDK rotates near-expiry tokens. Browser foreground handling belongs to the SDK. Its normal per-storage-key session notification channel is unique per document, so separate tabs do not share credentials. There is no cross-tab application session synchronization.
4. Explicit sign-out and recovered-password completion call `clearSession("global")`. Its `finally` path clears/seals the memory store and pending PKCE records. On failure, a tokenless local SDK sign-out updates SDK state, then the adapter reports `AUTH_UNAVAILABLE` for unconfirmed remote revocation. Only a new interactive sign-in or validated callback attempt resumes memory writes. Invalid/expired account cleanup uses local scope.
5. A reload/new independent tab starts without account tokens. Client navigation can retain the singleton. Closing/reloading does not revoke a remote or stolen copy; successful global logout revokes refresh access and existing access tokens can outlive logout until expiry.
6. `apiFetch()` reads the SDK session, adds the bearer header if present, and fetches only the configured external endpoint with cookies omitted, redirects rejected and caching disabled. It surfaces errors without replaying mutations.

The [session-model handoff and security review](instructions/ROOM_POINT_PHASE_2_STAGE_2_2_STATIC_SESSION_MODEL.md) records the XSS/shared-origin trade-off, browser privacy behavior, verification scope and launch activation boundary.

### Stage 2.3 profile and staff record flow

```text
Disposable Auth insertion (public application login stays off)
  -> auth.users insert
  -> on_auth_user_created trigger
  -> public.handle_new_user() as database owner
  -> private.initial_profile_name() + student/owner metadata whitelist
  -> profiles(id = provider UUID, status, timestamps)
  -> generated account_type mirrors the compatibility role

Authenticated self profile update through the Data API
  -> column grants permit only display_name/city
  -> self/active RLS policy
  -> protected-field guard -> server updated_at trigger
  -> PostgreSQL validation -> updated profile
```

1. Migration `20261226042054` adds profile state, backfills missing profiles and tightens inherited grants. It renames the old staff table, adds grant/revocation history, quarantines its legacy rows with audit evidence and creates the security-invoker read alias.
2. `manage-staff.yml` on `main` runs full CI, then enters the selected GitHub environment. Production uses the existing owner approval protection. The job calls `manage-staff-membership.ps1` with typed inputs and a project-specific protected credential.
3. The script validates the workflow/ref/repository/CI/environment and pins the remote project. For local rehearsals it explicitly selects the workspace's Docker database. It quotes SQL values, sets operator context inside a transaction, and invokes the private grant/revoke function as a database operator.
4. A grant checks role, reason/reference, non-self attribution and confirmed/active/unbanned target. It inserts the membership and matching audit event atomically. A revoke locks the exact grant row, records its end and audit, and preserves the first revocation on repeats. New grants create new UUIDs; one active membership per user is enforced by an index.
5. `is_staff()` uses `auth.uid()` and joins live membership, profile status and provider state. The Edge API validates the bearer user, reads canonical account/membership records and denies inactive accounts/memberships. It never takes staff authority from user metadata. Revoking a grant changes the next API result without a new JWT.
6. The disposable verifier runs all three pgTAP files, the actual operator script and Auth/Data API/Edge tests. Upgrade rehearsals also inject a legacy staff row and remove one profile, then prove inactive history and backfill after migration. Strict database lint covers `public,private`.

Public forms, callback handling and the fixed `realLoginEnabled` gate remain inactive. The new migration/API/workflow are not yet a hosted release. The [operator runbook](docs/runbooks/staff-memberships.md) and [Stage 2.3 evidence](instructions/ROOM_POINT_PHASE_2_STAGE_2_3_PROFILE_STAFF_RECORDS.md) describe the rollout boundary.

## Public listings flow

```text
ListingsPage
  -> fetchPublicListings() in src/lib/backend/listings.ts
  -> apiFetch() in src/lib/backend/api.ts
  -> getSupabaseBrowserClient().auth.getSession()
  -> fetch(`${NEXT_PUBLIC_API_BASE_URL}/v1/listings`)
  -> Supabase Edge Function API
  -> publicListings()
  -> published listings query
  -> JSON data/meta response
  -> apiFetch() checks the envelope with the shared JSON object guard
  -> ListingsPage filters, sorts, and renders
```

In mock mode, the page uses synthetic fixtures and browser-local dynamic listings instead of making the API request. In real mode, an unavailable API produces an explicit unavailable state and does not substitute mock listings.

## Student enquiry flow

```text
EnquiryComposer.submit()
  -> validate message and student session
  -> apiFetch(`/v1/listings/{id}/enquiries`)
  -> attach Supabase bearer token, publishable key, request ID, and idempotency key
  -> Edge Function authenticated()
  -> requireRole(student)
  -> checkRateLimit()
  -> createEnquiry()
  -> PostgreSQL create_enquiry RPC
  -> audit_events insert
  -> JSON success/error envelope
  -> EnquiryComposer success or error state
```

The database RPC enforces the active-enquiry and idempotency invariants. Mock mode instead writes synthetic records to browser `localStorage` and never sends a real message.

## Edge Function request flow

1. Supabase invokes `supabase/functions/api/index.ts` through `Deno.serve()`.
2. `responseHeaders()` applies the allowlisted CORS response headers.
3. `OPTIONS` requests return a 204 preflight response.
4. The function normalizes the path by removing `/api` and trailing slashes.
5. `clients()` creates the server-side Supabase admin client using protected function secrets.
6. `authenticated()` validates an optional or required bearer token through Supabase Auth.
7. The route dispatch selects public listings, listing detail, signed media, student enquiries, owner enquiries/replies, reports, health, or staff moderation behavior.
8. Business handlers validate input, enforce role/resource rules, apply rate limits and idempotency where required, then query PostgreSQL or call approved RPCs.
9. `ok()` returns `{ data, meta }`; `fail()` returns `{ error }` with a stable code, message, details object, and request ID.
10. Unexpected errors are logged server-side and returned as a generic `INTERNAL_ERROR` response.

## Storage access flow

1. A client requests a media resource through the signed-media API route.
2. The Edge Function loads the media record and related listing.
3. It permits access only when the media is approved for a published listing or the requester owns the listing.
4. It asks the private Storage bucket for a 60-second signed URL.
5. The API returns the signed URL; the browser never receives a public bucket or service-role credential.

## Data and authorization flow

```text
Browser input
  -> frontend validation
  -> external Edge Function
  -> bearer-token validation
  -> role/resource checks
  -> PostgreSQL constraints + RPCs + RLS boundary
  -> audit/rate/idempotency records
  -> filtered JSON response
```

The browser is never the authority for identity, role, ownership, moderation, privacy, or idempotency. The API and database must independently enforce those boundaries.

## Documentation update rule

When a code change adds or changes a call path, update the relevant flow section and add the reasoning to [`Decisions.md`](Decisions.md) in the same change set.

## Environment startup flow

```text
scripts/start-local-supabase.ps1
  -> prepare a temporary migration workspace from supabase/config.toml
  -> stage the compatible copy of the locked initial SQL
  -> apply migrations and seed in local PostgreSQL
  -> reopen the initialized volume with Supabase services from the repository
  -> local URLs on ports 54321–54324
```

The local stack is disposable and uses synthetic data. Staging and production are separate Supabase projects; their public API URLs are selected through environment variables, while project keys, database URLs, OAuth secrets, function secrets, logs, and backup artifacts remain outside the repository.

### Environment verification and fixture restoration

1. `verify-stage1-environments.ps1` checks repository settings, then probes Auth and the API in live modes. The hosted mode checks that sign-in is disabled, public browse contains no published data, protected routes reject anonymous requests, and CORS allows the expected origin.
2. `restore-stage1-fixtures.ps1` targets the local stack or the fixed staging project reference. Supabase sends `supabase/fixtures/stage1.sql` as one atomic database statement. It verifies the reserved fixture owner and restores the two draft records.
3. `deploy-supabase.ps1` validates the environment against the chosen project reference, applies migrations to that explicit target, and deploys both functions only after the migration command succeeds.
4. `export-stage1-database.ps1` captures roles, schema, and data with an explicit project ref, encrypts each dump before writing, and checks that every file decrypts to the original bytes.
5. `configure-stage1-retention.ps1` provisions and checks a separate retention secret for each hosted project. In smoke-test mode the function rejects a request without the secret, then verifies a protected `POST` invokes the retention RPC.
6. The Edge API's server-side client reads through explicit `service_role` table grants and writes audit rows. Protected business mutations use separately granted RPCs.
7. `npm run test:api` targets a loopback gateway. When `ROOM_POINT_LOCAL_HEALTH_KEY` is set, the suite sends it as `apikey` and verifies the protected route still denies requests with no user session.

### Migration verification

1. The `migrations` CI job passes the Git comparison ref to `scripts/verify-migrations.ps1`. The script checks filenames, version order, and append-only history before starting Docker work.
2. Each rehearsal creates a temporary Supabase workspace and starts a new local Postgres instance with the provider schemas. The verifier checks the empty application baseline and applies migrations with the Supabase CLI. The local bootstrap stages the three Storage text casts in an execution copy of the locked file. The forward migration applies the final Storage policies.
3. For upgrades, the verifier applies the baseline subset, loads `supabase/fixtures/stage1.sql`, snapshots its synthetic rows, and adds the pending migrations. It queries the migration ledger, checks the schema and strict application lint, and compares the fixture snapshot after a repeat invocation. The RLS job checks the Storage policies with synthetic object metadata.
4. A cleanup step stops each disposable instance, validates the temporary path, and removes its workspace including hidden Supabase state. The CI logs carry the exact migration versions. Hosted pushes go through the protected backend workflow and its deployment script.

