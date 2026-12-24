# Room Point implementation status

Last verified: 23 December 2026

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
- `npx supabase db lint`: blocked because Docker Desktop is not running (`127.0.0.1:54322` is unavailable). The CLI itself is available through `npx supabase`.
- Remote migration and Edge Function deployment are not claimed as complete yet; they require applying the repository migration with protected project credentials and then running the staging contract/security suite.

## Phase 0 backend implementation baseline

- Free Supabase staging project provisioned in Mumbai: `ggoqxphkqmivoikxolgt`.
- Free Supabase production project provisioned in Mumbai: `xlixjbcuvlpkdjdysqaw`.
- Hosted evidence record: `instructions/ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md`.
- Repository migration, RLS policies, private Storage bucket rules, policy-test scaffold, Edge Function API, retention SQL, and mock-preserving API/Auth client added.
- Shops are represented as a separate backend listing kind rather than being frontend-only.
- No secret, database password, service key, or OAuth client secret is committed.

## Remaining operational release requirements

The current public site is a static GitHub Pages export. Demo mode records remain browser-local. The following release steps are still required and must not be represented as complete:

- Apply the repository migration, seed, and policy tests to local, staging, and production.
- Inject environment keys, configure OAuth, provision staff memberships, and deploy both Edge Functions.
- Run signed-media, API, privacy, security, and staging end-to-end tests against the deployed service.
- Configure manual Free-plan backup exports and the retention scheduler before onboarding real users.
- Complete the production privacy/security review and pilot readiness checklist.

## Required before full-stack completion

1. Apply the repository migration and policy tests to local, staging, and production using protected credentials. Never commit secrets.
2. Register the exact Auth/OAuth clients, Site URLs, redirect URLs, CORS origins, and staff provisioning procedure.
3. Run and verify the implemented database policies, API/service authorization, private media, rate limits, idempotency, backups, and operational controls against the uploaded blueprint.
4. Set the real-mode frontend variables and verify API integration without weakening the existing mock/demo mode.
5. Run a separate security/privacy review before any real student or owner onboarding.

The uploaded Room_Point_Prototype_Build_Blueprint.md remains unchanged and is the full-stack source of truth. Completion of this frontend prototype is not production launch approval.

## Phase 1 — Stage 1.1 environment foundation

- Local Supabase CLI environment is running in Docker from `supabase/config.toml`.
- Local migration and synthetic seed apply successfully; verification found 13 public tables, 1 synthetic city, 4 synthetic localities, and private bucket `listing-media`.
- Staging and production remain separate healthy Free Supabase projects in Mumbai (`ap-south-1`): `ggoqxphkqmivoikxolgt` and `xlixjbcuvlpkdjdysqaw`.
- Environment-specific database/Auth/Storage/API/log/backup/test-data boundaries are recorded in `instructions/ROOM_POINT_PHASE_1_STAGE_1_1_ENVIRONMENTS.md`.
- Environment verifier: `scripts/verify-stage1-environments.ps1`.
- Hosted dashboards still show no remote migration, no deployed Edge Function, and no backup. Those are later Stage 1 deployment and operational-verification actions, not evidence of shared environments.
