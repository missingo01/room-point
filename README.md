# Room Point

Room Point (Roommx) is a student-focused rental discovery marketplace prototype for PGs, private rooms, and whole flats/apartments. The demonstration is based on synthetic Meerut / IIMT-area fixtures.

## Current status

**Frontend prototype deployed on GitHub Pages. This is not a live rental marketplace or production-ready full-stack system.**

Implemented frontend surfaces:
- Public home, residential browse, approved listing details, separate commercial shop discovery, About and Contact pages.
- Listing filters for locality, rental type, monthly rent and meals, sorting, pagination, and URL-persisted search state.
- Owner dashboard, listing list, create/edit/preview UI, submission states, enquiries inbox and reply screens.
- Moderator overview, pending listing queue, listing decisions, reports queue, report resolution and audit-history UI.
- Student overview, local demo sign-in, enquiry creation, enquiry list/details, owner reply display, enquiry close action and listing report form.
- Authentication interface routes: sign-in, student registration, owner registration, forgot password and reset password. Sign-in also offers an explicitly labelled local-only student/seller demo session.
- Responsive layouts and shared navigation across the implemented surfaces.

## API integration candidate

The local implementation now also includes real email/password/PKCE sessions, API-backed owner/media/student/staff/admin workflows, private reports, account deletion and recovery tooling. Google is excluded. The candidate is not yet a hosted release; public onboarding remains closed pending custom SMTP, and live off-site backup setup remains an owner-accepted launch gate. [Verified state and release handoff](instructions/ROOM_POINT_FULL_STACK_COMPLETION_HANDOFF.md) · [Integration contract](docs/architecture/full-stack-integration.md) · [Operations](docs/runbooks/full-stack-operations.md).

Use Node 24, PowerShell 7.4+, Docker and `npm ci`. `npx playwright install chromium` prepares the local browser; `npm run test:full-stack` prepares checksum-pinned age and verifies a fresh disposable Supabase project, synthetic emailed Auth, actual API/private Storage/static Pages workflows and database/object recovery. It does not change hosted projects. `npm run test:auth:integration` requires the disposable environment prepared by `scripts/verify-stage2-auth.ps1 -VerifyDatabasePolicies`. Normal development/build remains explicit mock mode unless matching public API/project variables are set. Never enable production login/upload gates merely to run tests.

## Published mock behavior and limitations

- Listings, owners, students, enquiries, reports and moderation activity use synthetic fixtures and browser-local storage.
- Demo actions can update the local browser state; they do not write to a server or shared database.
- Authentication forms are interface-only. They do not create accounts, authenticate users, send recovery email, establish authenticated server sessions, or enforce roles. The demo shortcut only writes a clearly labelled local browser session.
- The Supabase staging and production backends are deployed for environment verification. The public frontend uses mock mode, and real identity verification and enquiry delivery are disabled.
- Local browser state is not a privacy or security boundary. Do not enter real personal information, credentials, or property data.
- GitHub Pages serves a static export. Owner-created demo listings can appear in the same browser after moderation through a generic client-side detail route; they are not shared with other visitors or indexed as independent static pages.
- The four published sample listings have pre-generated detail pages. All local demo state is isolated to the current browser.

**Demo data notice:** All sample listings and interactions are fictional. Images are illustrative and do not prove the condition or identity of any property. Listings must not be used to arrange an actual rental. “Approved for publication” is not proof of ownership.

## Product boundaries

The prototype scope excludes payments, subscriptions, real-time chat, bookings, visit scheduling, OTP workflows, saved lists, comparisons, reviews, GPS/radius search, native apps, and external notifications. A real-user pilot requires a separate implementation and approval.

## Technology and deployment

- Next.js App Router, React, TypeScript and CSS Modules.
- Node.js 24 and npm 11.6.0.
- GitHub repository: https://github.com/missingo01/room-point
- Current hosting: GitHub Pages at https://missingo01.github.io/room-point/
- GitHub Actions runs lint, type-check, production build and Playwright browser acceptance tests. The Pages deployment workflow is triggered only after successful CI and checks out the exact tested commit.

The original \`Room_Point_Prototype_Build_Blueprint.md\` is retained unchanged as the product/architecture source of truth. Its full-stack requirements (authentication, database, APIs, authorization/RLS, media processing, integration tests and release controls) are not satisfied by this static frontend prototype.

## Run locally

Requirements: Node.js 24 and npm 11.6.0.

\`\`\`bash
npm ci
npm run dev
\`\`\`

Open http://localhost:3000.

## Quality checks

\`\`\`bash
npm run lint
npm run typecheck
npm run build
npm run test:e2e
\`\`\`\n\nInstall the browser used by the end-to-end suite once with `npx playwright install chromium`.

To build and check the GitHub Pages static export, run:

```sh
npm run build:pages
npm run check:pages-boundary
npm run check:pages-env
```

## Environment configuration

Use [`.env.example`](.env.example) for public frontend settings and [`supabase/functions/.env.example`](supabase/functions/.env.example) for local Edge Function settings. The [Stage 1.2 handoff](instructions/ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md) records the variables, their owners, and the artifact checks.

## Project documentation

- \`docs/architecture/system-overview.md\`
- \`docs/architecture/repository-map.md\`
- \`docs/architecture/feature-boundaries.md\`
- \`docs/architecture/decisions-to-lock.md\`
- \`docs/roadmap.md\`
- \`docs/implementation-status.md\`
- \`docs/runbooks/README.md\`
- \`app/(auth)/README.md\`
- \`app/(owner)/owner/listings/README.md\`
- \`app/(owner)/owner/enquiries/README.md\`
- \`app/(staff)/moderation/README.md\`
- \`app/(student)/student/README.md\`

Completion of this prototype is not a security certification, production launch approval, or authorization to onboard real renters or property owners.

## Commercial shop rentals and account access

- /shops is the separate commercial rental discovery page.
- /owner/listings/new?type=Shop opens the commercial listing wizard.
- /account provides three entry points: Users, Sellers and Admin.
- /register/student and /register/owner are separate user and seller registration previews.
- /admin/sign-in and /admin are intentionally inactive until backend authentication is implemented.

Residential discovery remains at /listings; commercial discovery is separated at /shops.

### Admin access policy

There is no public admin registration route or self-service admin signup. The approved staff identity will be provisioned directly in the backend with an admin/staff membership. Every admin page and API must validate the server session and active membership; public user/seller forms must never assign or modify admin roles.

GitHub Pages runs in mock mode. User and seller forms are previews and admin routes remain inactive. Hosted public signup and real sign-in are disabled until final launch.
