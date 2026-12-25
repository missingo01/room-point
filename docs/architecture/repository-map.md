# Repository map

```text
app/                         Next.js pages and static rendering
  (public)/listings/          Public listing browse/detail
  (auth)/sign-in/             Demo account entry point
  (student)/student/enquiries/ Student enquiry history
  (owner)/owner/listings/     Owner listing dashboard
  (owner)/owner/enquiries/    Owner enquiry inbox
  (staff)/moderation/         Staff moderation surfaces
  api/v1/                     External API boundary documentation
src/
  features/                   Feature ownership notes
  lib/backend/                Browser-safe HTTPS adapters and client configuration
  server/                     Reserved server-only boundary
  shared/contracts/           Public API data and error types
  shared/validation/          Pure validation helpers
supabase/
  functions/api/              External HTTPS API and privileged services
  functions/retention/        Protected retention job
  migrations/                 Versioned database migrations
  tests/                      Supabase CLI database policy and invariant tests
  fixtures/                   Disposable staging and local fixture definitions
  seed.sql                    Local synthetic data
tests/
  unit/                       Deterministic policy tests
  e2e/                        Browser journeys
.github/workflows/            CI and Pages releases
docs/
  architecture/
  runbooks/
scripts/                      Build checks and backend operator tools
public/images/                Non-sensitive static assets only
```

The frontend depends on public contracts and pure validation. Application backend operations belong to the Supabase functions. The Pages graph check enforces the boundary before upload. [Stage 1.3 handoff](../../instructions/ROOM_POINT_PHASE_1_STAGE_1_3_REPOSITORY_BOUNDARIES.md)
