# Room Point Frontend — Complete Project Record & Handoff

> **Status reconciliation (23 December 2026):** This frontend record documents the historical static prototype. The Phase 0 repository baseline now includes a mock-preserving Supabase Auth/API adapter, while the hosted projects are provisioned but real frontend keys remain intentionally uncommitted. Current backend status is authoritative in [`ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`](ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md) and [`ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md`](ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md).

**Document purpose:** Single consolidated record of the Room Point frontend prototype, its original scope, implementation history, current code structure, user journeys, behavior, QA, deployment setup, limitations, and remaining work.

**Repository:** `C:\\PiJi`  
**GitHub:** https://github.com/missingo01/room-point  
**Documentation date:** 19 December 2026  
**Current working branch:** `feature/room-point-page-completion`  
**Current frontend completion commit:** `8edad8f` — Complete Room Point frontend prototype flows and QA  
**Pull request:** https://github.com/missingo01/room-point/pull/1 (OPEN; not merged at the time of writing)  
**Prototype hosting URL:** https://missingo01.github.io/room-point/

---

## 1. Executive summary

Room Point is a student-focused rental discovery marketplace prototype for PGs, private rooms, and whole flats/apartments. The current demonstration uses fictional/synthetic Meerut and IIMT-area listing data.

The frontend prototype now contains the public discovery experience, residential listing details, a separate commercial shop directory, account/authentication interface screens, student workflows, owner listing/enquiry workflows, moderator review/report workflows, and browser-based end-to-end acceptance tests.

The latest feature branch completes the agreed **static frontend prototype scope**. It does not complete the full-stack product described by the original blueprint. The current deployed GitHub Pages site is a static export; prototype actions are stored in the current browser and are not shared across users or devices.

### Current state at a glance

| Area | Current state |
|---|---|
| Static frontend prototype | Complete for the agreed prototype scope |
| Public residential discovery | Implemented |
| Listing details | Four pre-generated sample listing detail pages plus generic client-side detail route for demo-created listings |
| Commercial shop discovery | Implemented separately from residential listings |
| Student dashboard and enquiry journey | Implemented as browser-local demo behavior |
| Owner dashboard and listing workflows | Implemented as browser-local demo behavior |
| Moderation and report workflows | Implemented as browser-local demo behavior |
| Admin access | Intentionally disabled; no browser-local admin role or public admin bypass |
| Automated browser acceptance | 43 tests recorded in implementation status |
| Local lint/typecheck/build | Recorded as passing |
| GitHub CI for latest feature branch | Passed for the latest commit |
| Pull request | Open, not merged |
| Latest feature-branch deployment | Not performed; Pages deploy workflow is main-branch/CI gated |
| Real authentication/backend/database | Adapter and repository backend baseline implemented; remote deployment/configuration pending |
| Production readiness | Not ready; no real-user onboarding |

**Important:** “Frontend prototype complete” must not be described as “Room Point production-ready” or “full-stack application complete.”

---

## 2. Product purpose and intended audience

### Primary audience
Students relocating for study who need to discover PGs, private rooms, or whole flats/apartments in a selected campus/locality area in an Uttar Pradesh city.

### Main product journey
The blueprint's north-star journey is:

1. An authorized owner submits a listing.
2. A moderator reviews and approves it.
3. A student discovers the approved listing.
4. The student sends an enquiry.
5. The owner replies.
6. The student can read the owner's response.

The frontend prototype simulates this journey with synthetic data and browser-local storage. It does not yet perform these actions through a shared backend.

### Roles represented in the product

| Role | Intended capabilities |
|---|---|
| Visitor | Browse public approved listings, filter and sort, view details |
| Student | Discover listings, create/view enquiries, read owner responses, report a misleading listing |
| Owner / Seller | Create, preview, edit and submit listings; see status; pause/unavailable; read enquiries and reply |
| Moderator / Staff | Review listings and reports; approve, reject or hide with a reason; inspect audit history |
| Administrator | Separate privileged staff access; must be provisioned in a backend and is not available in the static prototype |

### Residential listing categories
- PG
- Private room
- Whole flat / apartment

### Commercial listing category
- Shop / commercial rental listing. This has a separate discovery surface at `/shops`; it must not be mixed into residential discovery.

---

## 3. Product boundaries and exclusions

The original v1 blueprint explicitly excludes:
- Real-time chat.
- Student or owner payments.
- Paid subscriptions.
- Applications, room booking, or visit scheduling.
- Agreements or OTP workflows.
- Saved lists and comparisons.
- Service marketplace.
- Reviews.
- Property-management functionality.
- GPS/radius search.
- Native mobile applications.
- External notifications.

The current frontend also does not provide real identity verification, real availability confirmation, real enquiry delivery, or a shared multi-user experience.

“Approved for publication” means a moderator approved a listing for display; it does **not** mean ownership or property details have been independently verified.

---

## 4. Frontend technology and runtime

| Layer | Current implementation |
|---|---|
| Framework | Next.js App Router 16.5.1 |
| UI library | React 19.3.1 |
| Language | TypeScript 6.0.3 |
| Styling | CSS Modules and global CSS |
| Linting | ESLint 9.39.5 with Next.js configuration |
| Browser tests | Playwright Test 1.66.x |
| Node runtime | Node.js 24 |
| Package manager | npm 11.6.0 |
| Deployment for current static site | GitHub Pages |
| CI | GitHub Actions |
| Repository model | Single Next.js application / intended modular monolith |

The project uses the npm lockfile. Use the repository's pinned runtime/package manager expectations when reproducing local or CI builds.

### Package scripts

```bash
npm ci
npm run dev
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```

The Playwright configuration starts the production Next.js server on `127.0.0.1:3100` and runs Chromium browser tests.

### Local setup

Requirements:
- Node.js 24 (the package engine is `>=24 <25`).
- npm 11.6.0.

Commands:

```bash
cd C:\\PiJi
npm ci
npm run dev
```

Open `http://localhost:3000`.

For browser acceptance tests, install Chromium once if it is not already installed:

```bash
npx playwright install chromium
npm run build
npm run test:e2e
```

Run lint, type-check, and build independently when diagnosing a failure:

```bash
npm run lint
npm run typecheck
npm run build
```

---

## 5. User-facing routes and page inventory

The following routes are represented in the current tracked app structure. Some routes are dynamic templates; some are static sample pages; generic query-string detail routes support browser-local demo-created records in a static export.

### Public pages

| Route | Purpose |
|---|---|
| `/` | Public home / entry page |
| `/listings` | Residential rental discovery and filtering |
| `/listings/[slug]` | Pre-generated sample residential listing detail |
| `/listings/view?id=...` | Generic client-side listing detail for demo-created/local records |
| `/shops` | Separate commercial/shop rental discovery |
| `/about` | About / informational page |
| `/contact` | Contact page |

### Account and authentication interface

| Route | Purpose |
|---|---|
| `/account` | Account entry choices: Users, Sellers and Admin |
| `/sign-in` | Shared student/user and owner/seller sign-in interface |
| `/register/student` | Student registration interface |
| `/register/owner` | Owner/seller registration interface |
| `/forgot-password` | Password recovery interface preview |
| `/reset-password` | Password reset interface preview |
| `/admin/sign-in` | Admin entry route is intentionally inactive/disabled in the current static frontend |
| `/admin` | Admin dashboard route remains disabled until backend authentication and authorization exist |

Authentication pages are UI previews only. They do not create accounts, authenticate users, send recovery emails, or establish server sessions.

### Student pages

| Route | Purpose |
|---|---|
| `/student` | Student overview/dashboard |
| `/student/enquiries` | Student enquiry history and status |
| `/student/enquiries/[id]` | Enquiry details, owner response and close action |
| `/student/enquiries/view?id=...` | Generic client-side enquiry detail route for local demo records |

The public listing detail flow includes a private report interaction for the demo. Student pages use synthetic records and browser-local storage; there is no real authenticated student identity.

### Owner pages

| Route | Purpose |
|---|---|
| `/owner` | Owner dashboard overview |
| `/owner/listings` | Owner listing dashboard |
| `/owner/listings/new` | New listing wizard |
| `/owner/listings/new?type=Shop` | Commercial/shop listing wizard entry |
| `/owner/listings/[id]/edit` | Edit a listing |
| `/owner/listings/preview` | Listing preview |
| `/owner/enquiries` | Owner enquiry inbox |
| `/owner/enquiries/[id]` | Owner enquiry detail |
| `/owner/enquiries/view?id=...` | Generic client-side enquiry detail route for local demo records |

Owner listing and enquiry pages simulate owner-only workflows but are not protected by server-side identity or authorization in the static demo.

### Moderator pages

| Route | Purpose |
|---|---|
| `/moderation` | Moderator overview |
| `/moderation/listings` | Listing moderation queue |
| `/moderation/listings/[id]` | Review a particular listing |
| `/moderation/listings/review?id=...` | Generic listing review route for local demo records |
| `/moderation/reports` | Reports queue |
| `/moderation/reports/[id]` | Report detail |
| `/moderation/reports/review?id=...` | Generic report resolution route |
| `/moderation/audit` | Read-only local moderation activity history |

Moderator screens are prototype UI and browser-local behavior. They do not authenticate real staff or write a server-side audit log.

### Versioned API route namespace

The repository reserves `/api/v1` for future JSON endpoints. The API README defines intended safeguards, but the presence of this folder does not mean the required backend API has been implemented.

---

## 6. Public discovery and listing experience

### Residential discovery
The residential browse surface supports the prototype's discovery experience:
- Browse approved sample residential listings.
- Filter by locality.
- Filter by rental category/type.
- Filter by monthly rent.
- Filter by meals where applicable.
- Sort by recent or price.
- Pagination.
- URL-persisted search/filter state.
- Clear filters / return to broader results.
- Empty/no-match states and responsive layout.

Only approved/visible listing fixtures should appear in public discovery. Pending, rejected, hidden, paused, or otherwise unavailable records must not be exposed as public listings.

### Listing cards and details
Cards present the main discovery information:
- Listing type.
- Locality.
- Monthly rent.
- Cover image.

The detail experience can include:
- Deposit.
- Occupancy or bedroom count, depending on category.
- Meals.
- Furnishing.
- Amenities.
- Rules.
- Availability information.
- Last update.

The prototype uses illustrative photos and synthetic data. Images do not prove the actual condition or identity of a property.

### Static hosting behavior
GitHub Pages cannot render Next.js server routes or perform server-side data access. Four sample listing detail pages are pre-generated. The generic `/listings/view?id=...` route supports locally created records within the same browser session/storage context; it does not create a separate crawlable static page for each new listing.

### Commercial directory
Commercial/shop rentals are kept separate from residential listings. The dedicated route is `/shops`. The owner listing wizard can be opened in shop mode using `/owner/listings/new?type=Shop`.

---

## 7. Owner workflow details

The owner experience includes:
- Dashboard overview and listing summary cards.
- Listing list and status indicators.
- Nine-step residential/commercial listing wizard (as documented in implementation status).
- Draft creation and local draft persistence.
- Listing preview.
- Permission/authorization attestation before submission.
- Mock submission to moderation.
- Edit/revision flow.
- Pause / mark unavailable.
- Enquiry inbox for the owner's listings.
- One-time owner response in the demo enquiry journey.

### Listing lifecycle represented in the prototype

```text
Draft
  -> Pending review
      -> Approved / Published
      -> Rejected
          -> Owner revises and resubmits
Published
  -> Owner proposes a new revision
      -> Existing approved version remains visible while revision is pending
      -> New revision approved: new version becomes public
      -> New revision rejected: previous approved version remains public
Published
  -> Paused / Hidden
      -> Must be resubmitted for moderation before becoming public again
```

The revision behavior is important: a proposed edit must not silently replace the last approved public version before moderation. Rejection must preserve the prior approved version. Paused/hidden listings cannot be made public again merely by toggling a local status; they require review again.

These are client-side prototype state rules. They must be enforced transactionally on the backend before real use.

---

## 8. Student enquiry and reporting workflows

### Student demo session
The sign-in interface provides an explicitly labelled local-only student/seller demo session. It is a browser convenience for testing the prototype and is not real authentication.

### Enquiry journey
1. Student opens an approved listing.
2. Student starts an enquiry.
3. Enquiry is stored in browser-local demo state.
4. Owner sees the enquiry in the owner inbox.
5. Owner sends the single demo response.
6. Student opens enquiry history/detail and reads the response.
7. Student can close the enquiry in the demo; the owner-side reply action is then disabled.

The generic query-string detail routes support newly created browser-local enquiries where a static build cannot pre-render arbitrary IDs.

### Reporting
- Student-only demo reporting is represented.
- Reports enter the moderator queue in local browser state.
- Moderator can resolve a report.
- Report resolution is reflected in the demo activity state.

Real report identity privacy, server-side staff access, durable audit records, and abuse controls are not implemented.

---

## 9. Moderation, audit, and privileged access

### Moderation capabilities represented
- Pending listing review queue.
- Listing detail review.
- Approve.
- Reject with a reason.
- Hide.
- Reports queue and report resolution.
- Local audit-history view.

### Admin security policy
The admin dashboard and admin sign-in remain disabled in the current feature branch. There is no public admin registration route, no browser-local admin role, and no public admin bypass.

A future admin identity must be provisioned directly in a backend-managed staff membership system. Every admin page and API must validate a server-side authenticated session and active staff membership. Public student/owner registration must never create or modify admin privileges.

### Important historical note
Earlier repository history contains temporary admin demo work and a later re-enable commit. The final frontend completion branch deliberately restores the safer boundary: admin routes are disabled until backend authentication, staff provisioning, server authorization, persistent storage and audit logging are implemented. Do not revive the temporary browser-local admin console for public use.

---

## 10. Browser state, synthetic data, and privacy boundary

Current prototype data includes synthetic:
- Listings.
- Owners.
- Students.
- Enquiries.
- Replies.
- Reports.
- Moderation activity.

Demo state is stored in the current browser (including browser-local storage). It is not synchronized across browsers, devices, or visitors. Clearing browser storage can remove the demo state.

**Never enter real credentials, real personal information, actual tenant details, or real property-owner data into the prototype.** Browser-local state is not a privacy/security boundary.

The prototype does not provide:
- Server-validated identity.
- Database-backed role checks.
- Cross-account access protection.
- Durable audit history.
- Real-time availability.
- Actual enquiry delivery.
- Real photo upload authorization or private media delivery.

---

## 11. Complete implementation history (Git chronology)

The following is the complete commit timeline present in the repository at the time this document was written. The descriptions below are based on the recorded commit subjects and the current repository state; the commit titles are retained verbatim.

| Date | Commit | Recorded change |
|---|---|---|
| 15 Dec 2026 | `d7aaa9b` | Build Room Point discovery prototype and Pages deployment |
| 15 Dec 2026 | `c61fe97` | Build Explore Listings filters and URL state |
| 18 Dec 2026 | `a72a271` | Rebrand frontend as Roommx and prepare Vercel deployment |
| 18 Dec 2026 | `18d297e` | Publish Roommx branding through GitHub Pages |
| 18 Dec 2026 | `e989218` | Complete listing details and informational pages |
| 18 Dec 2026 | `4d4ac2a` | Complete Room Point informational pages |
| 18 Dec 2026 | `2e573be` | Add owner dashboard overview prototype |
| 18 Dec 2026 | `50c961c` | Build owner listing and enquiry workflows |
| 18 Dec 2026 | `d7e1046` | Balance owner dashboard listing summary cards |
| 18 Dec 2026 | `18e50a3` | Build moderator and student dashboard prototypes |
| 18 Dec 2026 | `634435c` | Restrict public listing pages to approved fixtures |
| 18 Dec 2026 | `a75550a` | Complete authentication interface prototype |
| 18 Dec 2026 | `fadb794` | Add admin console and commercial shop rentals |
| 18 Dec 2026 | `1bcbba0` | Add role-based account entry and disable public admin demo |
| 18 Dec 2026 | `172a1b8` | Grant Pages deployment artifact read permission |
| 19 Dec 2026 | `5902de5` | Re-enable temporary admin demo dashboard |
| 19 Dec 2026 | `e26915c` | Remove default logo mark when custom site name is set |
| 19 Dec 2026 | `8edad8f` | Complete Room Point frontend prototype flows and QA |

### Interpretation of the overall build sequence

1. **Discovery foundation:** Initial Room Point browse experience and GitHub Pages deployment were established.
2. **Search usability:** Browse filters and URL-persisted filter/search state were added.
3. **Brand and hosting exploration:** Roommx rebrand and Vercel preparation were recorded, followed by publishing branding through Pages. The current repository remains configured for GitHub Pages static deployment.
4. **Public content completion:** Listing details, About and Contact pages were completed.
5. **Owner workflows:** Owner dashboard, listing management and enquiry workflows were introduced and refined.
6. **Student and moderator surfaces:** Student and moderation dashboard prototypes were added.
7. **Public visibility restriction:** Public listing pages were restricted to approved fixtures.
8. **Account interfaces:** Student/owner authentication interface previews were added.
9. **Commercial and admin surfaces:** Commercial shop rentals and temporary admin console work appeared in history. Role-based entry and admin restrictions were then added; a temporary admin demo was later re-enabled in history.
10. **Final safety and frontend closeout:** The latest commit completes local demo journeys, adds generic query-string detail routes, adds Playwright coverage, hardens CI/Pages workflow sequencing, documents implementation status, and disables browser-local admin access pending real backend authorization.

### Latest commit details — `8edad8f`

Commit subject: **Complete Room Point frontend prototype flows and QA**

Files changed (25 files; 752 insertions and 56 deletions):

| File | Recorded purpose of latest change |
|---|---|
| `.github/workflows/ci.yml` | Update CI to include browser acceptance checks and required setup |
| `.github/workflows/deploy-pages.yml` | Gate Pages deployment on successful CI and build the exact CI-tested commit |
| `README.md` | Document current frontend surfaces, limitations, stack, run commands and admin boundary |
| `app/(auth)/auth-form.tsx` | Add/adjust explicitly local-only demo session behavior |
| `app/(auth)/auth.module.css` | Small auth UI style adjustment |
| `app/(owner)/owner/enquiries/view/page.tsx` | New generic owner enquiry detail route |
| `app/(owner)/owner/owner-workflows.tsx` | Connect owner enquiry/listing workflows to the generic local detail behavior |
| `app/(owner)/owner/page.tsx` | Adjust owner dashboard workflow/navigation |
| `app/(public)/listings/[slug]/page.tsx` | Connect sample listing detail behavior to visibility rules |
| `app/(public)/listings/page.tsx` | Update browse flow, filters/navigation and local listing behavior |
| `app/(public)/listings/view/listing-view.tsx` | New generic client-side detail view for local listing records |
| `app/(public)/listings/view/page.tsx` | New generic query-string listing detail route |
| `app/(public)/listings/visibility-guard.tsx` | Tighten listing visibility behavior |
| `app/(staff)/admin/admin-portal.tsx` | Remove/disable browser-local admin access behavior |
| `app/(staff)/admin/page.tsx` | Keep admin route disabled pending backend authorization |
| `app/(staff)/moderation/listings/review/page.tsx` | New generic listing review route for local demo records |
| `app/(staff)/moderation/moderation-workflows.tsx` | Connect moderation workflows to generic detail routes and state transitions |
| `app/(student)/student/enquiries/view/page.tsx` | New generic student enquiry detail route |
| `app/(student)/student/enquiry-composer.tsx` | New enquiry composer / local demo enquiry creation UI |
| `app/(student)/student/student-workflows.tsx` | Connect student enquiry and reporting workflows |
| `docs/implementation-status.md` | Add verified prototype status, QA summary and full-stack remaining work |
| `package-lock.json` | Lock dependency/script changes |
| `package.json` | Add Playwright test dependency and `test:e2e` script |
| `playwright.config.ts` | Configure Playwright Chromium browser acceptance |
| `tests/e2e/room-point.spec.ts` | Add 43 browser acceptance checks covering key routes and journeys |

The latest feature commit was created on branch `feature/room-point-page-completion` and pushed to origin. The working tree was reported clean after the push. The PR was verified as OPEN and not merged.

---

## 12. Latest frontend completion work — detailed behavior changes

The final completion pass focused on closing gaps between isolated dashboard screens and the end-to-end prototype journey.

### 12.1 Generic detail routes
Static hosting cannot pre-generate a page for every arbitrary listing/enquiry ID created by browser-local demo actions. Generic query-string detail routes were added for:
- Public listing detail.
- Owner enquiry detail.
- Student enquiry detail.
- Moderator listing review.

Navigation from the relevant dashboard/workflow now points to these generic routes where local records need to be opened.

### 12.2 Student enquiry creation
A dedicated enquiry composer was added. It enables the student demo journey to create a local enquiry against a visible listing and then view the enquiry in the student area.

### 12.3 Owner response journey
The owner demo workflow supports reading an enquiry for an owned listing and submitting a one-time response. The student can then view the response in their enquiry history/detail screen.

### 12.4 Reporting and moderator resolution
Student demo users can report a listing. The report appears in the moderator's local queue and can be resolved. This is simulated browser state, not a durable server report.

### 12.5 Owner-created listing discovery
An owner-created residential listing can be submitted through the local wizard, approved through the local moderator workflow, and discovered in residential browse within the same browser. Shop records remain in the separate commercial directory.

### 12.6 Revision safety
A published listing's already-approved version remains visible while an owner revision is pending. If the proposed revision is rejected, the prior approved version remains visible. A paused/hidden listing must go through review before being public again.

### 12.7 Admin access boundary
The final feature branch keeps admin routes disabled. No public admin signup, local admin role, or browser-only admin bypass is permitted.

### 12.8 CI and deployment sequencing
The frontend completion **feature branch** adds lint, type-check, production build and Playwright browser acceptance to CI. It also changes the Pages workflow to wait for successful CI and check out the exact tested SHA. These workflow changes are part of PR #1 and are not active on `main` until merged. The currently deployed `main` branch still has the earlier CI and Pages workflow configuration; see Section 21.5.

---

## 13. Automated tests and quality gates

### Recorded local checks
The project implementation status records:
- ESLint: pass.
- TypeScript: pass.
- Production Next.js build: pass.
- Playwright browser acceptance: 43 tests.
- GitHub Pages static export: required route files verified.
- Feature-branch Pages workflow: configured to gate deployment on successful CI and use the exact tested commit. This configuration is not yet active on `main` because PR #1 remains open.

### Browser acceptance coverage recorded
The test file includes route rendering checks and named journeys for:
- Residential browse only exposing approved listings and category filters.
- Admin routes not exposing the browser-local admin dashboard.
- Owner listing → moderation → public discovery → student enquiry → owner reply.
- Shop listings staying separate from residential discovery.
- Student report entering moderator queue and being resolved.
- Public pages fitting a narrow mobile viewport.
- Published listing revision staying live on old approved version until new revision approval.
- Rejected revision preserving the previous approved listing.
- Paused listing requiring review before public again.

The test file also performs route-render smoke checks across the route inventory. The implementation-status file records 43 tests total.

### GitHub CI run
The latest branch CI run was checked and passed:
- Workflow job: `Lint, type-check, build and browser acceptance`.
- Run ID: `50372152471`.
- Job ID: `155401601959`.
- Recorded result: pass.
- Recorded duration: 1m12s.

The CI run's steps included dependency installation, lint, type-check, production Next.js build, Chromium installation and browser acceptance.

### What passing these tests means
It demonstrates that the current tested prototype code passes its configured static checks/build and browser acceptance scenarios. It does not demonstrate database/RLS security, real authentication, real media authorization, production load, or a security review.

---

## 14. GitHub Actions and Pages deployment

### CI workflow
File: `.github/workflows/ci.yml`

**Feature-branch configuration** (the version included in PR #1):
- Triggers on pull requests targeting `main`, pushes to `main`, and manual workflow dispatch.
- Checks out source, sets up Node.js 24 and npm 11.6.0, installs with `npm ci`, runs ESLint, TypeScript type-check, a production Next.js build, installs Chromium and runs `npm run test:e2e`.

**Current main-branch configuration at the time checked:**
- The GitHub workflow YAML queried on `main` runs lint, type-check and the production Next.js build.
- The main-branch version did not yet include the Playwright browser acceptance step.

### GitHub Pages workflow
File: `.github/workflows/deploy-pages.yml`

**Feature-branch configuration** (the version included in PR #1):
- Waits for completion of the `Room Point CI` workflow on `main`.
- Proceeds only if the upstream CI conclusion is success.
- Checks out `github.event.workflow_run.head_sha`, i.e. the exact CI-tested commit.
- Builds with `GITHUB_PAGES=true` and `NEXT_PUBLIC_BASE_PATH=/room-point`.
- Verifies required static route output files, uploads the static `out` artifact and deploys through GitHub Pages actions.

**Current main-branch configuration at the time checked:**
- The main-branch Pages workflow triggers on pushes to `main` and manual workflow dispatch.
- It builds the static Pages export and deploys it. The CI-success/exact-tested-SHA gate is a feature-branch change and is not active on `main` until PR #1 is merged.

### Current deployment caveat
The latest frontend completion changes are on the feature branch and the PR remains open. The last successful Pages deployment located was for main commit `e26915c`, not feature commit `8edad8f`. Therefore, do not assume the latest feature-branch code is already live at the public Pages URL. Merge and verify a new successful Pages deployment before treating the latest frontend changes as published.

---

## 15. Current Git and pull-request state

| Item | Value |
|---|---|
| Repository path | `C:\\PiJi` |
| Current branch | `feature/room-point-page-completion` |
| Current HEAD | `8edad8f` |
| Upstream tracking | `origin/feature/room-point-page-completion` |
| Working tree | Reported clean after push |
| Base branch | `main` |
| PR | #1 |
| PR URL | https://github.com/missingo01/room-point/pull/1 |
| PR state | OPEN |
| PR merge state at check | CLEAN |
| Merge performed | No |
| Production deployment from this feature branch | No |

Do not merge or deploy without the user's explicit instruction.

---

## 16. Original blueprint requirements that remain unimplemented

The uploaded `Room_Point_Prototype_Build_Blueprint.md` remains unchanged and is the full-stack product/architecture source of truth. Its proposed architecture is more extensive than the static frontend prototype.

The blueprint describes a Next.js modular monolith with server-side application services, Supabase Auth, PostgreSQL, RLS, private object storage, and GitHub Actions. Phase 0 froze the current deployment boundary as a static GitHub Pages export with an external Supabase Edge Function API; Vercel is not part of the selected v1 hosting model.

### Backend and identity
Still required:
- Real student and owner account creation/authentication.
- Server-validated sessions.
- Session lifecycle, sign-in, sign-out and recovery integration.
- Server-side profile and role resolution.
- Separately provisioned moderator/admin membership.
- Authorization checks on every protected page and API operation.
- No trust in user IDs or role fields submitted by the browser.

### Database and persistence
Still required:
- PostgreSQL schema and versioned migrations.
- Profiles, localities, listings, listing revisions, listing photos, enquiries, replies, reports and moderation events.
- Foreign keys, checks, indexes and unique constraints.
- RLS policies for anonymous, student, owner and staff roles.
- Cross-account denial tests.
- Transactional state transitions and concurrency checks.
- Durable enquiries, reports, moderation events and audit history.

### Listing and media backend
Still required:
- Server-owned listing/revision identity.
- Owner authorization on draft/edit/submit operations.
- Permission attestation validation.
- Immutable approved revisions.
- Transaction-safe approve/reject/hide/pause/reopen transitions.
- Private object storage.
- Upload authorization tied to an owner and revision.
- File type, byte size and image dimension validation.
- Image re-encoding and metadata stripping.
- Short-lived private photo access and orphan cleanup.

Blueprint media starting constraints include synthetic JPEG/PNG/WebP, a maximum of 5 files per revision and 5 MB per file; validate the complete source blueprint before implementing or changing those limits.

### Enquiries and reports backend
Still required:
- One active enquiry per student/listing enforced in the database.
- Idempotency keys and duplicate-submit protection at the server.
- Server-side owner-only reply authorization.
- Enquiry lifecycle and private participant access.
- Report submission rate limits.
- Moderator-only report resolution and durable audit events.
- Prevent hidden/paused listings from accepting new enquiries.

### Operations and production controls
Still required:
- Server-side rate limiting.
- Idempotency and concurrency controls.
- Operational telemetry without collecting message text or unnecessary PII.
- Backup and restore rehearsal.
- Migration/release controls.
- Rollback procedure.
- Privacy and retention policy.
- Incident runbooks and operational owner.
- Accessibility and load baselines on hosted preview.
- Security/privacy review before any real-user pilot.
- Moderator staffing and review of age/safety policy before accepting real students, especially minors.

### Architecture decision
GitHub Pages is static hosting and cannot host Next.js server route handlers. Phase 0 selected the static frontend plus separately hosted Supabase Edge Function API. The real-mode client adapter is present, while hosted deployment and environment configuration remain Phase 1 work.

Use the provisioned Supabase Free projects documented in the Phase 0 handoff. The repository contains the backend baseline; remote migration/function deployment and environment-key injection remain pending.

---

## 17. Known risks and do-not-assume list

- Do not call the product production-ready.
- Do not use real student, owner, property or identity data.
- Do not enter real credentials in the authentication interface.
- Do not treat browser-local demo session state as authentication.
- Do not treat localStorage as access control or privacy protection.
- Do not treat a local moderator dashboard as real staff authorization.
- Do not re-enable a public/browser-only admin console.
- Do not treat a moderation approval as ownership verification.
- Do not treat illustrative listing photos as proof of property condition.
- Do not assume locally created listings are visible to other browsers.
- Do not assume the feature branch is deployed to GitHub Pages while PR #1 is open.
- Do not assume the existence of README placeholders, `src/` feature folders, `supabase/`, or `app/api/v1/` means their full-stack implementation is complete.
- Do not add backend secrets to Git, client-side variables, workflow logs, or public artifacts.

---

## 18. Recommended next steps

These steps are for planning; no additional implementation or deployment is authorized by this document.

1. Review PR #1 and its passing CI result.
2. Decide whether to merge the frontend prototype branch into `main`.
3. After merge, verify the main-branch CI and Pages deployment before treating the updated site as published.
4. Lock the architecture decision: static frontend plus separately hosted API, or server-capable Next.js hosting.
5. Select/provision the backend provider and authentication approach.
6. Record the selected demo campus/locality, fixture set, hosting choice, moderator sign-off owner, Node/package manager conventions.
7. Implement backend chunks in the original blueprint's order: foundation, accounts/authorization, owner listings/media, moderation/publication, student discovery, enquiries/replies, reporting/operations, integrated demo.
8. Add database/RLS/API integration tests before onboarding any real users.
9. Conduct privacy, security, age/safety and operational readiness review before a pilot.

---

## 19. Source-of-truth files

Keep these files aligned when future work changes the product:

| File | Responsibility |
|---|---|
| `Room_Point_Prototype_Build_Blueprint.md` | Original full-stack product and architecture blueprint; preserve unchanged unless explicitly instructed |
| `README.md` | Current developer-facing overview, setup, scope and safety limitations |
| `docs/implementation-status.md` | Verified implementation status and what is not complete |
| `docs/roadmap.md` | Sequential implementation chunks and exit conditions |
| `docs/architecture/system-overview.md` | Intended system shape and trust boundaries |
| `docs/architecture/repository-map.md` | Intended source layout |
| `docs/architecture/feature-boundaries.md` | Ownership of feature-specific business rules |
| `docs/architecture/decisions-to-lock.md` | Decisions required before backend work |
| `app/**/README.md` | Route/surface-specific implementation notes |
| `src/**/README.md` | Planned backend feature boundaries and responsibilities |
| `tests/README.md` | Intended test layers and required core journey |
| `.github/workflows/ci.yml` | Pull request/main validation pipeline |
| `.github/workflows/deploy-pages.yml` | Static Pages build/deployment gate |
| `playwright.config.ts` | Browser test runtime and server configuration |
| `tests/e2e/room-point.spec.ts` | Current browser acceptance coverage |

---

## 20. Final handoff statement

As of 19 December 2026, the Room Point frontend prototype work is recorded as complete for the agreed static/demo scope on commit `8edad8f`, branch `feature/room-point-page-completion`. The latest feature-branch CI passed, and PR #1 is open and unmerged. The working frontend simulates the primary visitor/student/owner/moderator journeys using synthetic browser-local state.

The original full-stack blueprint remains the source of truth for the production implementation. Real authentication, server-side authorization, PostgreSQL/RLS, persistent APIs, private media, durable audit/report/enquiry storage, operational safeguards and production readiness remain outstanding. This prototype is not authorization to onboard real users or launch a live rental marketplace.


---

# 21. Verified endpoint, hosting, repository and connection registry

> This section is the operational reference for developers, maintainers and future agents. Values below were checked against the local repository and GitHub on 19 December 2026. Re-check GitHub settings and deployment runs before relying on them later.

## 21.1 GitHub repository identity

| Property | Verified value |
|---|---|
| Repository | `missingo01/room-point` |
| Repository URL | https://github.com/missingo01/room-point |
| Visibility | Public |
| Default branch | `main` |
| Local repository path | `C:\\PiJi` |
| Git remote name | `origin` |
| Fetch URL | `https://github.com/missingo01/room-point.git` |
| Push URL | `https://github.com/missingo01/room-point.git` |
| SSH remote equivalent | `git@github.com:missingo01/room-point.git` |
| GitHub Pages URL | https://missingo01.github.io/room-point/ |
| GitHub Pages custom domain | None configured (`cname: null`) |
| GitHub Pages HTTPS | Enforced |
| GitHub Pages build type | GitHub Actions workflow |
| GitHub Pages source | `main` branch, repository root in Pages settings; actual artifact is produced by workflow |
| Last verified feature branch | `feature/room-point-page-completion` |
| Latest frontend completion commit | `8edad8f57ad25ad4b7c89eab5ab965c334145b89` |
| Pull request | #1, OPEN, base `main`, head `feature/room-point-page-completion` |

### Direct GitHub links

- Repository home: https://github.com/missingo01/room-point
- Code on main: https://github.com/missingo01/room-point/tree/main
- Code on frontend completion branch: https://github.com/missingo01/room-point/tree/feature/room-point-page-completion
- Branch list: https://github.com/missingo01/room-point/branches
- Commit history: https://github.com/missingo01/room-point/commits/main
- Latest frontend completion commit: https://github.com/missingo01/room-point/commit/8edad8f
- Pull request #1: https://github.com/missingo01/room-point/pull/1
- Pull request checks: https://github.com/missingo01/room-point/pull/1/checks
- GitHub Actions runs: https://github.com/missingo01/room-point/actions
- CI workflow runs: https://github.com/missingo01/room-point/actions/workflows/ci.yml
- Pages deployment workflow runs: https://github.com/missingo01/room-point/actions/workflows/deploy-pages.yml
- Pages settings: https://github.com/missingo01/room-point/settings/pages
- Repository settings: https://github.com/missingo01/room-point/settings

### Git clone and connection

Clone with HTTPS:

```bash
git clone https://github.com/missingo01/room-point.git
cd room-point
```

Or use SSH if the developer has already configured an SSH key with GitHub:

```bash
git clone git@github.com:missingo01/room-point.git
cd room-point
```

The local checkout already uses the HTTPS `origin` remote. Check it with:

```bash
git remote -v
git status --short --branch
git branch -avv
```

Fetch and inspect remote updates:

```bash
git fetch origin
git branch -avv
git log --oneline --decorate --graph --all -20
```

The repository is public, so cloning and fetching public source do not require a write token. Pushing, opening PRs or changing repository settings requires an authenticated GitHub account with sufficient permissions. Do not place personal access tokens in remote URLs, source files, Markdown documentation, shell history or CI logs.

### Current branch / PR connection

The latest frontend work is on:

```text
feature/room-point-page-completion
8edad8f Complete Room Point frontend prototype flows and QA
origin/feature/room-point-page-completion
```

It is not merged. To inspect the PR:

```bash
gh pr view 1 --repo missingo01/room-point
gh pr checks 1 --repo missingo01/room-point
```

Do not merge this PR without explicit project-owner approval.

---

## 21.2 Public website / hosting endpoints

### Production Pages origin

```text
https://missingo01.github.io/room-point/
```

The project is hosted as a GitHub Pages project site. The required base path is `/room-point`, not the domain root.

| Environment | URL | Purpose |
|---|---|---|
| Public GitHub Pages site | https://missingo01.github.io/room-point/ | Current public static site |
| Local Next.js development | http://localhost:3000 | Developer preview |
| Playwright test server | http://127.0.0.1:3100 | Local automated browser test target |
| GitHub repository | https://github.com/missingo01/room-point | Source repository |
| GitHub Actions | https://github.com/missingo01/room-point/actions | CI and deployment history |

### Public website page URLs

The production URLs below are the GitHub Pages base URL followed by the route. For query-string routes, preserve the query parameter.

| Page / frontend endpoint | Production URL |
|---|---|
| Home | https://missingo01.github.io/room-point/ |
| Residential discovery | https://missingo01.github.io/room-point/listings/ |
| Sunrise Girls PG sample detail | https://missingo01.github.io/room-point/listings/sunrise-girls-pg-shastri-nagar/ |
| Bright private room sample detail | https://missingo01.github.io/room-point/listings/bright-private-room-pallavpuram/ |
| 2 BHK Modipuram sample detail | https://missingo01.github.io/room-point/listings/two-bedroom-flat-modipuram/ |
| Green View PG sample detail | https://missingo01.github.io/room-point/listings/green-view-pg-modipuram/ |
| Generic listing detail | https://missingo01.github.io/room-point/listings/view/?id=LISTING_ID |
| Commercial shops | https://missingo01.github.io/room-point/shops/ |
| About | https://missingo01.github.io/room-point/about/ |
| Contact | https://missingo01.github.io/room-point/contact/ |
| Account entry | https://missingo01.github.io/room-point/account/ |
| Sign in | https://missingo01.github.io/room-point/sign-in/ |
| Student registration | https://missingo01.github.io/room-point/register/student/ |
| Owner registration | https://missingo01.github.io/room-point/register/owner/ |
| Forgot password preview | https://missingo01.github.io/room-point/forgot-password/ |
| Reset password preview | https://missingo01.github.io/room-point/reset-password/ |
| Student dashboard | https://missingo01.github.io/room-point/student/ |
| Student enquiries | https://missingo01.github.io/room-point/student/enquiries/ |
| Student enquiry detail template | https://missingo01.github.io/room-point/student/enquiries/ENQUIRY_ID/ |
| Student generic enquiry detail | https://missingo01.github.io/room-point/student/enquiries/view/?id=ENQUIRY_ID |
| Owner dashboard | https://missingo01.github.io/room-point/owner/ |
| Owner listings | https://missingo01.github.io/room-point/owner/listings/ |
| New owner listing | https://missingo01.github.io/room-point/owner/listings/new/ |
| New shop listing | https://missingo01.github.io/room-point/owner/listings/new/?type=Shop |
| Owner listing preview | https://missingo01.github.io/room-point/owner/listings/preview/ |
| Owner listing edit template | https://missingo01.github.io/room-point/owner/listings/LISTING_ID/edit/ |
| Owner enquiries | https://missingo01.github.io/room-point/owner/enquiries/ |
| Owner enquiry detail template | https://missingo01.github.io/room-point/owner/enquiries/ENQUIRY_ID/ |
| Owner generic enquiry detail | https://missingo01.github.io/room-point/owner/enquiries/view/?id=ENQUIRY_ID |
| Moderator overview | https://missingo01.github.io/room-point/moderation/ |
| Moderator listing queue | https://missingo01.github.io/room-point/moderation/listings/ |
| Moderator listing detail template | https://missingo01.github.io/room-point/moderation/listings/LISTING_ID/ |
| Moderator listing review | https://missingo01.github.io/room-point/moderation/listings/review/?id=LISTING_ID |
| Moderator reports | https://missingo01.github.io/room-point/moderation/reports/ |
| Moderator report detail template | https://missingo01.github.io/room-point/moderation/reports/REPORT_ID/ |
| Moderator report review | https://missingo01.github.io/room-point/moderation/reports/review/?id=REPORT_ID |
| Moderator audit history | https://missingo01.github.io/room-point/moderation/audit/ |
| Admin sign-in placeholder/disabled route | https://missingo01.github.io/room-point/admin/sign-in/ |
| Admin placeholder/disabled route | https://missingo01.github.io/room-point/admin/ |

**Route note:** `LISTING_ID`, `ENQUIRY_ID` and `REPORT_ID` are explanatory placeholders, not real IDs. Replace them with IDs created in the same browser's local demo state. Query-string routes are client-side prototype routes; they do not represent a server data API. Dynamic sample listing detail pages are pre-generated for the known fixtures.

**Access note:** The presence of a student, owner or moderator URL does not imply secure role-based access. The static prototype has no server identity boundary. Admin routes are deliberately disabled.

---

## 21.3 Backend/API endpoint inventory — current implementation

This section is deliberately explicit because a frontend route is not the same thing as an HTTP API endpoint.

### Implemented API endpoints

**None.** A source scan of `C:\\PiJi\\app\\api` found only:

```text
app/api/v1/README.md
```

No Next.js `route.ts` API handler files were present in the checked repository. There is no implemented REST/JSON backend endpoint, GraphQL endpoint, webhook endpoint, authentication callback endpoint, or database RPC endpoint in the current frontend prototype.

### Reserved API namespace

```text
/api/v1
```

The directory is reserved for future versioned JSON endpoints. Its README describes intended safeguards; it does not implement those endpoints.

Do not invent or call paths such as `/api/v1/auth`, `/api/v1/listings`, `/api/v1/enquiries` or `/api/v1/moderation` as though they already exist. They are possible future API resource names only, not active endpoints.

### Current data connections

| System | Current connection state | Notes |
|---|---|---|
| GitHub repository | Connected through Git remote `origin` | HTTPS fetch/push URL is configured |
| GitHub Actions | Active | CI and Pages workflows are present |
| GitHub Pages | Configured and public | Static export, HTTPS enforced |
| Supabase Auth | Free projects provisioned; frontend keys not committed | Configure Auth providers and environment keys per environment |
| Supabase PostgreSQL | Free projects provisioned; migration pending remote application | Apply repository migration and policy tests |
| Supabase Storage | Private bucket/policies defined in repository | Apply migration and verify signed media |
| Vercel | Not verified/configured as active hosting | Architecture docs describe it as a proposed server-capable target; current live hosting is Pages |
| External email provider | Not configured | Password recovery and enquiry notification delivery are not implemented |
| Payment provider | Not configured | Payments/subscriptions are outside the current prototype |

### What the current browser workflows call

Student, owner and moderator demo actions update synthetic/browser-local state. They do not issue authenticated requests to a shared backend. A new browser/device will not automatically see the data created in another browser.

---

## 21.4 Environment variables and connection configuration

The current `.env.example` intentionally contains placeholders only; project URLs are recorded in the Phase 0 hosted-state verification and no publishable or secret key is committed.

| Variable | Intended use | Current value/status |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Public application origin | Example default: `http://localhost:3000` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Intentionally blank in committed example; inject per environment in Phase 1 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable client key | Intentionally blank in committed example; inject per environment in Phase 1 |
| `TEST_DATABASE_URL` | Disposable test database connection | Intentionally blank; protected test environment value |
| `SUPABASE_PRIVATE_PHOTO_BUCKET` | Private listing-photo bucket name | Intentionally blank in committed example; migration default is `listing-media` |
| `PHOTO_MAX_FILES_PER_REVISION` | Planned upload count limit | Placeholder: `5` |
| `PHOTO_MAX_FILE_SIZE_BYTES` | Planned per-file byte limit | Placeholder: `5242880` (5 MiB) |
| `SUPABASE_DB_URL` | Protected migration connection | Intentionally blank; protected migration environment value |

### Environment setup

For local frontend-only development:

```powershell
Copy-Item .env.example .env.local
```

Only set `NEXT_PUBLIC_APP_URL=http://localhost:3000` if the local app needs it. The current frontend demo does not require a Supabase project.

Do not invent Supabase project URLs or keys. The Free staging and production projects are provisioned; when each environment is configured:
- Set the project URL and publishable key using the hosting provider's environment-variable interface.
- Keep database/migration credentials server-side and in protected migration environments only.
- Never expose service-role keys or database passwords through `NEXT_PUBLIC_*` variables.
- Never commit `.env.local`, real keys, tokens, or passwords.

### GitHub Pages build variables

The Pages workflow builds with:

```text
GITHUB_PAGES=true
NEXT_PUBLIC_BASE_PATH=/room-point
```

The Next.js configuration uses:
- `output: "export"`
- `basePath: "/room-point"`
- `trailingSlash: true`
- `images.unoptimized: true`

These settings apply to the GitHub Pages static build. The ordinary Next.js build is kept as a standard runtime build for future server-capable hosting.

---

## 21.5 GitHub Actions and deployment connection details

### Workflow files in the frontend completion branch

| Workflow | Repository file | Purpose |
|---|---|---|
| Room Point CI | `.github/workflows/ci.yml` | Lint, type-check, production build and (on the frontend completion branch) Playwright browser acceptance |
| Deploy GitHub Pages | `.github/workflows/deploy-pages.yml` | Static export and GitHub Pages deployment |

Direct source links on the feature branch:

- [CI workflow file](https://github.com/missingo01/room-point/blob/feature/room-point-page-completion/.github/workflows/ci.yml)
- [Pages deployment workflow file](https://github.com/missingo01/room-point/blob/feature/room-point-page-completion/.github/workflows/deploy-pages.yml)

### Verified latest frontend CI run

- Workflow: Room Point CI.
- Run: https://github.com/missingo01/room-point/actions/runs/50372152471
- Branch: `feature/room-point-page-completion`.
- Commit: `8edad8f57ad25ad4b7c89eab5ab965c334145b89`.
- Result: success.
- Job: Lint, type-check, build and browser acceptance.
- Browser acceptance step was included in this feature-branch workflow.

### Verified latest successful Pages deployment run on main at the time checked

- Run: https://github.com/missingo01/room-point/actions/runs/50363345975
- Workflow: Deploy GitHub Pages.
- Branch: `main`.
- Commit: `e26915c7f27a48b83d425e9797ba083fde879f96`.
- Result: success.

### Important distinction: deployed main vs unmerged feature branch

The GitHub Pages settings and Actions history were checked separately from the local feature branch.

At the time of verification:
- GitHub Pages was configured for the `main` branch.
- The most recent successful Pages deployment found was for main commit `e26915c`.
- Frontend completion commit `8edad8f` was on the open feature branch, not merged.
- Therefore, do not assume the public website contains every change from `8edad8f` until PR #1 is merged and a new successful Pages deployment is recorded.

There is also a workflow-version difference to preserve accurately:
- The **feature branch** contains the newer CI/browser-test and CI-success-gated Pages workflow changes.
- GitHub's workflow YAML queried on the **current main branch** still showed the earlier CI (lint/type-check/build) and Pages workflow (push to main/manual dispatch).
- The feature-branch workflow changes are not active on main until merged.
- Do not describe the newer workflow gate as already active on main before that merge.

### Deployment verification commands

```bash
gh run list --repo missingo01/room-point --limit 20
gh run view 50372152471 --repo missingo01/room-point
gh run view 50363345975 --repo missingo01/room-point
gh pr view 1 --repo missingo01/room-point
gh pr checks 1 --repo missingo01/room-point
```

---

## 21.6 Runtime and route behavior notes

- Local Next.js development uses port 3000 by default.
- Playwright starts a production Next.js server at `http://127.0.0.1:3100`.
- The GitHub Pages production base path is `/room-point`.
- Use trailing-slash public URLs on Pages because `trailingSlash: true` is enabled for the static export.
- Preserve the `/room-point` prefix for all deployed app links and static assets.
- Do not hard-code root-domain links that omit the project base path.
- The generic query-string detail routes require the browser-local record to exist in the same browser storage context.
- There is no server-side session cookie, OAuth callback, API bearer-token flow or database connection to document as active.

---

## 21.7 External links and operational shortcuts

| Resource | Link |
|---|---|
| Live static website | https://missingo01.github.io/room-point/ |
| GitHub repository | https://github.com/missingo01/room-point |
| Open frontend PR | https://github.com/missingo01/room-point/pull/1 |
| Latest feature-branch CI | https://github.com/missingo01/room-point/actions/runs/50372152471 |
| Latest successful main Pages deployment checked | https://github.com/missingo01/room-point/actions/runs/50363345975 |
| All Actions | https://github.com/missingo01/room-point/actions |
| Pages settings | https://github.com/missingo01/room-point/settings/pages |
| Branches | https://github.com/missingo01/room-point/branches |
| Commit history | https://github.com/missingo01/room-point/commits/main |

**Security reminder:** This document intentionally records public repository and hosting URLs, local development addresses, and environment-variable names. It must never contain private GitHub tokens, SSH private keys, Supabase service-role keys, database passwords, personal credentials, or other secrets.
