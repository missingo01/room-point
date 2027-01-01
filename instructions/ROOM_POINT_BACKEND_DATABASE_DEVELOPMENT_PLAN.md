# Room Point Backend and Database Development Plan

**Accepted prelaunch follow-up — 1 January 2027:** Owner-approved `ff8362e` is published and live in production API mode. [Push CI 53148488350](https://github.com/missingo01/room-point/actions/runs/53148488350) passed **15/15 jobs**; [protected Pages 53149026314](https://github.com/missingo01/room-point/actions/runs/53149026314) deployed the independently verified artifact, with **316/316 live file hashes** matching. Public `/admin` and `/admin/preview` use only fictional memory state; real production admin authorization is retained. The privacy/use notices and seven live UI checks passed. [Protected backup 53149064942](https://github.com/missingo01/room-point/actions/runs/53149064942) created the first encrypted off-site artifact; independent download/hash verification passed. [Owner-approved hosted recovery 53149564481](https://github.com/missingo01/room-point/actions/runs/53149564481) recovered **60 tables/23 migrations**, sequence positions and compared function/RLS/owner/table/column grants in an isolated no-network container. The owner-assigned public notification rehearsal passed and was closed. Real login/signup/providers/uploads remain disabled, backend `d4de616` is unchanged and SMTP is owner-deferred. [Full sanitized release evidence](evidence/PRELAUNCH_PROTECTED_RELEASE.json).

**Initial production API Pages release — historical, 1 January 2027:** Exact owner-approved `6613e5f` is live in production API mode through [protected run 53120766638](https://github.com/missingo01/room-point/actions/runs/53120766638). Both jobs passed required owner review; all **302 live files** match the tested artifact, eight live UI cases and 29 fresh read-only production HTTP checks passed. Real login/signup/providers/uploads remain disabled; production has zero users/staff/listings/objects, all buckets are private and RLS remains enforced. The backend stays at accepted `d4de616`, with 23 migrations. [Sanitized Pages evidence](evidence/PAGES_PRODUCTION_RELEASE.json).

**Current accepted production backend release — 1 January 2027:** Exact owner-approved `d4de616` deployed through [protected production run 53118678525](https://github.com/missingo01/room-point/actions/runs/53118678525), all seventeen jobs successful with required owner review. Thirteen append-only migrations advanced production from ten to **23** through `20261231190000`; **API v5, retention v3, media-processor v2** match the approved source. All 978 hosted assertions, strict lint, SQL/security/policy/index/source/WASM checks, HTTP/privacy/CORS checks, original data/audit preservation, unchanged Pages fingerprint and independently verified encrypted pre/post exports passed. Actual natural scheduled cleanup returned HTTP 200 without timeout or retries. Staging remains unchanged. [Handoff](ROOM_POINT_FULL_STACK_COMPLETION_HANDOFF.md) and [exact release evidence](evidence/FULL_STACK_PRODUCTION_RELEASE.json).

**Launch boundary:** Real login/signup/providers/uploads remain disabled and Google is excluded. Pages production API-mode promotion at `6613e5f` and the backend rollout are complete. SMTP is explicitly owner-deferred. The synthetic admin preview, factual prelaunch notices and protected off-site/notification controls are now deployed and accepted at `ff8362e`. Both local and GitHub-hosted isolated recovery passed all 60 covered tables/23 migrations; off-site download and protected key custody are verified. Daily backup triggers are configured but each backup still needs owner review; a natural daily run has not yet occurred. Production has zero private objects, so a real-photo provider reimport is not claimed. Real staff/private support, policy/operator approval and onboarding remain launch controls. Earlier stage records below are historical checkpoints.

**Historical Stage 7.1 — 31 December 2026 UTC:** Stage 7.1 implementation and protected staging acceptance are complete. Exact owner-approved `d5487e9` deployed through [run 52932964263](https://github.com/missingo01/room-point/actions/runs/52932964263), all sixteen jobs successful. Staging now has eighteen migrations through `20261231070000`; all 873 hosted rollback policy assertions, strict public/private lint, seven SQL-source comparisons, original data/audit/Edge/health/CORS/privacy checks and independently verified encrypted pre/post exports passed. Login/uploads remain disabled; production remains at ten migrations and was not changed. Later full-stack integration is in progress and is not included in this completed release. Final fresh/previous-version/Phase 0 upgrades and repeats, strict database lint/query plans, 873 pgTAP assertions, 166 disposable integration nodes and unit/API/type/lint/Pages checks passed. [Enquiry schema and verified handoff](ROOM_POINT_PHASE_7_STAGE_7_1_ENQUIRY_SCHEMA.md).

**Historical Stage 6.4 — 30 December 2026 UTC:** Stage 6.4 is 100% complete for the approved shop-integration, disabled-login publication scope. Exact owner-approved `36900e5` is on `main`; [CI run 52786312611](https://github.com/missingo01/room-point/actions/runs/52786312611) passed all fourteen release CI jobs on attempt 1, with zero failed/skipped jobs. Real login/signup/providers/uploads remain disabled, default Pages stays mock and production is unchanged. No backend or Pages deployment was approved. All 51 five-mode/static/live scenarios and the full local unit/disposable authorization/browser/Pages checks passed. No migration, Edge deployment or provider change is required. [Verified shop contract and handoff](ROOM_POINT_PHASE_6_STAGE_6_4_SHOP_INTEGRATION.md).

**Historical Stage 6.3 — 30 December 2026 UTC:** Stage 6.3 is 100% complete for the approved disabled-login/cache-policy publication scope. Exact owner-approved `4638606` is on `main`; [CI run 52777215015](https://github.com/missingo01/room-point/actions/runs/52777215015) passed all fourteen release-gating jobs on attempt 1, with zero failed/skipped jobs. Real login/signup/providers/uploads remain disabled, Pages stays mock and production is unchanged. No backend or Pages deployment was approved. The six cache decisions are frozen: response TTL zero, bounded visible leases, approval/withdrawal revalidation, no intentional stale CDN JSON, unconditional/versioned responses and pre-revoke sign-out clearing. All 34 static/live scenarios and the full local unit/authorization/browser/Pages checks passed. No backend or production deployment is required. [Policy, verification and publication boundary](ROOM_POINT_PHASE_6_STAGE_6_3_CACHE_CONSISTENCY.md).

**Historical Stage 6.2 — 30 December 2026 UTC:** **Stage 6.2 is 100% complete for the approved static-client, disabled-login publication scope.** Exact owner-approved `17df67c` is on `main`; [CI run 52756445906](https://github.com/missingo01/room-point/actions/runs/52756445906) passed all fourteen release-gating jobs with zero failures/skips on attempt 1. No migration, Edge/backend deployment, Pages approval or real-user activation was performed. Real login/signup/providers/uploads remain disabled, the Pages builder remains mock and production is unchanged. Local/live staging passed all 22 cases and CI independently passed 19 static/media scenarios, 46 browser cases, 784 RLS assertions, fresh/upgrade/repeat migrations and the disposable authorization/media suites. Read-only hosted data/schema/ACL/Edge/gates match the accepted baseline. Pages waited at owner review; no backend release was dispatched. GitHub has no active branch protection/rulesets on main; verified release protection consists of CI dependencies and owner-reviewed main-only environments. [Accepted handoff and publication evidence](ROOM_POINT_PHASE_6_STAGE_6_2_STATIC_SITE.md).

**Historical Stage 6.1 release — 30 December 2026 UTC:** Stage 6.1 is 100% complete for the approved backend/staging scope. Exact `686ee01` deployed `20261229043000` and matching API through protected run `52523151012` attempt 5 (all sixteen jobs successful). Staging has seventeen migrations and ACTIVE API v9/retention v4/processor v3. All 784 hosted rollback assertions, strict lint, fifteen source/exact-WASM/three SQL-body comparisons and eight live scenarios/nine nodes passed. Original data/definitions/audit records, encrypted pre/post exports, disabled Auth/uploads and unchanged ten-migration Phase 4 production were independently verified. Initial deployment credential saves and the hosted fixture-encoding defect were resolved without runtime changes or weaker assertions. Pages remains mock; Stages 6.2–6.4 and production promotion remain excluded. [Accepted handoff and evidence](ROOM_POINT_PHASE_6_STAGE_6_1_PUBLIC_DISCOVERY.md).

**Document name:** ROOM_POINT_BACKEND_DATABASE_DEVELOPMENT_PLAN.md  
**Project:** Room Point  
**Frontend display name:** Roommx  
**Repository:** missingo01/room-point  
**Frontend hosting:** GitHub Pages at https://missingo01.github.io/room-point/  
**Historical Phase 0–5 status (superseded by current release above):** Phase 0 frozen. Phase 1 deployed. Phase 2 disabled-login foundation deployed and verified in both environments at `b154978`; production run `51967041290` succeeded on 27 December 2026. Phase 3 Stages 3.1–3.5 are 100% complete for the approved disabled-login scope, deployed and verified in staging and production at `e3a5a22`; owner-approved production run `52054051127` completed at 04:21:18Z on 27 December 2026. Phase 4 Stages 4.1–4.4 and their live staging media exit gate are complete for the approved disabled-login backend/staging/static-image scope: Stage 4.2 deployed at `d2fe1c2`, Stage 4.3 security accepted at `846019b`, and Stage 4.4 static image integration accepted at `e50f65b` with all fourteen CI checks in run `52115051604`. Protected production run `52116998321` subsequently deployed exact `e50f65b` after all fourteen checks, verified encrypted exports and owner approval. Independent production checks, scheduled cleanup execution and postdeployment backups passed. At the Phase 4 production checkpoint both hosted ledgers reached ten migrations through `20261227080000`; production API v4/retention v2/processor v1 are ACTIVE. Real login/signup/email/Google and uploads remain disabled; default Pages remains mock. Full authenticated workflows, production frontend API-mode activation, full backup recovery and launch approval remain separate work. [Production release evidence](ROOM_POINT_PHASE_4_PRODUCTION_RELEASE.md). [Phase 3 evidence](ROOM_POINT_PHASE_3_LISTING_DOMAIN.md); [Stage 4.4 image integration and exit evidence](ROOM_POINT_PHASE_4_STAGE_4_4_PAGES_IMAGES.md). Stage 5.1 subsequently completed implementation, protected staging deployment and live acceptance at `5487dac` in run `52144696042` attempt 2; at that Stage 5.1 checkpoint staging had eleven migrations. Production remains Phase 4 and all real-login/upload gates stay closed. [Stage 5.1 evidence](ROOM_POINT_PHASE_5_STAGE_5_1_MODERATION_QUEUE.md). Stage 5.2 is complete for the approved backend/staging scope: `9809492` and separately approved audit correction `2b07402` deployed in protected runs `52209460185` and `52212624046`, both with sixteen jobs passed. Final hosted557 policies, eight live groups, thirteen source/WASM comparisons, strict lint and four verified encrypted exports passed; staging reached thirteen migrations through `20261228023500` at that checkpoint. Production remains unchanged and all login/upload gates stay closed. [Stage 5.2 evidence](ROOM_POINT_PHASE_5_STAGE_5_2_MODERATION_DECISIONS.md).

**Previous accepted Stage 5.5 release — 29 December 2026 UTC:** Stage 5.5 is 100% accepted for the approved backend/staging scope. Exact owner-approved `53e95fe` passed fourteen publication jobs; protected run `52329521492` passed sixteen and deployed `20261228150000` plus matching ACTIVE API v8/retention v4/processor v3. Staging now has sixteen migrations. All 711 hosted rollback policies, strict lint, fourteen source/exact-WASM/seven database-body comparisons and ten live groups/1,051 assertions (248 new audit checks) passed. Scoped cleanup restored original data; all 469/93 pre-existing staging/production audit fields are preserved. Vault-backed retention returned 200 with a safe version 1 system audit, and encrypted pre/post exports independently verified. Local/CI acceptance retained 153 integration nodes, all 47 publication cases, 17 media security cases, fresh/upgrade/repeat/Pages checks. Login/uploads stay disabled, Pages stays mock and production remains unchanged at Phase 4. [Accepted Stage 5.5 handoff and evidence](ROOM_POINT_PHASE_5_STAGE_5_5_AUDIT_HISTORY.md).

**Previous Stage 5.4 checkpoint — 28 December 2026 UTC:** Stage 5.4 is 100% accepted for the approved backend/staging scope. Exact owner-approved `c755b19` passed fourteen publication jobs; protected run `52312460990` passed sixteen jobs and applied only `20261228093400` at 14:17:32Z. At that checkpoint staging had fifteen migrations, the exact new guard/active trigger and unchanged pre-existing functions/triggers/RLS/Edge deployments. All 657 hosted rollback assertions, strict lint, thirteen source/exact-WASM comparisons, nine live groups/787 assertions (172 new revision checks), original-data cleanup and independently verified encrypted pre/post exports passed. Real login/signup/all external providers/uploads remained disabled, Pages stayed mock and production remained independently unchanged at Phase 4. [Accepted Stage 5.4 handoff](ROOM_POINT_PHASE_5_STAGE_5_4_REVISION_SAFETY.md).

**Previous Stage 5.3 release — 28 December 2026 UTC:** Stage 5.3 is 100% accepted for the approved backend/staging scope. The 448ea32 implementation and its documentation-only checkpoint c896a23 deployed migration 20261228040000 through protected run 52263375279 (all sixteen jobs successful). At that checkpoint staging had fourteen migrations; 582 hosted rollback assertions, eight live groups/611 assertions, exact source/privacy/isolation checks and verified encrypted pre/post exports passed. Real login/uploads stayed disabled, Pages stayed mock and production remained independently unchanged at Phase 4. [Accepted Stage 5.3 handoff](ROOM_POINT_PHASE_5_STAGE_5_3_PUBLICATION_TRANSACTION.md).

**Fresh release check — 26 December 2026 UTC:** Run `51962465551`, attempt 2, succeeded at `b154978`, with all 12 CI checks successful. Staging's ledger reaches `20261226125804`, and its 141 hosted policy assertions passed. Downloaded source confirms ACTIVE `api` version 2 and matching unchanged `retention` version 1. Live disabled-login, health/CORS, access-denial and authorized retention checks passed. This historical staging-only checkpoint was superseded by successful production run `51967041290` on 27 December 2026. [Completed staging evidence and production boundary](ROOM_POINT_PHASE_2_STAGING_RELEASE.md)

**Scope:** Backend, database, authentication, API, media, security, operations, and static-frontend integration

---

> **Status reconciliation (25 December 2026).** Room Point uses separate Supabase Free projects in Mumbai for staging and production. Both are running the baseline schema and the `api` and `retention` functions. Backend v1 includes a separate `shop` domain. The [Phase 1 handoff](ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md) records current verification, migration status, and launch boundaries.

# 1. Executive summary

Room Point currently has a broad frontend prototype covering residential discovery, separate commercial shop discovery, student workflows, owner workflows, moderation screens, reports, and browser-local demonstration state.

The next engineering objective is to add a real backend without breaking the existing GitHub Pages deployment model.

The critical hosting fact is:

> GitHub Pages can serve the static frontend, but it cannot execute Next.js route handlers, server actions, database code, private storage access, or server-side sessions.

Therefore the target architecture is:

- GitHub Pages remains the static frontend host.
- A separate server-capable backend provides authentication validation, APIs, business rules, and privileged operations.
- Managed PostgreSQL is the source of truth.
- Supabase Auth, PostgreSQL, private Storage, and Edge Functions are the approved provider stack for Phase 0 and the repository baseline.
- The browser receives only publishable configuration and short-lived user credentials.
- Service-role keys, database credentials, storage credentials, migrations, and privileged operations stay outside the GitHub Pages artifact.
- GitHub Actions validates the frontend and backend independently, then deploys the static frontend only after the appropriate gates pass.

This plan is intentionally sequential. Each phase starts from a green commit, has a defined acceptance gate, and records residual risks before the next phase begins.

No phase authorizes real-user onboarding by itself. Production onboarding requires the complete readiness gate in Part 14.

---

# 2. Current baseline

## 2.1 What exists today

The current repository contains:

- Next.js App Router frontend.
- React, TypeScript, and CSS Modules.
- Static GitHub Pages export using base path /room-point.
- Synthetic residential listings.
- Separate commercial shop discovery at /shops.
- Public listing details and filters.
- Owner listing creation, editing, preview, mock submission, pause, and re-review flows.
- Student enquiry, owner response, enquiry close, and report flows.
- Moderator listing decisions, report resolution, and audit-history screens.
- Authentication and registration interface previews.
- Admin route shells that display an unavailable/backend-authentication lockout.
- Browser-local state stored under Roommx prototype localStorage keys.
- GitHub Actions CI and GitHub Pages deployment.
- 44 Playwright browser acceptance tests.
- No production API route handlers run on Next.js/GitHub Pages; the external Supabase Edge Functions provide the backend boundary.
- The baseline schema and migrations through `20261225181556` are deployed to the separate staging and production Supabase projects.
- Free staging and production Supabase projects are provisioned in Mumbai; their public keys remain environment-managed.
- Supabase Auth is present, but real sign-in and public signup remain disabled; no real-user session flow is enabled.
- The private `listing-media` Storage bucket and its authenticated owner policies are deployed; production currently contains no user media objects.
- Database authorization and RLS policies are deployed for the reserved schema and synthetic demo fixtures; real-user authorization remains a launch gate.

## 2.2 What must not be assumed

The following are not backend features:

- A browser-local listing record.
- A local demo login.
- A local moderation decision.
- A local owner reply.
- A local report.
- A local admin configuration value.
- A static HTML page.
- A passing frontend build.
- A successful GitHub Pages deployment.

Every production operation must be reimplemented and enforced by the backend.

## 2.3 Existing frontend behavior to preserve

Unless an approved product decision changes it, backend integration must preserve these behaviors:

- Published residential listings appear in residential discovery.
- Shop records remain separate from residential discovery.
- A published listing remains live through its previously approved snapshot while a revision is pending.
- A rejected revision does not replace the prior approved version.
- Paused, unavailable, and hidden listings are not publicly discoverable.
- Reopening a paused, unavailable, or hidden listing requires review before publication.
- Students can create enquiries only for eligible public listings.
- Owners can read enquiries for listings they own.
- An owner response is participant-scoped and does not expose private data publicly.
- Student reports are private to the moderation workflow.
- Exact private addresses and personal contact details are not displayed in public listing views.
- Admin controls remain unavailable until secure server-side provisioning and authorization exist.

---

# 3. GitHub Pages compatibility rules

These rules are non-negotiable while the frontend remains on GitHub Pages.

## 3.1 What can remain in the Pages frontend

The static frontend may contain:

- Public UI components.
- Static route files.
- Build-time public configuration.
- Publishable Supabase configuration.
- An API base URL.
- Public listing data that is intentionally safe to expose.
- Client-side validation for usability.
- Authenticated browser requests to the external backend.
- Loading, empty, error, unavailable, and maintenance states.

## 3.2 What must not be placed in the Pages frontend

Never place any of the following in client bundles, public files, or GitHub Pages artifacts:

- Database passwords.
- Supabase service-role keys.
- Private API tokens.
- Storage signing credentials.
- Migration credentials.
- Staff provisioning credentials.
- Admin bootstrap secrets.
- Private user records.
- Unpublished listing revisions.
- Private reports.
- Enquiry message history not authorized for the current user.
- Long-lived privileged tokens.
- Server-only business rules that are relied on as the security boundary.

## 3.3 What GitHub Pages cannot do

The GitHub Pages frontend cannot safely provide:

- Next.js API route handlers.
- Next.js server actions.
- Server-side session cookies issued by the application.
- Database transactions.
- RLS bypass operations.
- Private storage signing.
- Trusted moderation decisions.
- Trusted owner identifiers.
- Server-side rate limiting.
- Durable audit logging.
- Webhooks that require a server runtime.
- Background media processing.

These responsibilities belong to the external backend.

## 3.4 Static frontend configuration

The frontend should receive only build-time public values such as:

- NEXT_PUBLIC_APP_URL
- NEXT_PUBLIC_BASE_PATH
- NEXT_PUBLIC_API_BASE_URL
- NEXT_PUBLIC_SUPABASE_URL, if Supabase Auth is selected
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, if Supabase Auth is selected
- NEXT_PUBLIC_BACKEND_MODE, limited to an explicit public mode such as mock, staging, or production

The frontend must fail clearly when a required API configuration is missing. It must not silently fall back from a production API to synthetic data.

## 3.5 CORS and origin rules

The backend must allow only explicit origins:

- http://localhost:3000 for local development, if needed.
- http://127.0.0.1:3100 for Playwright, if needed.
- The exact GitHub Pages origin: https://missingo01.github.io.
- A future custom frontend origin only after it is approved and configured.

CORS must not use a wildcard for authenticated requests.

The backend must validate:

- Origin.
- Authorization header.
- HTTP method.
- Content type.
- Request size.
- CSRF strategy where cookies are used.
- Redirect and callback URLs.

The path /room-point is part of the frontend URL, but the browser origin used for CORS is https://missingo01.github.io.

---

# 4. Target architecture

## 4.1 Recommended deployment shape

The recommended initial production shape is:

1. GitHub Pages
   - Static Next.js export.
   - Public frontend only.
   - No secrets.
   - No server runtime.

2. Authentication provider
   - Supabase Auth is the frozen provider choice.
   - Current releases use demo access. Real login is deferred until final launch with Google.

3. API service
   - Supabase Edge Functions validate identity and run application services.
   - The API is exposed as versioned HTTPS JSON under `/functions/v1/api/v1`.
   - A separate Node API service is not selected for v1.

4. PostgreSQL
   - Managed Supabase PostgreSQL in the provisioned Mumbai projects.
   - Versioned migrations.
   - RLS enabled and tested.
   - Application invariants enforced by constraints and transactions.

5. Private object storage
   - Private bucket for listing photos.
   - Uploads staged and validated before publication.
   - Signed or authorized access only.
   - No public bucket for unpublished media.

6. GitHub Actions
   - Frontend validation.
   - Backend unit and integration validation.
   - Migration validation.
   - Security checks.
   - Protected production release jobs.

## 4.2 Request flow

The intended request flow is:

1. A visitor loads the static frontend from GitHub Pages.
2. The frontend calls the external API over HTTPS.
3. The API validates the supplied session or access token.
4. The API derives the actor identity and role from trusted server-side data.
5. The application service validates the operation and business state.
6. The repository or approved database function executes a transaction.
7. PostgreSQL constraints and RLS provide a second authorization boundary.
8. The API returns an explicit, versioned response.
9. The frontend renders success, loading, empty, error, or unavailable state.

The browser must never choose its own owner ID, student ID, moderator identity, admin status, publication status, or moderation outcome.

## 4.3 Recommended dependency direction

Use this direction:

Frontend UI or API adapter  
→ application service  
→ authorization and validation  
→ repository or approved database function  
→ PostgreSQL and private storage

Do not make one feature depend directly on another feature's internal tables.

Use shared contracts for:

- API request and response schemas.
- Stable enums.
- Validation rules.
- Error codes.
- Public listing projections.
- Pagination cursors.
- Frontend state adapters.

Do not expose raw database tables as the public frontend contract.

---

# 5. Phase 0 — Decisions, scope, and baseline freeze

**Goal:** Remove ambiguity before creating schema or infrastructure.  
**Status:** **COMPLETE — 100%**

The full Phase 0 decision record, provider evidence, product/privacy freeze, API integration contract, baseline, and exit checklist are in:

- `instructions/ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`

The approved outcome is Supabase Auth + PostgreSQL + private Storage + Edge Functions in Mumbai (`ap-south-1`), with GitHub Pages remaining a static frontend host. Backend v1 covers residential PG, private room, whole apartment, and a separate `shop` listing domain in the Meerut/IIMT launch area. The handoff also freezes address/contact privacy, verification wording, enquiry/reply rules, report categories, retention/deletion, monetization, CORS, OAuth redirects, auth headers, error envelopes, cursor pagination, maintenance behavior, and the current repository baseline.

### Phase 0 exit gate

- **Passed:** no implementation depends on a Next.js server runtime executing inside GitHub Pages.
- **Passed:** provider capabilities, cost/quotas, region, backups, RLS, private storage, API runtime, OAuth, and environment separation are recorded.
- **Passed:** backend v1 scope includes a separate commercial-shop domain and keeps it distinct from residential projections.
- **Passed:** privacy, retention, deletion, verification, enquiry, reply, reporting, geography, and monetization decisions are frozen.
- **Passed:** branch, commit, routes, localStorage keys, tests, build commands, Pages workflow, URL, and known limitations are recorded.

Phase 1 may begin with provider provisioning, migrations, RLS tests, Edge Function scaffolding, and client integration. Those are implementation tasks, not unresolved Phase 0 decisions.

---

# 6. Phase 1 — Backend foundation and environments

**Goal:** Create safe environments and repeatable delivery without exposing the frontend to incomplete services.

## Stage 1.1 — Create isolated environments

Create at least:

- Local or disposable development environment.
- Shared staging environment.
- Production environment.

Do not use production for local tests.

Separate:

- Auth configuration.
- Database.
- Storage bucket.
- API URL.
- OAuth redirect URLs.
- Secrets.
- Logs.
- Backups.
- Test fixtures.

Use synthetic records in development and staging.

**Exit gate:**

- A resettable staging environment exists.
- Production credentials are inaccessible to ordinary development jobs.

## Stage 1.2 — Define the environment contract

Add documented variables for the backend and frontend.

Frontend public variables:

- NEXT_PUBLIC_APP_URL.
- NEXT_PUBLIC_BASE_PATH.
- NEXT_PUBLIC_API_BASE_URL.
- NEXT_PUBLIC_SUPABASE_URL, if applicable.
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, if applicable.
- NEXT_PUBLIC_BACKEND_MODE.

Backend-only variables:

- Database URL or provider connection.
- Service-role key.
- Storage private credentials.
- JWT verification configuration.
- Migration credentials.
- Email provider credentials, if later approved.
- Rate-limit backing store credentials, if later approved.
- Structured logging configuration.

**Exit gate:**

- The Pages build contains no backend-only variable.
- A CI check fails if known secret names appear in client bundles.

The implemented variables, CI gate, and positive and negative verification are recorded in the [Stage 1.2 handoff](ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md).

## Stage 1.3 — Establish repository structure

Use a structure that keeps the static frontend and backend boundaries explicit.

A possible structure:

- app/ — existing frontend routes.
- src/shared/contracts/ — API schemas, stable public types, error codes.
- src/shared/validation/ — shared validation where safe.
- src/server/ — server-only application services if the selected API is colocated in the repository.
- supabase/migrations/ — versioned migrations.
- supabase/functions/ — Edge Functions, if selected.
- tests/unit/ — deterministic rules.
- tests/integration/ — API, database, RLS, and migration tests.
- tests/e2e/ — frontend and integrated browser journeys.
- docs/runbooks/ — operations and incidents.

Do not import server-only code into the static frontend bundle.

**Exit gate:**

- The frontend build proves that no server-only module is bundled into the Pages output.

The implemented layout, Turbopack verification, and acceptance results are recorded in the [Stage 1.3 handoff](ROOM_POINT_PHASE_1_STAGE_1_3_REPOSITORY_BOUNDARIES.md).

## Stage 1.4 — Add migration tooling

Migrations must:

- Apply to an empty database.
- Apply from the previous supported version.
- Be numbered and immutable after merge.
- Have rollback or forward-fix guidance.
- Be validated in CI.
- Include indexes and constraints intentionally.
- Avoid destructive data loss without an approved migration plan.

Never run migrations automatically when a web request starts.

**Exit gate:**

- Empty-database migration passes.
- Upgrade migration passes from the previous baseline.
- Migration version is recorded in CI output.

The migration verifier, runbook, and acceptance evidence are recorded in the [Stage 1.4 handoff](ROOM_POINT_PHASE_1_STAGE_1_4_MIGRATIONS.md).

## Stage 1.5 — Add protected CI skeleton

CI should eventually contain separate jobs for:

1. Frontend lint.
2. Frontend type-check.
3. Frontend production build.
4. Frontend Pages build.
5. Backend unit tests.
6. Database migration tests.
7. RLS tests.
8. API integration tests.
9. Browser acceptance tests.
10. Dependency and secret scans.

The Pages deployment job must depend on the relevant successful checks and build the exact tested commit.

**Exit gate:**

- A failing backend check blocks a backend release.
- A failing frontend check blocks a Pages release.
- Production deployment requires protected approval.

The CI jobs, release workflow gates, and approval evidence are recorded in the [Stage 1.5 handoff](ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md).

---

# 7. Phase 2 — Authentication, profiles, and authorization

**Goal:** Replace local demo identity with trusted server-validated identity.

## Stage 2.1 — Implement authentication provider integration

Implement the selected provider's:

- Sign-up.
- Sign-in.
- Sign-out.
- Password recovery.
- Session refresh.
- Email verification, if required.
- Disabled-account behavior.
- Session expiry.
- Redirect validation.

For GitHub Pages:

- Register exact redirect URLs.
- Include the /room-point path where required by the provider.
- Keep local and staging redirects separate.
- Never accept arbitrary return URLs.
- Use HTTPS in production.

The provider adapter and verification record are in the [Stage 2.1 handoff](ROOM_POINT_PHASE_2_STAGE_2_1_AUTH_FOUNDATION.md). Real login stays disabled while the adapter is tested with disposable local accounts.

## Stage 2.2 — Choose the static-site session model

Because GitHub Pages cannot issue an application-owned HttpOnly cookie, explicitly choose and document the browser session model.

Possible approaches:

1. Provider browser SDK with short-lived access tokens and a reviewed refresh strategy.
2. A dedicated auth/API host that manages secure cookies and is called by the static frontend.
3. Move the frontend to a server-capable host before production authentication.

The decision must address:

- Token lifetime.
- Refresh behavior.
- Storage location.
- XSS impact.
- Logout invalidation.
- Multi-tab behavior.
- Session revocation.
- Recovery.
- Browser privacy modes.
- Cross-origin requests.

Do not hide this trade-off.

**Exit gate:**

- A security review approves the chosen model for a static frontend.
- Long-lived privileged tokens are not stored in localStorage.

Stage 2.2 is complete for the disabled-login foundation. The selected memory-only token model, ten-minute PKCE handoff, scoped security review, trade-offs and verification are recorded in the [Stage 2.2 handoff](ROOM_POINT_PHASE_2_STAGE_2_2_STATIC_SESSION_MODEL.md). Real login remains disabled; production activation still requires the later launch gates.

## Stage 2.3 — Create profile and staff membership records

Use provider identity as the primary account identity.

Recommended concepts:

- profiles
  - id matching the auth user ID.
  - account type: student or owner.
  - display name.
  - account status.
  - created and updated timestamps.
- staff_memberships
  - user ID.
  - staff role: moderator or admin.
  - active status.
  - granted by.
  - granted at.
  - revoked at.
  - reason or ticket reference.

Do not put staff privilege only in a browser role field or editable profile field.

Admin must be provisioned by a protected operator process. There must be no public admin registration.

Stage 2.3 implementation and local acceptance are complete for the disabled-login foundation. Profile status/canonical account type, separate staff grant/revocation records, the protected operator process and verification are recorded in the [Stage 2.3 handoff](ROOM_POINT_PHASE_2_STAGE_2_3_PROFILE_STAFF_RECORDS.md). The baseline is now published and the migration/API are deployed and verified in staging at b154978; production foundation rollout subsequently passed in run `51967041290`; real hosted staff provisioning remains deferred until final onboarding. Local results below are not hosted signed-in E2E evidence.

## Stage 2.4 — Define authorization predicates

Every protected operation must check:

- Authenticated user.
- Account status.
- Account role.
- Resource ownership.
- Staff membership where relevant.
- Listing state.
- Revision state.
- Request version or concurrency token where relevant.

Examples:

- Owner can edit only their own listing.
- Student can read only their own enquiries.
- Owner can read only enquiries for their listings.
- Moderator can decide only with active staff membership.
- Admin cannot grant themselves a role.
- A student cannot submit an owner response by changing a browser field.
- A browser-supplied owner ID is ignored.

Stage 2.4 implementation and local acceptance are complete for the disabled-login foundation. The [authorization matrix](../docs/architecture/authorization-matrix.md) and [Stage 2.4 handoff](ROOM_POINT_PHASE_2_STAGE_2_4_AUTHORIZATION_PREDICATES.md) record the predicates, RLS/RPC enforcement, version contract and verified evidence. Feature-specific listing/revision Edge writer routes remain unavailable until integrated with the guarded Phase 3 database commands. The migration and matching API passed protected staging rollout at b154978; production foundation rollout subsequently passed in run `51967041290`.

## Stage 2.5 — Test authorization before feature integration

Required tests:

- Anonymous access to private endpoints is rejected.
- Student cannot read another student's enquiry.
- Owner cannot edit another owner's listing.
- Owner cannot approve their own listing.
- Moderator without active membership cannot decide.
- Admin role cannot be self-assigned.
- Revoked staff membership loses access.
- Direct API calls fail even when a frontend button is hidden.
- Database direct access is restricted by RLS.

**Exit gate:**

- Auth, role, ownership, staff membership, and RLS tests are green.

Stage 2.5's nine requirements and local acceptance gate are complete for the approved disabled-login foundation. The [Stage 2.5 evidence matrix](ROOM_POINT_PHASE_2_STAGE_2_5_AUTHORIZATION_TESTING.md) records 141 policy assertions, 34 real backend lifecycle cases, positive/negative controls and browser/CI verification. `npm run test:authorization` is the required full entry point. Protected staging rollout is complete at b154978. Production rollout subsequently passed in run `51967041290`; real login and later feature-writer integration remain separate work.

---

# 8. Phase 3 — Database schema and listing domain

**Goal:** Create durable listing data with safe revisions and a public approved projection.

## Stage 3.1 — Core tables

The initial residential schema should include, at minimum:

### profiles

Purpose:

- Auth-linked student and owner profiles.
- No staff privilege in this table.

Key fields:

- id.
- account_type.
- display_name.
- status.
- created_at.
- updated_at.

### staff_memberships

Purpose:

- Separately provisioned moderator and admin access.

Key fields:

- id.
- user_id.
- role.
- status.
- granted_by.
- granted_at.
- revoked_at.
- reason.

### listings

Purpose:

- Stable identity and current lifecycle state.

Key fields:

- id.
- owner_id.
- category.
- city_id or city code.
- locality_id or locality code.
- slug.
- lifecycle state.
- published_revision_id.
- version.
- created_at.
- updated_at.
- paused_at.
- hidden_at.
- archived_at.

The published_revision_id must point only to an approved revision belonging to the same listing.

### listing_revisions

Purpose:

- Immutable or append-only submitted versions.

Key fields:

- id.
- listing_id.
- revision_number.
- submitted_by.
- title.
- description.
- category-specific fields.
- rent.
- deposit.
- occupancy.
- bedroom details.
- meals.
- furnishing.
- amenities.
- rules.
- availability.
- authorization attestation.
- revision state.
- rejection reason.
- submitted_at.
- approved_at.
- rejected_at.

A new revision must not overwrite the currently published revision.

### listing_photos

Purpose:

- Photo metadata attached to a specific revision.

Key fields:

- id.
- revision_id.
- storage object path.
- sort order.
- processing state.
- moderation state.
- width and height.
- content type.
- byte size.
- checksum.
- created_at.
- deleted_at.

### cities and localities

Purpose:

- Avoid hardcoded location strings as the product expands.

Key fields:

- stable ID.
- display name.
- normalized name.
- active status.
- parent city relationship where applicable.

Do not accept arbitrary location IDs without validating they are active and allowed.

## Stage 3.2 — Lifecycle states

The backend canonical state model should be finalized before migrations. A recommended model is:

- draft.
- pending_review.
- published.
- rejected.
- paused.
- unavailable.
- hidden.
- archived.

The frontend label Pending review maps to pending_review.

Do not create an Approved state unless it has a distinct operational meaning from Published.

For each state define:

- Who can enter it.
- Who can leave it.
- Whether it appears publicly.
- Whether it accepts new enquiries.
- Whether it can be edited.
- Whether it requires a revision.
- What audit event is recorded.

## Stage 3.3 — Listing invariants

Enforce these at application and database levels:

1. A listing has one owner.
2. A published listing has exactly one published revision or is not public.
3. The published revision belongs to the same listing.
4. A pending revision does not replace the published revision.
5. A rejected revision does not replace the published revision.
6. Draft and rejected revisions are not public.
7. Hidden, paused, unavailable, and archived listings are not public.
8. Public reads expose only approved public fields.
9. Owner edits do not change owner_id.
10. A listing cannot be approved without valid required fields.
11. A listing cannot be approved with invalid or unprocessed photos.
12. A listing cannot be reopened directly to Published without review.
13. Category changes are treated as revision changes.
14. A slug is unique among the appropriate visible listing scope.
15. Updates use optimistic concurrency or an equivalent transaction check.

## Stage 3.4 — Public projection

Do not expose the listings table directly to anonymous clients.

Create an explicit public read service or database view containing only:

- Public listing ID.
- Slug.
- Category.
- Title.
- Description.
- City and locality.
- Rent and deposit if approved for publication.
- Occupancy and bedroom details approved for public display.
- Meals and furnishing.
- Amenities.
- Rules that are safe to publish.
- Availability.
- Approved photo references.
- Last public update.

Exclude:

- Owner private profile data.
- Exact private address.
- Internal moderation notes.
- Report data.
- Rejected or pending revision content.
- Internal storage paths where not appropriate.
- Staff identities unless policy requires it.

## Stage 3.5 — Indexes and query design

Before production load, create and test indexes for:

- Public lifecycle and category.
- City and locality.
- Rent range.
- Recent update sorting.
- Slug lookup.
- Owner listing lookup.
- Pending moderation queue.
- Enquiry student lookup.
- Enquiry owner/listing lookup.
- Reports by status.
- Audit events by entity and timestamp.

Use query plans with representative synthetic data. Do not add indexes only because a column exists.

**Exit gate:**

- Migrations pass from empty and previous schema.
- Invariant tests pass.
- Public projection never leaks draft or private fields.
- Listing lifecycle tests pass.


**Phase 3 acceptance — 27 December 2026:** Stages 3.1–3.5 are implemented; fresh/previous/initial migration rehearsals, 185 local and hosted staging policy assertions, real backend/privacy/concurrency acceptance and twelve measured query plans passed. Protected staging run `52053078353` deployed exact payload `e3a5a22`. Owner-approved production run `52054051127` also deployed that exact source and passed independent production schema/source/health/privacy/retention checks, completing all five Phase 3 stages and their exit gate. Real login stays disabled; no Phase 3 release work remains pending. [Full table mapping, lifecycle/invariant matrix, query measurements and release evidence](ROOM_POINT_PHASE_3_LISTING_DOMAIN.md).

---

# 9. Phase 4 — Media and private storage

**Goal:** Move property photos from browser previews to controlled, validated storage.

## Stage 4.1 — Define media policy

**Status: COMPLETE — 100% of the policy-definition scope (27 December 2026).** All twelve decisions below are frozen in [media policy `rp-media-v1`](../docs/architecture/media-policy.md), with values, reasons, compatibility/enforcement boundaries and verification in the [Stage 4.1 handoff](ROOM_POINT_PHASE_4_STAGE_4_1_MEDIA_POLICY.md). No upload processor, new bucket, cleanup, hosted deployment or frontend integration was claimed by that policy-only checkpoint. Subsequent accepted Stages 4.2–4.4 below complete the approved implementation/staging exit gate. Real login remains disabled.

Decide:

- Maximum photos per revision.
- Maximum file size.
- Allowed MIME types.
- Allowed dimensions.
- Whether SVG is allowed.
- Whether animated formats are allowed.
- Whether EXIF metadata is stripped.
- Whether malware scanning is required.
- Retention for abandoned uploads.
- Retention for rejected revisions.
- Deletion behavior for removed photos.
- Public image transformation policy.

The current frontend uses synthetic images and local data-URL previews. Those are not a production upload pipeline.

## Stage 4.2 — Staged upload flow

**27 December 2026 acceptance: Stage 4.2 is 100% complete for the approved backend/staging scope.** Protected run `52067096358` at `d2fe1c2` passed all thirteen checks/deployment; ten migrations, three functions, 224 hosted policies, real staged uploads in all allowed formats, moderation/display/revocation/cleanup, source and WASM integrity are verified. [Evidence and handoff](ROOM_POINT_PHASE_4_STAGE_4_2_STAGED_UPLOADS.md). Real login remains disabled, uploads default closed and Pages remains mock. At this Stage 4.2 checkpoint production was still Phase 3. Stages 4.3/4.4 acceptance and the subsequently approved Phase 4 production promotion are now complete as recorded in the plan status and production release handoff.

Recommended flow:

1. Owner requests an upload session for a specific listing revision.
2. API verifies ownership and revision state.
3. API issues a short-lived upload capability for a private staging area.
4. Browser uploads directly to private storage.
5. Storage or worker validates content.
6. Server re-encodes or normalizes the image.
7. Server strips unwanted metadata.
8. Server records the approved media metadata.
9. Owner finalizes the revision.
10. Moderation sees only validated media.
11. Approved public media receives short-lived or controlled access.

Never allow a browser to attach an arbitrary storage path to a listing.

## Stage 4.3 — Media security tests

**27 December 2026 acceptance: 100% complete for the approved disabled-login backend/staging scope.** All twelve required cases below, plus five additional `rp-media-v1` cases, passed against disposable local and real hosted staging Auth/API/Storage/processing. Corrected source `846019b` passed all fourteen CI checks in run `52100259234`, including the complete security matrix. Independent hosted verification passed 224 policies, private/closed-gate/Auth/health/CORS boundaries and all eleven deployed source files plus exact WASM integrity. Original synthetic counts were restored, uploads and real login remain disabled, and production was unchanged at Phase 3 at this security-acceptance checkpoint. [Case matrix, initial failure/correction, commands and final evidence](ROOM_POINT_PHASE_4_STAGE_4_3_MEDIA_SECURITY.md). Subsequent Stage 4.4 static-image acceptance and the owner-approved Phase 4 production backend promotion are complete; authenticated frontend/API-mode activation remains separate.

Test:

- Invalid MIME type.
- Spoofed file extension.
- Oversized file.
- Malformed image.
- SVG/script payload.
- Unauthorized upload to another owner's revision.
- Upload to a rejected or published immutable revision.
- Orphan cleanup.
- Signed URL expiration.
- Hidden listing media access.
- Public access to pending photos.
- Duplicate or replayed finalization requests.

## Stage 4.4 — GitHub Pages image integration

**27 December 2026 acceptance: 100% complete for the approved disabled-login static-image/backend-staging scope.** Source `e50f65b` passed all fourteen checks in CI `52115051604`, including eight Pages image-browser cases and all 46 existing browser regressions. Six real staging checkpoints completed residential/shop upload→normalization→independent publication→static-browser display→hide/revocation. Long slugs work without server-generated routes; zero browser Auth/capability-log/page-error/Storage-referrer/credential counters passed without custom privacy headers. Default mock Pages was restored and verified: ten required routes, 39 chunks, 292 files, 242 private-media-free static documents. Original staging counts, closed uploads and disabled Auth were restored and independently checked; deployed backend source/WASM is unchanged and verified. No backend or production deployment was performed for this Stage 4.4 acceptance; the subsequent approved production promotion is recorded in the [production release handoff](ROOM_POINT_PHASE_4_PRODUCTION_RELEASE.md). [Full mapping, commands, decisions, corrections and sanitized evidence](ROOM_POINT_PHASE_4_STAGE_4_4_PAGES_IMAGES.md).

The frontend must:

- Request public or signed image URLs from the backend.
- Respect the existing base path for static local assets.
- Never assume a backend storage object is public.
- Show a safe placeholder when an image is unavailable.
- Avoid putting private storage URLs into build-time static HTML.
- Avoid leaking signed URLs into logs or analytics.

**Exit gate:**

- A staged upload can be created, validated, finalized, displayed, and revoked in staging.
- No private object is publicly readable without authorization.

---

# 10. Phase 5 — Moderation, publication, and audit

**Goal:** Make publication a trusted server-side decision.

## Stage 5.1 — Moderation queue

**27 December 2026 acceptance: Stage 5.1 is 100% complete for the approved backend/staging, disabled-login scope.** Exact `5487dac` deployed in protected run `52144696042`, attempt 2, with all fourteen CI gates passed. Staging has eleven migrations through `20261227180000` and ACTIVE API v6/retention v3/processor v2. All 256 hosted policy assertions, twelve deployed source files/exact WASM, strict database lint and eight live synthetic queue controls passed; the original baseline was restored and encrypted pre/post exports verified. Production remains Phase 4 with no Stage 5 queue. Real login/uploads stay disabled and Pages stays mock; no priority override or decision endpoint was opened. [Requirement mapping, evidence and scope](ROOM_POINT_PHASE_5_STAGE_5_1_MODERATION_QUEUE.md).

Implement a staff-only queue containing:

- Listing ID.
- Revision ID.
- Owner-safe display information.
- Submitted time.
- Category.
- Locality.
- Rent.
- Photo processing status.
- Current lifecycle state.
- Queue priority if approved.

The queue must not expose private reports or unnecessary personal information.

## Stage 5.2 — Decisions

**28 December 2026 acceptance: Stage 5.2 is 100% complete for the approved disabled-login/backend-staging scope.** Exact `9809492` and separately approved explicit audit-ACL correction `2b07402` deployed through protected runs `52209460185` and `52212624046`, each passing fourteen CI gates plus resolver/deploy. The initial hosted SELECT/default-TRUNCATE mismatch was corrected in append-only migration `20261228023500`; no manual grant/test waiver was used. All 557 hosted policies, eight actual live groups, thirteen source/exact-WASM comparisons, strict application lint, closed-gate/health/CORS/privacy checks, fixture restoration and four verified encrypted exports passed. Staging has thirteen migrations and ACTIVE API v7/retention v3/processor v2; the correction retained Edge bundle versions/timestamps. Production is independently unchanged at Phase 4. Real login/uploads remain disabled and Pages stays mock. [Acceptance, exact release/backup evidence and scope](ROOM_POINT_PHASE_5_STAGE_5_2_MODERATION_DECISIONS.md).

Implement server-side operations for:

- Approve.
- Reject with reason.
- Hide.
- Restore or reopen through the approved workflow.
- Resolve report.
- Keep a listing unavailable where required.

Every decision must verify:

- Active staff membership.
- Expected current state.
- Expected revision ID.
- Optimistic version or lock.
- Required reason for rejection, hide, or report resolution.

Do not trust a decision supplied by the browser.

## Stage 5.3 — Publication transaction

**28 December 2026 acceptance: Stage 5.3 is 100% complete for the approved backend/staging scope, with login/uploads disabled and production unchanged.** Approved `448ea32` was published; checksum-evidence-only correction `c896a23` preserves all implementation/migration/test/workflow bytes. Protected run `52263375279` passed all fourteen checks plus resolver/deploy and applied only append-only migration `20261228040000`. Staging now has fourteen migrations; exact guard source, unchanged other functions/policies/Edge bundles, all 582 hosted rollback assertions, strict lint, thirteen source/exact-WASM comparisons, eight live groups/611 assertions, original baseline restoration and independently verified encrypted pre/post exports passed. Local/protected acceptance also passed all 47 publication subcases, 129 integration nodes, backend/Auth units, fresh/prior/original/repeat rehearsals, twelve query plans and static Pages checks. Signup/all external Auth providers/uploads remain disabled, Pages remains mock and production's ledger/data/function/policy/bundle fingerprints and health/CORS match pre-release values. [Requirement mapping, release/backup evidence and scope](ROOM_POINT_PHASE_5_STAGE_5_3_PUBLICATION_TRANSACTION.md).

Approval must be atomic:

1. Lock or version-check the listing.
2. Verify the submitted revision is still pending.
3. Verify required fields.
4. Verify photos are valid.
5. Write the moderation decision.
6. Set the approved revision.
7. Update the listing published pointer.
8. Write an audit event.
9. Commit.

If any part fails, no partial publication is visible.

## Stage 5.4 — Revision safety

**28 December 2026 acceptance: Stage 5.4 is 100% complete for the approved backend/staging scope.** Exact approved `c755b19` deployed forward migration `20261228093400` through protected run `52312460990`, with all sixteen jobs passed. Canonical UUIDs are immutable, and hidden-parent service-submit/direct-pending-insert bypasses are closed. Hidden correction drafts require explicit staff reopen → paused → fresh owner submit → independent approval. Local/CI acceptance passed 657 policies, 142 integration nodes, backend/Auth units, all 47 publication subcases, fresh/prior/original/repeat rehearsals, strict lint, twelve query plans and Pages checks. Hosted acceptance passed all 657 rollback policies, strict lint, thirteen source/exact-WASM comparisons and nine live groups/787 assertions, including 172 new revision controls. Actual owner rejection-feedback privacy, immutable history, hidden denial/fresh review, cleanup/original-data preservation, exact new guard/trigger, unchanged existing functions/triggers/RLS/Edge bundles and two encrypted export sets passed verification. Staging now has fifteen migrations; production remains unchanged at Phase 4 with ten. Real login/signup/all external providers/uploads remain disabled and Pages stays mock; no frontend or Edge endpoint was activated. [Requirement mapping, observed evidence and release boundary](ROOM_POINT_PHASE_5_STAGE_5_4_REVISION_SAFETY.md).

Required behavior:

- Existing published revision remains public during pending review.
- New revision is not public before approval.
- Rejected revision is not public.
- Rejection reason is visible to the authorized owner.
- Approval switches the public pointer atomically.
- A revision cannot be edited after approval.
- Reopening a paused or hidden listing requires the approved review flow.

## Stage 5.5 — Audit history

**29 December 2026 acceptance: Stage 5.5 is 100% complete for the approved backend/staging scope.** Exact `53e95fe` passed all fourteen publication and sixteen protected staging jobs, deploying `20261228150000` plus matching API/retention/processor bundles. Safe actor-role/time/revision/correlation envelopes, atomic report/deletion events, immutable expiry-bound history and retained complaint privacy are implemented and hosted-verified. All 711 rollback policies, strict lint, fourteen source/exact-WASM comparisons, seven exact database bodies and ten live groups/1,051 assertions passed, including 248 new audit assertions, real report retry/correlation, actor/privacy/mutation denials, pagination/rates and source-deletion RLS. Original data/cleanup entry, all 469/93 pre-existing staging/production audit fields, Vault-backed retention HTTP 200 and independently verified encrypted pre/post exports passed. Staging has sixteen migrations and ACTIVE API v8/retention v4/processor v3. Local/CI acceptance retains all 47 publication cases/twelve revision scenarios, 153 nodes, 17 media security cases and migration/Pages checks. Real login/signup/providers/uploads stay disabled, Pages stays mock and production remains unchanged at ten Phase 4 migrations. Admin configuration is not an approved feature. No staging redeployment is needed. [Accepted requirement mapping, evidence and scope](ROOM_POINT_PHASE_5_STAGE_5_5_AUDIT_HISTORY.md).

Record append-only events for:

- Listing submitted.
- Listing approved.
- Listing rejected.
- Listing hidden.
- Listing paused.
- Listing reopened.
- Report submitted.
- Report resolved.
- Staff membership granted or revoked.
- Admin configuration changes, if such a feature is approved later.
- Media finalized or deleted.

Audit events must include:

- Actor ID.
- Actor role at the time.
- Action.
- Entity type and ID.
- Revision ID where relevant.
- Timestamp.
- Request or correlation ID.
- Safe metadata.

Do not log:

- Passwords.
- Access tokens.
- Signed URLs.
- Full enquiry or report message bodies.
- Private personal information unnecessarily.

**Exit gate:**

- Direct API calls cannot bypass moderation.
- Publication and revision tests pass under concurrency.
- Audit records are append-only and queryable by authorized staff.

---

# 11. Phase 6 — Public discovery integration

**Goal:** Replace static/local public listing reads with the approved backend projection while preserving the GitHub Pages UX.

## Stage 6.1 — Public browse API

Implemented API contract (protected staging rollout accepted at `686ee01`; production remains unchanged):

- GET /v1/listings
- GET /v1/listings/{slug}
- GET /v1/listing-filters (equivalent metadata endpoint; preserves the valid `filters` listing slug)

The strict anonymous contract, residential/shop selection, approved-only location metadata, filters, keysets, explicit projection and conservative no-store behavior are implemented. See the [API contract](../docs/architecture/public-discovery.md) and [Stage 6.1 acceptance/release record](ROOM_POINT_PHASE_6_STAGE_6_1_PUBLIC_DISCOVERY.md) for verification status and the exact deployment boundary. Frontend runtime shells and cache policy are accepted/published in Stages 6.2–6.3; Stage 6.4 shop screen integration is now implemented and accepted locally/live, with owner-approved `36900e5` published and all fourteen release CI jobs passed in run 52786312611. Real login/uploads remain disabled and production is unchanged.

The browse API should support:

- Category.
- City.
- Locality.
- Minimum rent.
- Maximum rent.
- Meals.
- Sorting.
- Cursor or page pagination.
- Stable ordering.
- Empty results.
- Safe public fields only.

Do not return drafts, pending revisions, hidden listings, paused listings, unavailable listings, or private data.

## Stage 6.2 — Static-site behavior

**Stage 6.2 complete for the approved scope:** static runtime shells, canonical query details for new rows without rebuilds, anonymous validated reads, strict URL filters/cursors, separate demo state and visible failure/retry/not-found behavior passed the full 22-case/five-mode rehearsal. Exact owner-approved `17df67c` is published and all fourteen release CI jobs passed in run `52756445906`; production remains unchanged and Pages stays unapproved. [Requirement mapping and evidence](ROOM_POINT_PHASE_6_STAGE_6_2_STATIC_SITE.md).

Because the homepage and listing routes are statically exported:

- Public data must be fetched client-side or generated during a controlled build.
- The product must choose whether public listing pages are runtime client shells or periodically rebuilt static pages.
- Owner-created listings cannot appear in static HTML until a new Pages build unless the route fetches at runtime.
- Runtime API failures need visible unavailable/error states.
- Do not ship private or pending listing data into the static build.

Recommended initial integration:

- Keep public route shells static.
- Fetch current public data client-side from the API.
- Keep only fictional fallback fixtures in an explicitly marked demo mode.
- Use a clear production mode that never silently substitutes fixtures.

## Stage 6.3 — Cache and consistency policy

**Implementation/local/live acceptance complete:** zero reusable public response caching, 30-second visible snapshots, clear-before-renew/focus/history/offline recovery and pre-revoke session/media invalidation are implemented and verified. No ETag/304 reuse; API v1/timestamp metadata remains informational. All 34 local/live scenarios passed; owner-approved `4638606` is published and all fourteen release CI jobs passed in run `52777215015` (including 28 controlled static scenarios). [Frozen policy and evidence](ROOM_POINT_PHASE_6_STAGE_6_3_CACHE_CONSISTENCY.md).

Define:

- Public cache duration.
- Cache invalidation after approval.
- Behavior after hide or pause.
- Whether a listing can be served briefly from a CDN cache after takedown.
- Whether responses include ETag or version.
- Whether client cache is cleared on sign-out.

For safety-sensitive changes, prefer short cache lifetimes and explicit revalidation.

## Stage 6.4 — Shop integration

**Implementation/local/live acceptance complete:** Stage 6.4 is 100% complete for the approved shop-integration, disabled-login publication scope. Exact owner-approved `36900e5` is on `main`; [CI run 52786312611](https://github.com/missingo01/room-point/actions/runs/52786312611) passed all fourteen release CI jobs on attempt 1, with zero failed/skipped jobs. Real login/signup/providers/uploads remain disabled, default Pages stays mock and production is unchanged. No backend or Pages deployment was approved. All exit requirements below passed the domain-bound static/browser/hosted matrix and disposable publication/report/RLS tests. Category/hours are dedicated approved facts; common location/rent/sort/cursor filters use the deployed server contract. [Verified requirements and evidence](ROOM_POINT_PHASE_6_STAGE_6_4_SHOP_INTEGRATION.md).

Shops are included in backend v1 as a separate `kind = shop`, `category = shop` domain. Keep `/shops` separate from residential discovery and never add `shop` to the residential category enum. The approved implementation uses separate shop fields (`shop_category`, `business_hours`), the same publication/private-media/report boundary, and explicit separation tests.

**Exit gate:**

- Public browse and detail responses match the approved projection.
- Hidden and pending records do not leak.
- Static frontend works when the API is healthy, slow, empty, or unavailable.
- Residential and commercial data remain separate.

---

# 12. Phase 7 — Enquiries, responses, reports, and private workflows

**Goal:** Replace localStorage conversations and reports with private, durable, transactional workflows.

## Stage 7.1 — Enquiry schema

**Implementation/local acceptance complete:** Stage 7.1 implementation and protected staging acceptance are complete. Exact owner-approved `d5487e9` deployed through [run 52932964263](https://github.com/missingo01/room-point/actions/runs/52932964263), all sixteen jobs successful. Staging now has eighteen migrations through `20261231070000`; all 873 hosted rollback policy assertions, strict public/private lint, seven SQL-source comparisons, original data/audit/Edge/health/CORS/privacy checks and independently verified encrypted pre/post exports passed. Login/uploads remain disabled; production remains at ten migrations and was not changed. Later full-stack integration is in progress and is not included in this completed release. The implemented schema below uses a separate message ledger, immutable same-listing approved-revision snapshots, explicit legacy provenance, generated status, activity/key fields and guarded compatibility mirrors. [Requirements, preservation/privacy tests and rollout boundary](ROOM_POINT_PHASE_7_STAGE_7_1_ENQUIRY_SCHEMA.md).

Recommended tables:

### enquiries

Fields:

- id.
- listing_id.
- published_revision_id at creation time.
- student_id.
- owner_id snapshot or derived relationship.
- status: open, replied, closed, blocked.
- created_at.
- closed_at.
- last_activity_at.
- idempotency key where applicable.

### enquiry_messages

Fields:

- id.
- enquiry_id.
- sender_id.
- sender_role.
- message body.
- message type: initial or owner_reply.
- created_at.
- redaction status where needed.

Store the original enquiry separately from the response. Do not overwrite the original message.

## Stage 7.2 — Enquiry invariants

Decide and enforce:

- Only authenticated students can create enquiries.
- Listing must be published, visible, and available at creation time.
- Student can read only their enquiries.
- Owner can read only enquiries for their listing.
- A hidden or paused listing rejects new enquiries.
- Historical enquiries remain available to participants according to policy.
- Idempotent retries do not create duplicates.
- One-active-enquiry policy, if approved.
- Owner response policy: one response or multiple responses.
- Closed enquiry behavior.
- Rate limits and abuse controls.

The backend must recheck listing eligibility transactionally at insert time.

## Stage 7.3 — API operations

Proposed contracts:

- POST /v1/listings/{slug}/enquiries
- GET /v1/student/enquiries
- GET /v1/student/enquiries/{id}
- POST /v1/student/enquiries/{id}/close
- GET /v1/owner/enquiries
- GET /v1/owner/enquiries/{id}
- POST /v1/owner/enquiries/{id}/reply

These names are proposed until implemented and documented.

## Stage 7.4 — Reports

Recommended report flow:

1. Authenticated student submits a report against a visible listing.
2. API validates category and message length.
3. API stores report privately.
4. Moderator queue shows minimum necessary information.
5. Moderator resolves or escalates with a reason.
6. Listing action, if any, is a separate audited operation.
7. Reporter identity is not exposed in public listing UI.

Required report controls:

- Category allowlist.
- Message length.
- Duplicate or flood protection.
- One-time or repeat report policy.
- Staff-only resolution.
- Resolution reason.
- Audit event.
- Retention policy.

## Stage 7.5 — Abuse prevention

Implement and test:

- Per-student enquiry limits.
- Per-listing report limits.
- IP or device signals only where privacy-approved.
- Account-based limits.
- Duplicate submission handling.
- Request body size limits.
- Message length limits.
- Suspicious activity logging without logging message content unnecessarily.

**Exit gate:**

- Enquiries, owner replies, closes, reports, and resolutions pass participant and staff access tests.
- Hidden/paused/unavailable listings reject new enquiries.
- Idempotency and rate limits are tested.

---

# 13. Phase 8 — Frontend migration from demo state to API

**Goal:** Integrate the real backend without confusing synthetic demo state with production data.

## Stage 8.1 — Add an explicit data access layer

Create frontend API adapters that own:

- API base URL.
- Authorization header handling.
- Request timeout.
- Retry policy for safe reads.
- Error normalization.
- Response schema validation.
- Correlation ID handling.
- Abort signals.
- Loading and unavailable state mapping.

Do not scatter direct fetch calls and localStorage writes throughout route components.

## Stage 8.2 — Replace flows in dependency order

Recommended migration order:

1. Public listing browse and detail.
2. Authentication/session.
3. Owner listing reads.
4. Owner drafts and revisions.
5. Media upload.
6. Submission and pause.
7. Moderator queue and decisions.
8. Student enquiries.
9. Owner replies.
10. Student close/history.
11. Reports and resolution.
12. Admin only after secure provisioning is complete.

Do not integrate student or owner actions before identity and authorization are tested.

## Stage 8.3 — Demo mode policy

During migration, define an explicit mode:

- MOCK mode is for local synthetic demonstration only.
- API mode is for staging and production.
- Production must not silently fall back to MOCK mode.
- A visible maintenance or unavailable state is safer than presenting fake success.
- Demo localStorage keys must be namespaced and must not be treated as production data.
- Do not migrate arbitrary browser-local records into production.

## Stage 8.4 — Frontend state changes

Replace localStorage-backed state with:

- Server reads.
- Optimistic UI only where rollback is safe.
- Server-confirmed transitions.
- Query invalidation after mutation.
- Error recovery.
- Session-aware route behavior.
- Participant-scoped data.

A successful button click must not display “saved” until the backend confirms the operation.

## Stage 8.5 — GitHub Pages-specific frontend tests

Test:

- Base path /room-point for all API calls.
- Absolute API URL handling.
- CORS preflight.
- OAuth redirect and return path.
- Expired session.
- API unavailable.
- Slow API.
- Empty API response.
- Unauthorized API response.
- Forbidden API response.
- Maintenance response.
- Mobile layout with API error states.
- No secrets in built assets.

**Exit gate:**

- No production route depends on prototype localStorage.
- The production build does not render synthetic success after a failed API request.
- Static route shells remain compatible with GitHub Pages.

---

# 14. Phase 9 — Quality, security, and operational readiness

**Goal:** Demonstrate that the system is safe to operate before any real-user pilot.

## Stage 9.1 — Test layers

Maintain separate test layers:

### Unit tests

Cover:

- Validation.
- State transitions.
- Money formatting and bounds.
- Slug rules.
- Permission predicates.
- Idempotency keys.
- Error mapping.
- Pagination.
- Report categories.

### Database tests

Cover:

- Empty migrations.
- Upgrade migrations.
- Constraints.
- Unique indexes.
- Foreign keys.
- RLS for anonymous, student, owner, moderator, and admin.
- Public projection leakage.
- Transactional publication.
- Concurrent updates.
- Enquiry eligibility.

### API integration tests

Cover:

- Authenticated and unauthenticated requests.
- Invalid tokens.
- Wrong roles.
- Cross-account access.
- Validation errors.
- Rate limits.
- Idempotency.
- Error codes.
- CORS.
- Request size.
- Storage authorization.

### Browser tests

Retain and expand the existing 43-test suite:

- Public pages.
- Listing filters.
- Shop separation.
- Auth interface.
- Owner creation.
- Moderation.
- Revisions.
- Pause/review.
- Enquiries.
- Replies.
- Reports.
- Mobile layouts.
- API error states.
- Signed media states.

### Security tests

Cover:

- XSS.
- CSRF, according to session model.
- Broken access control.
- IDOR.
- Token leakage.
- Secret leakage.
- File upload abuse.
- SQL injection through filters.
- Rate-limit bypass.
- Open redirect.
- CORS misconfiguration.
- Storage object enumeration.
- Privilege escalation.

## Stage 9.2 — Accessibility

The frontend integration must test:

- Keyboard navigation.
- Visible focus.
- Form labels.
- Error announcements.
- Loading announcements.
- Dialog focus management.
- Color contrast.
- Responsive layout.
- Reduced motion.
- Screen-reader names.
- No reliance on color alone.

## Stage 9.3 — Observability

Add:

- Request correlation ID.
- Redacted structured logs.
- API error counters.
- Authentication failure counters.
- Moderation operation counters.
- Upload failure counters.
- Latency measurements.
- Database error monitoring.
- Storage failure monitoring.
- Deployment markers.

Do not log:

- Passwords.
- Tokens.
- Signed URLs.
- Full messages.
- Private reports.
- Exact addresses unless explicitly required and protected.

## Stage 9.4 — Backups and restore

Before pilot:

- Enable managed backups.
- Define retention.
- Test a restore into a disposable environment.
- Verify migrations after restore.
- Verify storage objects and database references.
- Record restore time.
- Document operator steps.
- Never restore over production without an approved incident decision.

## Stage 9.5 — Runbooks

Create runbooks for:

- API unavailable.
- Database unavailable.
- Authentication outage.
- Storage outage.
- Listing takedown.
- Report abuse.
- Leaked credential.
- Suspected unauthorized access.
- Failed migration.
- Bad Pages deployment.
- Rollback to previous static frontend.
- Backup restore.
- Data deletion request.
- Account suspension.
- Staff access revocation.

## Stage 9.6 — Dependency and secret scanning

CI must run:

- npm audit at an approved severity threshold.
- Secret scanning.
- Dependency review.
- Lockfile verification.
- Build artifact inspection.
- Search for service-role keys in output.
- Search for private URLs and signed URLs in output.

**Exit gate:**

- All required tests are green.
- Security review is complete.
- Restore rehearsal is documented.
- Runbooks have an owner and last-tested date.

---

# 15. Phase 10 — Release and rollout under GitHub Pages

**Goal:** Release the backend integration safely while keeping static hosting predictable.

## Stage 10.1 — Staging integration

Deploy the API and database to staging.

Build the Pages frontend with:

- Staging API base URL.
- Staging Auth configuration.
- Staging redirect URLs.
- Synthetic seed data only.

Run:

- Full backend tests.
- Full browser tests against staging.
- Static export verification.
- CORS checks.
- OAuth checks.
- Media checks.
- RLS checks.

## Stage 10.2 — Production preparation

Before production deploy:

- Create production provider project.
- Apply migrations from empty database.
- Configure production Auth.
- Configure production Storage.
- Configure exact CORS origins.
- Configure secrets in backend host.
- Configure backups.
- Configure monitoring.
- Configure rate limits.
- Configure staff provisioning.
- Configure support contacts.
- Confirm privacy and terms.
- Confirm data retention.
- Confirm launch geography.
- Confirm whether production listing data is real or synthetic.

## Stage 10.3 — Protected release sequence

Recommended order:

1. Merge approved backend code.
2. Run migration compatibility checks.
3. Apply migrations in a protected backend job.
4. Deploy backend services.
5. Run backend smoke tests.
6. Build the static frontend with production public configuration.
7. Run frontend lint, type-check, build, and browser tests.
8. Verify static route artifacts.
9. Deploy Pages only from the exact tested commit.
10. Run public smoke tests.
11. Record commit, migration version, deployment URLs, and operator.

Never deploy a Pages build that references a backend API version not deployed or backward-compatible.

## Stage 10.4 — Backward compatibility

The backend must support the frontend currently being deployed during rollout.

Use one of:

- Backward-compatible API additions.
- Versioned API contracts.
- Feature flags.
- Staged frontend and backend rollout.
- Dual-read or dual-write only where explicitly designed.

Do not change a database field and deploy a static frontend that assumes the new field before the backend can serve it.

## Stage 10.5 — Rollback

Frontend rollback:

- Redeploy the previous tested Pages artifact or commit.
- Confirm API compatibility with that frontend.

Backend rollback:

- Prefer forward-fix migrations.
- Avoid blindly reversing destructive migrations.
- Disable a feature flag if available.
- Keep old API response fields during the compatibility window.

Data rollback:

- Use an approved recovery plan.
- Preserve audit evidence.
- Do not delete evidence during an incident.
- Record migration and release versions.

**Exit gate:**

- Public smoke tests pass.
- Rollback steps have been rehearsed.
- The release record is complete.
- No real-user onboarding occurs until Part 16 is complete.

---

# 16. Production readiness gate

Room Point is not production-ready until all of the following are true.

## 16.1 Product and policy

- Product name and branding decision finalized.
- Launch geography finalized.
- Residential categories finalized.
- Shop backend scope decided.
- Listing verification language approved.
- Address and location policy approved.
- Privacy policy approved.
- Terms approved.
- Reporting policy approved.
- Retention policy approved.
- Account deletion policy approved.
- Monetization decision approved or explicitly deferred.

## 16.2 Backend and database

- Authenticated sessions work.
- Profile records work.
- Staff membership is provisioned securely.
- Authorization is server-side.
- RLS is enabled and tested.
- Migrations pass from empty and upgrade paths.
- Listing lifecycle is transactional.
- Published projection is safe.
- Revisions preserve prior publication.
- Enquiries are private and idempotent.
- Reports are private and staff-controlled.
- Media is private, validated, and authorized.
- Rate limits exist.
- Audit events are durable.
- Backup and restore are tested.

## 16.3 GitHub Pages integration

- Production API URL is HTTPS.
- Exact origin is allowlisted.
- OAuth redirect URLs are correct.
- No secrets appear in the Pages artifact.
- Base path works for every route and asset.
- API failures have safe UI states.
- Production mode never silently falls back to mock data.
- Static deployment uses the exact tested commit.
- Browser smoke tests pass against the deployed site.

## 16.4 Operations

- Monitoring is active.
- Alert thresholds are defined.
- Incident owner is assigned.
- Runbooks are tested.
- Backups are monitored.
- Storage cleanup is monitored.
- Staff access review is scheduled.
- Dependency updates are owned.
- Release records are retained.

## 16.5 Safety

- No real user is onboarded during development.
- No real property data is used in fixtures.
- No real credentials are placed in examples.
- No public admin registration exists.
- No private data is exposed through public listing routes.
- No approval is treated as proof of ownership or property condition.

---

# 17. Recommended execution order

The practical dependency order is:

1. Freeze provider, privacy, shop, location, and session decisions.
2. Create isolated backend environments.
3. Add migrations and protected CI.
4. Implement Auth and profile identity.
5. Implement staff membership and authorization.
6. Create listing schema and public projection.
7. Implement owner drafts and revisions.
8. Implement private media upload.
9. Implement moderation and publication.
10. Integrate public discovery.
11. Implement enquiries and owner responses.
12. Implement reports and resolution.
13. Remove production dependence on localStorage.
14. Add full security, accessibility, restore, and operations testing.
15. Deploy staging integration.
16. Complete production readiness review.
17. Deploy production backend and Pages frontend through protected workflows.
18. Begin a limited pilot only after explicit approval.

Do not start with payments, subscriptions, maps, or commercial shop persistence before identity, authorization, listings, moderation, and privacy boundaries are working.

---

# 18. Definition of completion for this plan

This plan is complete only when:

- The backend provider and static-hosting architecture are explicitly approved.
- The database schema is versioned and tested.
- Authentication and authorization are server-validated.
- RLS and application authorization agree.
- Listing revisions and publication are transactional.
- Media is private and validated.
- Enquiries and reports are private, rate-limited, and auditable.
- The GitHub Pages frontend uses the external backend without secrets.
- CI validates both backend and static frontend.
- Production deployment uses exact tested commits.
- Backups, restore, monitoring, and runbooks exist.
- The public site has been smoke-tested after deployment.
- A responsible operator explicitly approves pilot readiness.

A successful static export alone is never evidence that the backend, database, security model, or production readiness gate has passed.

---

# 19. Required updates to project documentation

When each phase completes, update:

- docs/implementation-status.md.
- docs/roadmap.md.
- docs/architecture/system-overview.md.
- docs/architecture/feature-boundaries.md.
- docs/architecture/decisions-to-lock.md.
- instructions/ROOM_POINT_BACKEND_MASTER_DOCUMENTATION.md.
- instructions/ROOM_POINT_REMAINING_PROJECT_DETAILS.md.
- API contract documentation.
- Migration notes.
- Security and privacy notes.
- Runbooks.
- Test evidence.
- Deployment records.

Every update must distinguish:

- Implemented.
- Implemented only in staging.
- Implemented only in the browser prototype.
- Proposed.
- Partially implemented.
- Not started.
- Blocked.
- Requires verification.

Never update a status table to "implemented" based only on UI screens or a passing Pages deployment.

