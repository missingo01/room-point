# Room Point

Room Point (Roommx) is a student-focused rental discovery marketplace prototype for PGs, private rooms, and whole flats/apartments. The demonstration is based on synthetic Meerut / IIMT-area fixtures.

## Current status

**Frontend prototype deployed on GitHub Pages. This is not a live rental marketplace or production-ready full-stack system.**

Implemented frontend surfaces:
- Public home, browse, listing details, About and Contact pages.
- Listing filters for locality, rental type, monthly rent and meals, sorting, pagination, and URL-persisted search state.
- Owner dashboard, listing list, create/edit/preview UI, submission states, enquiries inbox and reply screens.
- Moderator overview, pending listing queue, listing decisions, reports queue, report resolution and audit-history UI.
- Student overview, enquiry list/details, owner reply display, enquiry close action and listing report form.
- Authentication interface routes: sign-in, student registration, owner registration, forgot password and reset password.
- Responsive layouts and shared navigation across the implemented surfaces.

## Prototype behavior and limitations

- Listings, owners, students, enquiries, reports and moderation activity use synthetic fixtures and browser-local storage.
- Demo actions can update the local browser state; they do not write to a server or shared database.
- Authentication forms are interface-only. They do not create accounts, authenticate users, send recovery email, establish sessions, or enforce roles.
- There is no production database, API, server-side authorization, private media service, persistent audit log, real identity verification, live availability, or real enquiry delivery.
- Local browser state is not a privacy or security boundary. Do not enter real personal information, credentials, or property data.
- GitHub Pages serves a static export. New listing routes approved inside local demo state require a new static build and deployment before a public page can exist.
- Only the explicitly allowlisted published sample listing pages are generated for public discovery.

**Demo data notice:** All sample listings and interactions are fictional. Images are illustrative and do not prove the condition or identity of any property. Listings must not be used to arrange an actual rental. “Approved for publication” is not proof of ownership.

## Product boundaries

The prototype scope excludes payments, subscriptions, real-time chat, bookings, visit scheduling, OTP workflows, saved lists, comparisons, reviews, GPS/radius search, native apps, and external notifications. A real-user pilot requires a separate implementation and approval.

## Technology and deployment

- Next.js App Router, React, TypeScript and CSS Modules.
- Node.js 24 and npm 11.6.0.
- GitHub repository: https://github.com/missingo01/room-point
- Current hosting: GitHub Pages at https://missingo01.github.io/room-point/
- GitHub Actions runs lint, type-check, standard Next.js build and the static Pages deployment build.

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
\`\`\`

For the GitHub Pages static export:

\`\`\`powershell
$env:GITHUB_PAGES="true"
npm run build
\`\`\`

## Environment configuration

\`.env.example\` contains placeholders only. No live Supabase credentials or production backend are configured. Never add secrets to client-side variables or commit credentials.

## Project documentation

- \`docs/architecture/system-overview.md\`
- \`docs/architecture/repository-map.md\`
- \`docs/architecture/feature-boundaries.md\`
- \`docs/architecture/decisions-to-lock.md\`
- \`docs/roadmap.md\`
- \`docs/runbooks/README.md\`
- \`app/(auth)/README.md\`
- \`app/(owner)/owner/listings/README.md\`
- \`app/(owner)/owner/enquiries/README.md\`
- \`app/(staff)/moderation/README.md\`
- \`app/(student)/student/README.md\`

Completion of this prototype is not a security certification, production launch approval, or authorization to onboard real renters or property owners.

## Commercial shop rentals and admin console (prototype extension)

New routes:
- \`/shops\` — separate commercial rental discovery page with locality, monthly rent and commercial-space type filters.
- \`/owner/listings/new?type=Shop\` — owner listing wizard preselected for a shop / commercial space, with usable area, frontage/floor, commercial use, fit-out and commercial facilities.
- \`/admin/sign-in\` — administrator entry-point preview.
- \`/admin\` — website branding preview, demo seller approvals, and owner-submitted listing approvals/rejections.

Residential discovery remains at \`/listings\`; commercial discovery is separated at \`/shops\`. Shop listings created in the owner wizard are stored in the same browser-local demo store and appear in the commercial directory only when their status is Published. Admin listing decisions update that same local store.

The admin entry page is **not a secure login**. It only opens a demo interface and accepts no credentials. Admin seller records are synthetic fixtures. Website name, logo URL, tagline and accent settings are stored locally in the current browser; the site branding preview applies to marked public brand elements after saving. Logo upload, shared cross-user configuration, and maintenance-mode enforcement are not implemented.

Real administrator authentication, role authorization, seller onboarding/identity checks, persistent shared settings, audit trails, and database-backed commercial listing workflows remain backend requirements. Never use this demo console to make real seller or listing decisions.
