# Room Point implementation status

Last verified: 26 December 2026 UTC for the completed protected staging release, downloaded Edge source comparisons and live disabled-login smoke checks. Other results retain their per-stage verification scope and dates.

## Current Phase 2 release status

**Production continuation:** The owner has approved payload `b154978`. Protected run `51967041290` uses workflow controls `2d11c1e`; its source resolver and all 12 CI checks passed. Application deployment is still held at the production environment gate while GitHub requires account confirmation to save the approved production-only credential. The backup was refreshed and decryption-verified at `20261226T180312157Z`. Production still has no users/listings/objects and remains at migration `20261225181556`. See the [live production checkpoint and ordered Phase 3 continuation](../instructions/ROOM_POINT_PHASE_2_PRODUCTION_RELEASE.md). Phase 3 has been scoped from the plan but is not implemented or accepted yet.

Phase 2 is **not production complete**. The approved disabled-login **staging release is complete** at `b154978`: protected run `51962465551`, attempt 2, succeeded with all 12 CI checks successful. Staging has migrations `20261226042054` and `20261226125804`; its 141 hosted policy assertions passed. `api` is ACTIVE version 2, and matching unchanged `retention` remains ACTIVE version 1. Downloaded API/retention/shared-helper source matches the approved source. Post-deployment health, disabled login/signup, CORS, private-route/malformed-token/media/RPC denial and authorized retention checks passed. The credential save is resolved; no credential was committed. Production remains on the four Phase 1 migrations and original functions, with no production dispatch. Real login stays disabled. See the [completed staging handoff](../instructions/ROOM_POINT_PHASE_2_STAGING_RELEASE.md).

## Completed: Phase 0 backend decisions and integration contract

- Hosting boundary frozen: GitHub Pages remains a static frontend and the backend is external HTTPS.
- Provider frozen: Supabase Auth, PostgreSQL, private Storage, and Edge Functions in Mumbai (`ap-south-1`).
- Separate local, staging, and production environment strategy recorded.
- Residential and shop backend v1 domains, Meerut/IIMT launch geography, privacy rules, retention/deletion, enquiry/reply/report rules, monetization scope, and API contract are frozen.
- Full handoff: `instructions/ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`.

## Completed: static frontend prototype

- Public home, residential discovery, four published sample detail pages, commercial shop discovery, About, Contact and account entry.
- Student, owner and moderator page surfaces.
- Nine-step residential and commercial listing wizard, local draft/preview, authorization attestation and mock moderation submission.
- Moderation approval, rejection, hide, report resolution and local audit history.
- Published-listing revision flow: the previously approved version remains visible while a proposed revision is pending; rejection restores the prior published version.
- Pause/unavailable and hidden listings must be resubmitted for review before becoming public again.
- Local-only demo student/seller session, student enquiry creation, owner one-time reply and student reply history.
- Student-only demo reporting and moderator resolution.
- New owner-created residential listings can be approved and discovered in the same browser; shop listings remain in the separate commercial directory.
- Admin dashboard and sign-in routes remain disabled. There is no public admin bypass or browser-local admin role.

## Quality gates

- ESLint: pass.
- TypeScript: pass.
- Production Next.js build: pass.
- Playwright browser acceptance: 43 tests covering route rendering, browse filters, admin lockout, listing submission/moderation/publication, student enquiry and owner reply, shop separation, report resolution, revision approval/rejection, pause/re-review, and narrow mobile layouts.
- GitHub Pages static export: required route files verified.
- CI deployment workflow: Pages deployment is gated on successful CI and uses the exact tested commit.

## Backend verification notes

- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm run build`: pass.
- `npm run test:e2e`: all 43 tests reached `ok`; the Windows Playwright webserver teardown did not exit cleanly and was stopped after the passing test output.
- Strict Supabase lint for Room Point's `public` schema passes. The all-schema run reports the provider extension's `extensions.apply_pg_net_grants` missing a helper.
- The hosted migrations and Edge Functions were subsequently deployed and verified in Stage 1.1. The full staging contract and security suite remains a release task.

## Phase 0 backend implementation baseline

- Free Supabase staging project provisioned in Mumbai: `ggoqxphkqmivoikxolgt`.
- Free Supabase production project provisioned in Mumbai: `xlixjbcuvlpkdjdysqaw`.
- Hosted evidence record: `instructions/ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md`.
- Repository migration, RLS policies, private Storage bucket rules, policy-test scaffold, Edge Function API, retention SQL, and mock-preserving API/Auth client added.
- Shops are represented as a separate backend listing kind rather than being frontend-only.
- No secret, database password, service key, or OAuth client secret is committed.

## Remaining operational release requirements

The current public site is a static GitHub Pages export. Demo mode records remain browser-local. The following release steps are still required and must not be represented as complete:

- Build out the database policy suite and run the full security and product integration tests in staging.
- Connect Google and provision staff memberships when the owner opens the final launch setup.
- Run signed-media, API, privacy, security, and staging end-to-end tests against the deployed service.
- Configure manual Free-plan backup exports and the retention scheduler before onboarding real users.
- Complete the production privacy/security review and pilot readiness checklist.

## Required before full-stack completion

1. Continue applying versioned migrations through the isolated environments and complete policy testing with synthetic data.
2. Configure separate Google OAuth clients and the staff provisioning procedure for the final launch.
3. Run and verify the implemented database policies, API/service authorization, private media, rate limits, idempotency, backups, and operational controls against the uploaded blueprint.
4. Set the real-mode frontend variables and verify API integration without weakening the existing mock/demo mode.
5. Run a separate security/privacy review before any real student or owner onboarding.

The uploaded Room_Point_Prototype_Build_Blueprint.md remains unchanged and is the full-stack source of truth. Completion of this frontend prototype is not production launch approval.

## Phase 1 — Stage 1.1 environment foundation

Stage 1.1 is 100% complete for the approved demo-only scope as of 25 December 2026.

- Local Docker and Supabase are running. All three environments have the versioned schema and verified Auth and application API health.
- Both hosted projects deploy `api` and `retention`. Their separate publishable keys, CORS settings, private media buckets, function secrets, and retention behavior were verified.
- Separate staging and production exports before migration and after deployment passed decryption checks. The hosted staging fixture reset restored two synthetic drafts, and the deployed backups preserved that fixture isolation. Production has zero Auth users, listings, and stored objects.
- Hosted login and signups remain disabled. Google is planned for the final launch. GitHub production requires owner review on `main`. See the [evidence matrix and runbook](../instructions/ROOM_POINT_PHASE_1_STAGE_1_1_ENVIRONMENTS.md).

## Phase 1 Stage 1.2 environment contract

Stage 1.2 is complete for the demo scope. Separate frontend and backend templates document the configuration boundary. The shared Pages build pins mock mode and both workflows check the static export for backend-only names and known credential formats. The local export passed, synthetic leak cases failed as expected, and read-only probes confirmed hosted sign-in remains disabled. [Stage 1.2 handoff](../instructions/ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md)

## Phase 1 Stage 1.3 repository boundaries

Stage 1.3 is complete for the demo scope. The Pages artifact matched the actual Turbopack browser chunk inventory, the module graph contained no server-only application paths, and the gate rejected a temporary transitive server import. Hosted signup and real login remain disabled. [Stage 1.3 handoff](../instructions/ROOM_POINT_PHASE_1_STAGE_1_3_REPOSITORY_BOUNDARIES.md)

## Phase 1 Stage 1.4 migration verification

Stage 1.4 is complete. The migration CI job verifies append-only history and runs fresh and previous-version rehearsals on disposable Supabase databases. The local rehearsals reached `20261225000000`, passed schema checks, and preserved the synthetic upgrade data. Hosted sign-in remains disabled. [Stage 1.4 handoff](../instructions/ROOM_POINT_PHASE_1_STAGE_1_4_MIGRATIONS.md)

## Phase 1 Stage 1.5 protected CI

Stage 1.5 is complete. All 11 GitHub CI checks passed on the tested main commit. A failed CI run skipped Pages, and the intentional backend failure skipped the backend release. GitHub held both Pages and the production rehearsal for owner approval. Hosted sign-in stays disabled. [Stage 1.5 handoff](../instructions/ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md)

The fresh Phase 1 recheck passed the local API suite, the full fresh and upgrade migration rehearsals, and the live staging and production health probes. [Re-verification evidence](../instructions/ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md#fresh-phase-1-re-verification--25-december-2026)

The original Phase 0 migration is restored. Migration `20261225181556` was deployed through protected CI to staging, verified, and then applied to production after explicit owner approval. Both ledgers and private Storage policies passed independent checks. Auth/API health returned `200` in both environments, and real sign-in and public signup remain disabled. [Protected migration release](../instructions/ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md#protected-storage-migration-release--2526-december-2026-utc)

## Phase 2 Stage 2.1 authentication foundation

Stage 2.1 provider integration is implemented behind the disabled application entry point. The disposable Supabase lifecycle, disabled-state and redirect tests, and all 44 browser tests passed. Hosted probes confirmed real signup and login remain disabled. The subsequent static-site session review is recorded below. [Stage 2.1 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_1_AUTH_FOUNDATION.md)

## Phase 2 Stage 2.2 static-site session model

The model and scoped engineering security review are complete for the disabled-login foundation. Supabase account tokens stay in document memory, with only a ten-minute PKCE verifier/index in tab storage. Hard reloads require signing in again. Global logout clears local credentials even on a provider failure, and API fetches omit cookies and reject redirects. The review records active-XSS exposure, shared Pages origin, independent tabs and delayed token revocation. Eleven Auth unit tests, nine disposable lifecycle cases and all 46 Chromium tests passed. Read-only hosted probes confirmed disabled signup/email/Google, health, CORS and anonymous denial. Lint, TypeScript, normal/Pages builds and the Pages route/module/environment gates passed. [Stage 2.2 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_2_STATIC_SESSION_MODEL.md)

## Phase 2 Stage 2.3 profile and staff records

Implementation and local acceptance are complete for the disabled-login scope. Forward migration `20261226042054` adds profile state/canonical account type, trigger/backfill, protected profile fields and operator-managed staff membership/audit history. The actual local Edge API changed `403 → 200 → 403` on grant/revocation with the same token. All 62 policy assertions, 17 Auth/Data API/Edge cases, 11 Auth unit tests and 3 backend tests passed. Fresh/previous/original-baseline migrations and repeats preserve fixtures, legacy history and missing-profile backfill. Pages and workflow validation passed. The baseline is now published, and the migration/API are deployed and verified in staging; production rollout and hosted staff provisioning remain pending approval. Real login stays disabled. [Stage 2.3 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_3_PROFILE_STAFF_RECORDS.md)

## Phase 2 Stage 2.4 authorization predicates

Implementation and local acceptance are complete for the disabled-login foundation. Migration `20261226125804` centralizes live account/role/ownership/staff/state predicates, user-scoped API RLS reads and atomic version guards. Staff no longer receive automatic private enquiry access. Existing reply/close endpoints require a version; future listing/revision writers remain unavailable until implemented with the guard. All 105 policy assertions, 29 Auth/Data API/Edge cases, 6 backend unit tests, 11 Auth/session unit tests and the Pages gates passed. Fresh/previous/original-baseline migration and strict public/private lint checks passed. The migration and matching API are now deployed and verified in staging at b154978; production rollout remains pending approval. [Stage 2.4 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_4_AUTHORIZATION_PREDICATES.md)

## Phase 2 Stage 2.5 authorization acceptance

All nine documented requirements and the local Auth/role/ownership/staff/RLS gate are complete for the disabled-login foundation. The required acceptance entry point passed 141 policy assertions, 34 live lifecycle cases (37 tests including parents), 7 backend units and 11 Auth/session units with no integration skips. Positive controls verify actual authority and keep reviewable records unchanged across revocation. All 46 browser regressions and workflow validation passed. No application code or migration changed in Stage 2.5. The tests/CI entry point are now published, and the disabled-login foundation has passed protected staging rollout; production remains pending approval. [Stage 2.5 handoff and evidence matrix](../instructions/ROOM_POINT_PHASE_2_STAGE_2_5_AUTHORIZATION_TESTING.md)
