# Room Point implementation status

Last verified: 19 December 2026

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

## Not completed: full-stack / production requirements

The current public site is a static GitHub Pages export. Demo records are stored in the current browser only. The following blueprint requirements are not implemented and must not be represented as complete:

- Real user/owner authentication and server-validated sessions.
- Backend APIs, PostgreSQL schema, migrations and row-level security.
- Server-side role authorization and staff membership provisioning.
- Private object storage, validated image processing and expiring media access.
- Persistent enquiries, reports, moderation events and audit history.
- Server-side rate limiting, concurrency controls, idempotency and operational telemetry.
- Production backup/restore, release migrations, real-user privacy/retention and pilot readiness.

## Required before full-stack completion

1. Confirm the backend/hosting architecture. GitHub Pages cannot host Next.js server route handlers; the current static frontend needs a separately hosted backend or a deliberate architecture change.
2. Provision a Supabase project (or explicitly select an alternative), then provide the project URL and publishable key through environment configuration. Never commit secrets.
3. Confirm the authentication method and provision the administrator membership directly in the backend. Do not hardcode admin credentials or enable public admin registration.
4. Implement and test database policies, API/service authorization, private media and operational controls against the uploaded blueprint.
5. Run a separate security/privacy review before any real student or owner onboarding.

The uploaded Room_Point_Prototype_Build_Blueprint.md remains unchanged and is the full-stack source of truth. Completion of this frontend prototype is not production launch approval.
