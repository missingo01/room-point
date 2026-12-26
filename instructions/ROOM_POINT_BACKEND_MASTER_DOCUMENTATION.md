# Room Point Backend — Complete Technical Architecture, API, Data, Security & Delivery Master Documentation

**Document type:** Backend architecture specification, implementation handoff, API contract plan, database design, security model, testing strategy and operational runbook  
**Product:** Room Point  
**Repository:** C:/PiJi  
**GitHub repository:** https://github.com/missingo01/room-point  
**Documentation date:** 23 December 2026  
**Current branch inspected:** feature/room-point-page-completion  
**Historical inspected commit:** 7bb54dcdcabf830f269e4ea58c5a96bc13a0f1a8  
**Companion document:** instructions/ROOM_POINT_FRONTEND_MASTER_DOCUMENTATION.md  
**Primary source specification:** uploaded Room_Point_Prototype_Build_Blueprint.md  
**Implementation status:** Phase 0 repository baseline implemented and Free Mumbai projects provisioned; remote migrations/functions are not deployed. This document is not evidence of a live backend or permission to onboard real users.

> **Superseded pre-provisioning statements:** Sections that say Supabase was unconfigured, that no migration files existed, or that shops were still an open backend-scope decision describe the earlier inspection at commit `7bb54dc`. They are superseded by [`ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`](ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md) and [`ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md`](ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md). The current decision is Supabase Free in Mumbai with shops included as a separate backend domain.

---

## Document control and how to read this specification

This file is the backend companion to the frontend master documentation. It is intended for the project owner, backend developers, database engineers, QA engineers, security reviewers, and future coding agents.

It deliberately separates four kinds of information:

1. **Verified current state** — facts checked against the repository on the documentation date.
2. **Blueprint requirement** — behavior and constraints stated in the uploaded Room Point build blueprint and repository architecture notes.
3. **Detailed implementation guidance** — elaboration of those requirements into a practical engineering plan. These details are recommendations, not proof that code or infrastructure exists.
4. **Decision required** — a choice that must be explicitly made before implementation; it must not be silently assumed by a developer or agent.

### Critical status statement

The current repository contains a completed static frontend prototype plus a backend implementation baseline: migration/RLS files, Edge Function source, private Storage rules, Auth/API client code, and policy-test scaffolding. The hosted projects exist, but the migration and Edge Functions have not been applied/deployed, so there is not yet a callable production backend.

The directories under src/features, src/server, src/shared, supabase, and tests describe intended boundaries. Their README files are design notes. The presence of these directories does not mean their business logic exists.

**Do not represent any endpoint in this document as callable today.** The endpoint catalogue is implemented in repository source but must be deployed and tested against staging before use.

### Source precedence

When specifications disagree, use this order and resolve the conflict explicitly:

1. Product owner-approved product decisions recorded in the repository.
2. The uploaded Room_Point_Prototype_Build_Blueprint.md for the initial backend scope.
3. Repository architecture and feature-boundary documents.
4. This document's detailed implementation guidance.
5. Existing frontend behavior, which may be a simulation and is not automatically a backend requirement.

Do not modify the original uploaded blueprint merely to make it match implementation. Record approved changes as new decisions and update this companion document.

---

# Part I — Product and system boundaries

## 1. Product definition

Room Point is a student-focused rental discovery marketplace prototype. The initial product is designed for students relocating for education and looking for accommodation around one selected campus area in one Uttar Pradesh city. The city and campus area should be configuration and seed data, not assumptions embedded throughout business logic.

The backend's principal responsibility is to support a trusted listing-publication and enquiry loop:

1. An owner creates and submits a listing.
2. A moderator reviews the submitted version.
3. An approved listing becomes visible in public discovery.
4. A student finds the listing and sends an enquiry.
5. The listing owner reads the enquiry and sends one response.
6. The student can read the response and close the enquiry.

The backend must ensure that this flow is persistent, multi-user, authorized, auditable, and safe against stale or concurrent actions. A frontend-only simulation is not sufficient.

## 2. Roles and capabilities

| Actor | Backend permissions and boundaries |
|---|---|
| Anonymous visitor | Read the public projection of currently published, available listings; use allowlisted filters; read public listing details. Cannot read drafts, pending submissions, private contact data, enquiries, reports, or staff data. |
| Student | All public visitor reads; create an enquiry against an eligible listing; read and close only their own enquiries; submit a listing report; cannot create listings, reply as an owner, or access staff tools. |
| Owner | Create and manage their own listings and revisions; upload photos for their own revisions; attest permission to advertise; submit for review; pause/unavailable their own listing; read enquiries for listings they own; submit the permitted owner response. Cannot approve their own listing or modify another owner's records. |
| Moderator / staff | Read the moderation queue, inspect submitted listing versions, approve/reject/hide listings with reasons, review and resolve reports, and inspect relevant audit history. Staff membership is provisioned separately and is never granted by a public registration form. |
| Administrator / privileged operator | Operationally manages staff membership and protected configuration through a controlled process. The blueprint does not define a public admin registration flow or a complete admin API. Do not invent a public admin surface. |

### Role assignment rules

- A submitted role field is untrusted input.
- The server derives the authenticated user ID from a validated session.
- A normal user profile may identify a student or owner account, but staff membership must be stored and managed separately.
- Staff privileges are assigned only by a protected administrative procedure or trusted operator action.
- Never let a browser choose its own role, owner ID, student ID, moderator ID, or staff status.
- Do not rely only on hidden buttons or frontend route guards.
- Enforce authorization in application services and database policies.
- Test direct HTTP calls and direct database access, not just the visible UI.

## 3. Listing categories and product scope

The original backend blueprint defines these residential categories:

- PG
- Private room
- Whole flat / apartment

The listing detail may include rent, deposit, occupancy or bedroom count where applicable, meals, furnishing, amenities, rules, availability metadata, and last-updated information.

The current frontend prototype contains a separate commercial shop directory. **The Phase 0 decision now includes shops in backend v1 as a separate domain.** Keep commercial shops separate from residential discovery, use `kind = shop` and `category = shop`, define shop-specific fields and moderation/projection rules, and never insert Shop into the residential category enum.

## 4. Explicit v1 exclusions

The source blueprint excludes:

- Real-time chat.
- Student or owner payments.
- Paid subscriptions.
- Applications or room booking.
- Visit scheduling.
- Rental agreements and OTP workflows.
- Saved lists and comparisons.
- A service marketplace.
- Reviews.
- Property-management functionality.
- GPS or radius-based search.
- Native mobile applications.
- External notifications.

Email is only a possible authentication-support channel if enabled in a later environment. External notification delivery is not a prerequisite. Do not add payment gateways, booking logic, subscription billing, chat infrastructure, or unrelated marketplace features to the initial backend.

## 5. Important trust and product claims

- “Approved for publication” means a moderator approved a listing for display. It does not mean property ownership, identity, rent, address, or property condition has been independently verified.
- The prototype should not collect exact home addresses, personal contact details, identity documents, or precise device location.
- Use synthetic data during development, preview, and initial acceptance.
- Do not use real students, owners, property records, or credentials in test fixtures.
- The backend must not expose a listing's draft or pending revision to public discovery.
- A hidden or paused listing must not accept new enquiries.
- Historical enquiries remain private to their participants and retain their own lifecycle.

---

# Part II — Verified implementation and infrastructure state

## 6. Current repository state

The following facts were checked in the local repository on 23 December 2026.

| Item | Verified state |
|---|---|
| Local repository | C:/PiJi |
| GitHub repository | https://github.com/missingo01/room-point |
| Branch | feature/room-point-page-completion |
| HEAD commit | 7bb54dcdcabf830f269e4ea58c5a96bc13a0f1a8 |
| Frontend pull request | https://github.com/missingo01/room-point/pull/1 — open and unmerged at last recorded check |
| Framework | Next.js App Router 16.5.1 |
| UI library | React 19.3.1 |
| Language | TypeScript 6.0.3 |
| Node engine | >=24 <25 |
| Package manager | npm 11.6.0 |
| Current public hosting | GitHub Pages static export |
| Static website | https://missingo01.github.io/room-point/ |
| Supabase Auth | Free staging and production projects provisioned; Auth configuration/keys not deployed to the frontend |
| Supabase PostgreSQL | Free staging and production projects provisioned; repository migration not yet applied remotely |
| Supabase Storage | Private Storage rules and bucket definition exist in the repository; remote bucket not yet applied |
| Vercel production hosting | Not verified/configured as active |
| External email service | Not configured |
| Payment service | Not configured |

The latest frontend feature branch still supports browser-local mock workflows, while the repository now also contains a real-mode Supabase Auth/API adapter. It is not yet a multi-user application backed by a deployed server because the hosted migration and Edge Functions remain pending.

## 7. API implementation audit

A source scan of app/api found only:

- app/api/v1/README.md

No Next.js route.ts or route.js handler files were found under app. The API README states that JSON endpoints are intended to live under /api/v1 and that mutations require validation, authorization, CSRF/origin protection where applicable, request limits, and safe error envelopes. It does not implement any API.

### Current deployed API status

**Callable backend endpoints: none yet.** The repository contains the Edge Function API source and the OpenAPI contract, but the function has not been deployed to either hosted project.

There is currently no verified callable:

- REST/JSON endpoint.
- GraphQL endpoint.
- Webhook endpoint.
- Authentication callback route.
- Database RPC endpoint.
- Persistent enquiry endpoint.
- Listing creation or moderation endpoint.
- File upload or signed-media endpoint.

Do not send requests to proposed paths and assume they work. They are design contracts only.

## 8. Current backend-oriented repository folders

The following folders and README placeholders were inspected:

| Path | Current observed content/status |
|---|---|
| src/features/auth/README.md | Describes intended identity, session, profile, role, and authorization ownership. |
| src/features/listings/README.md | Describes intended listing drafts, revisions, public projection, browse, and detail ownership. |
| src/features/enquiries/README.md | Describes intended enquiry lifecycle, student history, owner inbox/reply, idempotency, and one-active-enquiry invariant. |
| src/features/moderation/README.md | Describes intended review queue, decisions, reports, and append-only events. |
| src/features/media/README.md | Describes intended upload authorization, staging, validation, re-encoding, private delivery, and cleanup. |
| src/server/README.md | Describes intended server-only services, repositories, auth context, and telemetry. |
| src/shared/README.md | Describes intended shared schemas/contracts/UI primitives. |
| supabase/README.md | Workspace note; repository migration and policy-test files now exist, while hosted application remains pending. |
| supabase/migrations/ | Contains the Phase 0 repository migration; it has not yet been applied to hosted projects. |
| supabase/seed.sql | File exists; inspect before changing; no production seed data is implied. |
| supabase/tests/ | Contains the Phase 0 RLS/policy-test scaffold; it has not yet been run against a hosted database. |
| tests/unit/ | Directory exists; no unit test files were listed in the inspection. |
| tests/integration/ | Directory exists; no integration test files were listed in the inspection. |
| tests/e2e/room-point.spec.ts | Existing frontend Playwright acceptance suite. |
| app/api/v1/README.md | API namespace note only; no route handlers. |

The exact folder names are architectural scaffolding. Do not claim that their README descriptions are working code.

## 9. Current environment variable inventory

The root [`.env.example`](../.env.example) contains public frontend settings. The [Edge Function template](../supabase/functions/.env.example) contains local function settings. The [Stage 1.2 environment contract](ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md) lists the provider-injected runtime variables, protected operator credentials, and Pages artifact checks.

### Secret-handling rules

- NEXT_PUBLIC_ variables are browser-visible. Only put provider-designated publishable values there.
- Never put a Supabase service-role key, database password, migration password, signing secret, or private storage credential in a NEXT_PUBLIC_ variable.
- Do not commit .env.local, .env.production, private keys, tokens, or actual passwords.
- Use the hosting provider's encrypted environment-variable interface for deploy-time secrets.
- Keep migration credentials in a protected migration job, not in browser runtime configuration.
- Redact environment values from logs and diagnostics.
- Use separate credentials and projects for local, preview, and production environments.

---

# Part III — Recommended backend architecture

## 10. Architecture decision and target shape

The Phase 0 decision freezes the following architecture:

- Next.js App Router compiled as a static GitHub Pages export.
- TypeScript / JavaScript.
- Supabase Auth for identity.
- Supabase-managed PostgreSQL for relational data, policies, and transactions.
- Supabase private object storage for listing photos.
- GitHub Actions for CI and controlled release.
- Supabase Edge Functions as the external HTTPS API runtime.
- One repository and one modular monolith; do not split into microservices for v1.

Repository architecture notes describe the same boundary. The Free Mumbai projects are provisioned; provider limits and production suitability remain Phase 1 staging verification tasks.

### Target request/data flow

    Browser
      |
      | HTTPS, untrusted request data
      v
    GitHub Pages static frontend
      |
      +--> Supabase Auth HTTPS endpoints
      |
      +--> Supabase Edge Functions /functions/v1/api/v1/*
                    |
                    +--> Supabase PostgreSQL + RLS
                    |
                    +--> Supabase private Storage

    Supabase Auth --> server-validated identity/session
    GitHub Actions --> CI, migration/release gates
    Supabase project environments --> local, staging, production separation

### Required dependency direction

UI or HTTP adapter → application service → repository or approved database function → storage.

Rules:

- UI components do not query arbitrary tables directly.
- Route handlers remain thin transport adapters.
- Application services own use-case orchestration and authorization checks.
- Repositories own persistence queries and explicit projections.
- Approved database functions own narrowly scoped transactional operations where required.
- Features share stable contracts and validators, not each other's internal tables.
- A server-rendered page calls a shared server-side read service. It must not call its own HTTP endpoint over the network.
- Server-only modules must never be imported into client components.
- Provider credentials stay on the server.
- Do not introduce microservices, message brokers, distributed caches, or orchestration infrastructure without a documented need.

## 11. Hosting architecture decision: GitHub Pages is not the backend runtime

The current public site is a GitHub Pages static export. GitHub Pages serves static files; it does not execute Next.js Node route handlers or server-side application services.

The selected arrangement is the external-backend model: keep the frontend on GitHub Pages and expose the Supabase Edge Function API over HTTPS. The exact API origin, CORS allowlist, OAuth redirects, and environment mapping are frozen in the Phase 0 handoff. Applying those values to hosted projects and deploying the functions are Phase 1 execution tasks.

## 12. Application structure and module ownership

The intended repository layout is:

    app/
      (public)/
        listings/
          page.tsx
          [slug]/page.tsx
      (auth)/
        sign-in/page.tsx
      (student)/
        my/enquiries/page.tsx
      (owner)/
        owner/listings/
        owner/enquiries/
      (staff)/
        moderation/
      api/
        v1/
          ...

    src/
      features/
        auth/
        listings/
        enquiries/
        moderation/
        media/
      server/
        auth/
        repositories/
        services/
        telemetry/
      shared/
        schemas/
        contracts/
        ui/

    supabase/
      migrations/
      seed.sql
      tests/

    tests/
      unit/
      integration/
      e2e/

    .github/
      workflows/
        ci.yml
        deploy-preview.yml
        release.yml

    docs/
      architecture/
      runbooks/

### Feature responsibilities

**auth**
- Resolve a validated user session.
- Resolve the authenticated profile.
- Resolve owner/student capabilities.
- Resolve staff membership through a protected server-side query.
- Provide authorization helpers and session lifecycle integration.
- Never trust browser-supplied role or user IDs.

**listings**
- Create owner drafts and revisions.
- Validate listing fields and category-specific requirements.
- Manage listing version numbers.
- Enforce owner access.
- Submit a revision for moderation.
- Pause or mark unavailable through allowed transitions.
- Provide the public approved listing projection and browse queries.
- Ensure a published revision remains visible while a new revision is pending.
- Do not depend on enquiry or moderation internals.

**enquiries**
- Create a student enquiry for an eligible published listing.
- Enforce one active enquiry per student/listing.
- Enforce idempotency and duplicate-submit protection.
- Provide student history and owner inbox projections.
- Allow student closure.
- Allow one owner response under the specified lifecycle.
- Verify the current listing owner and participant access.

**moderation**
- Provide the staff review queue.
- Review listing revisions.
- Approve, reject, or hide with a reason.
- Resolve reports.
- Append moderation events.
- Check the expected version/state transactionally.
- Keep staff membership separate from public profiles.

**media**
- Authorize uploads against the authenticated owner and editable revision.
- Create bounded staging uploads.
- Validate file bytes, MIME signature, dimensions, and decode limits.
- Re-encode images and strip metadata.
- Move validated objects into private approved storage state.
- Issue short-lived access only after authorization.
- Clean abandoned staging objects and unreferenced media safely.

**server**
- Server-only application services.
- Auth context and session validation.
- Repositories and database adapters.
- Approved database function wrappers.
- Telemetry and safe structured logging.
- Provider client configuration.
- No browser imports.

**shared**
- Stable request/response contracts.
- Input schemas and validators.
- Shared domain enums and safe UI primitives.
- No direct exposure of database row structures as public API contracts.
- No arbitrary feature-specific business logic dumping ground.

---

# Part IV — Backend domain model and database design

## 13. Database-wide conventions

The blueprint requires:

- UUID identifiers.
- UTC timestamps.
- Checked enums.
- Server-side validation.
- Foreign keys.
- Integer paise for monetary values.
- Server-derived student and owner IDs.
- Separate staff membership.
- Immutable approved listing revisions.
- Unique revision versions.
- Database-enforced one-active-enquiry invariant.
- Append-only moderation history for ordinary application roles.

Detailed conventions:

1. Use UUID primary keys for entities exposed across requests.
2. Use timestamptz for event and lifecycle timestamps; write UTC.
3. Do not store local wall-clock timestamps without timezone.
4. Store INR values as integer paise. Never use floating point for rent/deposit arithmetic.
5. Validate positive/non-negative ranges and maximum business limits in the server schema and database constraints.
6. Use foreign keys for relationships and define deletion behavior deliberately.
7. Use explicit status enums or constrained text values with migrations. Avoid unbounded free-form status strings.
8. Add created_at and updated_at where mutable records require them.
9. Add submitted_at, approved_at, rejected_at, hidden_at, paused_at, or closed_at only where they have a clear lifecycle meaning.
10. Use server-side generated IDs and timestamps.
11. Treat a slug as a public locator, not an authorization secret.
12. Every list query needs a stable order and unique tie-breaker.
13. Use optimistic concurrency/version checks for mutable workflow state.
14. Never allow normal owner/student requests to mutate protected moderation fields.
15. Prefer soft lifecycle transitions and retained audit history over destructive deletes for operationally significant records.

## 14. Core entity catalogue

The source blueprint defines the following core relations. The detailed columns below are implementation guidance and should be finalized in migrations before use.

### 14.1 profiles

Purpose: one application profile linked to the authentication identity.

Core fields:
- id — UUID; primary key and same identity as the auth provider user ID.
- display_name — bounded display name.
- role — student or owner for normal application role.
- status — active, suspended, or disabled as explicitly approved.
- created_at.
- updated_at.

Invariants:
- Profile ID must equal the authenticated identity ID.
- A profile does not establish staff status.
- Profile role cannot be changed by arbitrary self-service payloads.
- Public listing queries must not join and expose private profile fields.
- A disabled/suspended profile must not perform restricted mutations.
- Account deletion/retention behavior must be defined before real-user onboarding.

### 14.2 staff_memberships

Purpose: separate, protected staff membership.

The blueprint says staff membership is separate from profiles and managed outside public forms. A dedicated relation is the recommended implementation.

Candidate fields:
- id.
- user_id referencing the auth identity/profile.
- staff_role or capability set, if multiple staff levels are explicitly required.
- status.
- granted_by.
- granted_at.
- revoked_by.
- revoked_at.
- reason or ticket reference where appropriate.

Invariants:
- No public signup or profile update can create a staff membership.
- Reads are restricted to trusted server-side authorization checks and authorized staff administration.
- Staff provisioning is performed through a protected operator workflow.
- Revocation takes effect on subsequent authorization checks.
- Avoid caching staff privileges for long periods.

### 14.3 localities

Purpose: controlled locality data for the initial selected campus/city area.

Core fields:
- id.
- city_slug.
- locality_slug.
- name.
- active.
- created_at.
- updated_at.

Invariants:
- Unique city/locality slug combination.
- Seed only the selected city/campus area initially.
- Locality choices are validated against active database records.
- City and locality are configuration data, not hard-coded in search logic.
- Do not collect precise device GPS or exact home addresses in this prototype.

### 14.4 listings

Purpose: stable listing identity and lifecycle container, independent from the revision's editable content.

Core fields:
- id.
- slug.
- owner_id.
- lifecycle status.
- published_revision_id (nullable until first approval).
- created_at.
- updated_at.
- paused_at / hidden_at as appropriate.
- optional deleted_at only if a retention policy requires it.

Invariants:
- owner_id is assigned from the authenticated server context.
- Normal owner UI cannot change owner_id.
- The stable listing row points to the currently published approved revision.
- A new pending revision does not replace the currently published revision.
- Public queries require an allowed lifecycle state and a published revision.
- A hidden or paused listing is excluded from public discovery and new enquiry creation.
- Slugs are unique and must not reveal private identifiers.
- Status transitions are performed only through authorized application services or narrow database functions.

### 14.5 listing_revisions

Purpose: immutable snapshots of listing content submitted for publication.

Core fields:
- id.
- listing_id.
- version.
- category: pg, room, apartment.
- locality_id.
- monthly_rent_paise.
- deposit_paise.
- details and bounded structured attributes.
- availability metadata.
- permission/authorization attestation and timestamp.
- review status.
- submitted_at.
- reviewed_at.
- reviewer_id.
- review_reason.
- created_at.
- updated_at only while draft/editable.

Potential structured attributes:
- PG occupancy/gender policy only if product policy and lawful handling are explicitly defined.
- Room/occupancy details.
- Apartment bedroom count.
- Meals availability.
- Furnishing.
- Amenities.
- House rules.
- Availability date or bounded availability statement.

Do not invent sensitive fields or collect personal data not needed for discovery.

Invariants:
- Unique (listing_id, version).
- Only a draft/rejected revision may be edited.
- Once approved, the revision is immutable.
- The published_revision_id references an approved revision belonging to the same listing.
- A revision submitted for review is not publicly visible.
- A revision's owner is derived through its listing, not supplied independently.
- The owner must attest they have permission to advertise the property.
- Attestation is not proof of ownership.
- Category-specific required fields are validated by the application and database where practical.

### 14.6 listing_photos

Purpose: private metadata mapping between a revision and its stored image objects.

Core fields:
- id.
- revision_id.
- private storage key.
- display_order.
- MIME type.
- byte size.
- width and height after validation.
- processing status.
- created_at.

Invariants:
- Unique display position per revision.
- Storage keys are opaque and not user-selected.
- Only JPEG, PNG, and WebP are accepted in the initial plan.
- SVG and executable/active content are rejected.
- Maximum five photos per revision.
- Maximum five MiB per file.
- Private objects remain inaccessible until validated and associated with an allowed listing revision.
- Never delete an object still referenced by an approved revision.
- Never expose private object keys or long-lived signed URLs in public errors or logs.

### 14.7 enquiries

Purpose: persistent student-to-owner enquiry thread, not real-time chat.

Core fields:
- id.
- listing_id.
- accepted_revision_id.
- student_id.
- owner_id.
- message text.
- state: open, replied, closed.
- created_at.
- updated_at.
- closed_at.
- idempotency metadata as designed.

Invariants:
- student_id comes from the validated auth session.
- owner_id is derived from the listing at creation time.
- accepted_revision_id records the approved revision the student enquired about.
- One active enquiry per student/listing in v1, enforced in the database.
- A hidden/paused/unavailable listing rejects new enquiries.
- Only the student and the relevant owner can read the enquiry.
- Moderators do not automatically receive access to private enquiry content.
- A listing becoming hidden does not make historical participant messages public.
- Text is plain text only; no HTML or rich text.

### 14.8 enquiry_replies

Purpose: one owner response per enquiry.

Core fields:
- id.
- enquiry_id, unique.
- owner_id.
- text.
- created_at.

Invariants:
- One reply maximum per enquiry in v1.
- The caller must be the owner recorded on the enquiry and still be authorized for that listing.
- The enquiry must be in an eligible state.
- Reply creation and enquiry state transition occur atomically.
- A second concurrent reply must fail with a state conflict.
- The student can read the reply only through their own enquiry access.
- No arbitrary message thread or real-time chat is created.

### 14.9 reports

Purpose: student-submitted reports about a potentially misleading or problematic listing.

Core fields:
- id.
- listing_id.
- reporter_id.
- category.
- optional bounded message.
- resolution state.
- resolution reason.
- resolved_by.
- resolved_at.
- created_at.

Invariants:
- Reporter identity remains private.
- Public users cannot read reports.
- Students cannot resolve reports.
- Only staff can resolve reports.
- Report creation is rate-limited.
- Report content is plain text and bounded.
- A report does not automatically prove misconduct.
- Staff actions and resolution reasons are auditable.

### 14.10 moderation_events

Purpose: durable append-only record of important moderation and privileged workflow actions.

Core fields:
- id.
- actor_id.
- target_type.
- target_id.
- action.
- reason.
- request_id.
- timestamp.
- optional before/after version identifiers or safe metadata.

Invariants:
- Ordinary application roles cannot update or delete events.
- Every approve/reject/hide/report-resolution action records an event.
- Record the event in the same transaction as the state change.
- Do not write secrets, session tokens, private photo URLs, or unnecessary PII into event metadata.
- Staff access is restricted.
- Retention and export rules must be defined before a real pilot.

## 15. Relationship overview

    auth.users
       |
       +---- profiles
       |
       +---- staff_memberships (separate protected staff capability)

    profiles (owner)
       |
       +---- listings
                |
                +---- listing_revisions
                |        |
                |        +---- listing_photos
                |
                +---- published_revision_id -> approved listing_revisions

    profiles (student)
       |
       +---- enquiries ---- listing
                 |
                 +---- enquiry_replies

    profiles (student)
       |
       +---- reports ---- listing

    staff_memberships
       |
       +---- moderation_events ---- listing / revision / report

This is a conceptual relationship map, not an existing schema or migration.

## 16. Indexes and query access paths

The blueprint requires indexes for public category/locality/rent lookup, recent listing sort, owner and student inboxes, and pending moderation. The final index definitions must be based on actual query shapes and query-plan testing.

Candidate indexes:

- listings by lifecycle/publication state and updated timestamp.
- listing_revisions by listing_id and version.
- listing_revisions by review_status and submitted_at for the moderation queue.
- listing_revisions by locality_id, category, and monthly_rent_paise for public browse.
- listings by owner_id and updated_at for owner dashboards.
- enquiries by student_id and created_at for student history.
- enquiries by owner_id and created_at for owner inbox.
- enquiries by listing_id and student_id with a partial predicate for active states, if supported by the chosen schema design.
- reports by resolution state and created_at.
- moderation_events by target and timestamp, plus actor and timestamp where needed.
- listing_photos by revision_id and display_order.

Use composite and partial indexes only after the exact predicates/status definitions are agreed. Avoid adding indexes blindly. Validate representative seeded queries with EXPLAIN/ANALYZE in a disposable database. Monitor index size and write overhead.

## 17. Money, sorting, and pagination

### Money

- Store rent and deposit as integer paise.
- API contract should clearly identify amounts as paise integers or explicitly serialized INR strings; do not mix representations.
- UI formats INR.
- Reject negative values and unreasonable values according to approved product limits.
- Never use floating-point database types for currency.

### Sorting

- Every sort has deterministic secondary ordering.
- Recent sort must include a unique tie-breaker.
- Price sort must include a unique tie-breaker.
- Null values need explicit placement rules.
- Do not rely on database default ordering.

### Cursor pagination

- Use cursor pagination for public browse and private inboxes.
- Bound page size.
- Cursor must encode or reference the last ordered values and a unique ID.
- Bind the cursor to the normalized query/filter set.
- Reject malformed or stale cursor values safely.
- Do not allow clients to change sort parameters while reusing an incompatible cursor.
- Avoid unbounded offset scans for high-volume paths.
- Keep cursors opaque at the public contract boundary; sign them if tampering would cause incorrect or expensive scans.

---

# Part V — Listing lifecycle and publication rules

## 18. Listing lifecycle

The blueprint's core lifecycle is:

    draft -> pending_review -> published
                       -> rejected

Additional visibility controls:
- Owner can pause/unavailable their own listing.
- Staff can hide a listing immediately.
- Reopening a paused/hidden listing requires review.
- A stale approval must not reverse a newer pause or hide.

### State definitions

| State | Meaning | Public visibility | New enquiries |
|---|---|---:|---:|
| draft | Owner is editing an unsubmitted version | No | No |
| pending_review | Submitted version awaits staff decision | Existing approved version only, if one exists | Only if existing published listing remains eligible |
| published | Approved current version is available | Yes | Yes |
| rejected | Submitted revision was rejected | Previously approved revision remains visible if still published and not hidden/paused | Depends on existing published listing state |
| paused/unavailable | Owner has temporarily made listing unavailable | No | No |
| hidden | Staff has removed listing from public access | No | No |

A listing's stable lifecycle state and a revision's review status are related but not identical. Model them separately so a pending edit does not accidentally unpublish the currently approved version.

### Published listing edit behavior

1. Owner requests an edit.
2. Server verifies ownership and current listing state.
3. Server creates a new draft revision with the next version number.
4. Existing approved revision remains the public version.
5. Owner edits the draft revision.
6. Owner submits the revision for review.
7. The new revision is not public while pending.
8. Moderator approves or rejects that exact version.
9. If approved, the listing's published_revision_id is atomically switched to the newly approved revision.
10. If rejected, the prior approved revision remains published unless the listing has separately been paused or hidden.

### Concurrency rules

- Every state-changing command supplies an expected version or expected state.
- The service re-checks expected version/state inside the transaction.
- Use row locks or compare-and-swap updates.
- If the listing changed after the client loaded it, return 409 Conflict.
- A pause or hide committed after a review screen was opened must prevent stale approval from restoring public visibility.
- Record a moderation event only if the associated state transition commits.
- Never write audit records for failed transitions as though they succeeded; optional security-denial telemetry is separate and clearly labeled.

## 19. Listing transition contract

| Command | Actor | Preconditions | Result |
|---|---|---|---|
| Create draft | Owner | Valid authenticated owner | Draft listing and first revision |
| Edit draft | Owner | Own listing; editable revision | Updated draft revision |
| Submit | Owner | Own draft; valid fields; permission attestation; valid photos | Pending review |
| Approve | Moderator | Staff membership; submitted revision; expected version/state | Revision approved and publication pointer updated if listing not paused/hidden |
| Reject | Moderator | Staff membership; submitted revision; reason; expected version/state | Revision rejected; prior approved revision retained if eligible |
| Pause | Owner | Own currently manageable listing; expected state | Listing becomes unavailable; new enquiries blocked |
| Hide | Moderator | Staff membership; reason; expected state | Listing hidden immediately; new enquiries blocked |
| Reopen/resubmit | Owner | Listing is eligible to be reopened; new review required | Pending review; not immediately public |

The precise allowed transition matrix must be encoded in one domain service and covered by unit, integration, and concurrency tests. Do not duplicate status logic independently in page components and route handlers.

---

# Part VI — Enquiry and reporting workflows

## 20. Enquiry lifecycle

The blueprint defines:

    open -> replied -> closed
      --------------> closed

### Enquiry creation

1. Student is authenticated.
2. Server resolves student ID from session.
3. Server resolves listing by slug.
4. Server confirms listing is currently public and eligible for enquiries.
5. Server snapshots the current published revision ID.
6. Server resolves owner ID from the listing.
7. Server validates bounded plain text.
8. Server checks idempotency key and one-active-enquiry invariant.
9. Server inserts enquiry transactionally.
10. Response returns the created enquiry projection.

If the listing becomes hidden/paused/unavailable between the initial read and the write, the write must fail. The eligibility check and insert must be protected by a transaction/locking or equivalent concurrency-safe strategy.

### One-active-enquiry rule

The blueprint requires one active enquiry per student/listing in v1, enforced in the database.

- Define exactly which states are active. The source describes open/replied/closed; the implementation should explicitly decide whether replied remains active until closed. The natural interpretation is that open and replied are active and closed is inactive.
- Encode the chosen rule in a unique partial index or equivalent transactional database invariant.
- Do not rely on a pre-insert SELECT alone.
- Duplicate attempts should return the existing resource or a stable conflict response according to the idempotency contract.
- A different idempotency key must not bypass the one-active-enquiry invariant.

### Owner reply

- Only the owner associated with the enquiry may reply.
- One response per enquiry in v1.
- Reply must be plain text and bounded.
- Reply creation and status transition must be atomic.
- Duplicate concurrent replies must produce one success and one conflict.
- A hidden listing does not grant moderators access to the enquiry message.
- Do not turn this feature into a chat system.

### Student closure

- A student may close their own enquiry.
- Closure retains the historical record.
- A closed enquiry is no longer active for the unique active-enquiry rule.
- Define whether reopening is unsupported in v1; the blueprint does not define a reopen workflow, so do not invent one.
- The student must not close another student's enquiry.

## 21. Report workflow

1. Authenticated student selects report category.
2. Student may submit a bounded optional plain-text explanation.
3. Server validates listing reference and report category.
4. Server applies rate limit/quota.
5. Report is persisted privately.
6. Staff queue shows unresolved reports.
7. Moderator reviews the report and relevant public listing/revision data.
8. Moderator resolves the report with a reason and, if necessary, performs a separate hide decision.
9. Resolution and any listing decision create durable moderation events.
10. Reporter identity and report contents remain private.

A report must not automatically hide a listing unless an explicitly approved safety rule says otherwise. The blueprint describes staff review and resolution; keep the default as human review.

## 22. Private enquiry access matrix

| Data | Visitor | Student | Listing owner | Moderator |
|---|---:|---:|---:|---:|
| Public approved listing projection | Yes | Yes | Yes | Yes |
| Own student enquiry | No | Yes | No, unless owner participant | No by default |
| Another student's enquiry | No | No | No | No by default |
| Enquiry for own listing | No | No | Yes | No by default |
| Owner reply for participant thread | No | Yes if participant | Yes if participant | No by default |
| Private report | No | Only reporter if explicitly designed; source does not require reporter inbox | No | Yes |
| Moderation queue | No | No | No | Yes |
| Moderation events | No | No | No | Authorized staff only |

The blueprint does not require moderator access to private enquiry text. Do not add it by convenience. If an incident workflow later requires access, define the narrow purpose, authorization, audit, retention, and privacy notice first.

---

# Part VII — Media and private object storage

## 23. Initial media constraints

The source blueprint defines an initial synthetic-image pipeline:

- JPEG, PNG, WebP only.
- Maximum five files per revision.
- Maximum five MiB per file.
- Private staging objects.
- Server-side byte-type validation.
- Dimension validation.
- Metadata stripping via server-side re-encoding.
- SVG and unsafe files rejected.
- Concurrent uploads limited.
- Decode size bounded.
- Opaque object names.
- Abandoned staging objects cleaned after the retention window.
- Never delete objects still referenced by an approved revision.
- Do not log raw filenames or private links.

The exact provider upload method (direct-to-storage signed upload vs proxied upload) is a decision to validate against provider constraints. Do not select it without testing size, content-type enforcement, signed URL behavior, and server-side finalization.

## 24. Recommended upload lifecycle

    Owner session
       |
       v
    Request upload initialization
       |
       v
    Server checks owner + listing + editable revision
       |
       v
    Server reserves bounded staging object key
       |
       v
    Browser uploads only to authorized staging destination
       |
       v
    Owner requests finalization
       |
       v
    Server reads/validates object bytes
       |
       v
    Decode and enforce dimensions/pixel limits
       |
       v
    Re-encode safe image; strip metadata
       |
       v
    Persist listing_photos metadata
       |
       v
    Keep object private until listing revision is approved
       |
       v
    Authorized short-lived media delivery

### Upload initialization checks

- Authenticated owner.
- Listing belongs to the owner.
- Target revision is editable and not already approved.
- Listing is not in a disallowed state.
- File count limit not exceeded.
- Declared size within configured maximum.
- Upload reservation quota not exceeded.
- A unique opaque staging key is generated by the server.
- Expiration and expected content constraints are recorded.
- Client-supplied storage key is never trusted.

### Finalization checks

- Reservation exists, belongs to the caller, and has not expired.
- Object is in the expected private staging bucket/prefix.
- Actual byte count is within limit.
- File signature matches an allowed image type; do not trust extension or Content-Type alone.
- Decoder can safely parse the file.
- Width, height, total pixels, and decode resource usage are bounded.
- Re-encode to a safe output format.
- Strip EXIF/GPS and other metadata.
- Use a new server-generated object key for the validated output.
- Insert photo metadata transactionally.
- Mark staging object for safe cleanup.
- A failed validation leaves no publicly accessible object.

### Delivery

- Bucket remains private.
- Public listing page asks the server for an authorized media representation.
- Public media access is only available for photos attached to the current approved published revision of a visible listing.
- Owner may access their own draft photos after server-side ownership check.
- Signed URLs are short-lived and issued only after authorization.
- Avoid writing signed URLs into static export artifacts, long-lived caches, error responses, or logs.
- Already-issued signed URLs may remain valid until expiry; choose an expiry consistent with the risk.
- A hide action should immediately prevent new signed URL issuance, even if an earlier signed URL has not expired.

### Cleanup

- Maintain staging expiration metadata.
- Periodically identify expired staging objects.
- Identify unreferenced processed objects.
- Never delete objects referenced by approved revisions.
- Use a grace period to protect against in-flight transactions.
- Record cleanup counts and failures without logging private URLs.
- Make cleanup idempotent and safe to retry.

---

# Part VIII — HTTP API contract catalogue

## 25. API conventions

All proposed JSON routes use the versioned prefix:

    /api/v1

The following routes are **planned**, not currently implemented.

### Request rules

- Use HTTPS outside local development.
- Validate every path parameter, query parameter, header, and JSON body.
- Enforce content-type for JSON mutations.
- Enforce request body size limits.
- Reject unknown fields where practical to avoid mass assignment.
- Use allowlisted enums and sort keys.
- Derive identity and ownership on the server.
- Use CSRF/origin protection for cookie-authenticated browser mutations.
- Never mutate state with GET.
- Require idempotency keys for operations where duplicate submissions could create duplicate side effects.
- Use expected version/state on workflow mutations.
- Treat browser input as untrusted.
- Escape all user-supplied text when rendering.
- Support plain text only for listing text, enquiry text, replies, report messages, and reasons in v1.
- Never return internal stack traces, database errors, secret values, storage keys, or signed photo URLs in error messages.

### Success envelope

    {
      "data": {},
      "meta": {
        "requestId": "opaque-request-id"
      }
    }

The meta object may contain pagination metadata where relevant. Keep the public shape stable and documented in OpenAPI.

### Error envelope

    {
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "The request could not be accepted.",
        "fieldErrors": {},
        "requestId": "opaque-request-id"
      }
    }

Field errors are optional. Never include sensitive data in messages. Error text should be safe for display and should not reveal whether a private record exists when that would leak information.

### Status codes

| HTTP status | Meaning |
|---|---|
| 200 | Successful read or update |
| 201 | Resource created |
| 204 | Successful action with no response body, only where contractually appropriate |
| 400 | Malformed request or validation failure |
| 401 | No valid authenticated session |
| 403 | Authenticated but not authorized, where disclosure is safe |
| 404 | Resource missing or intentionally concealed due to privacy |
| 409 | State/version/idempotency conflict |
| 413 | Request body or upload too large |
| 415 | Unsupported media type |
| 422 | Semantically invalid workflow input, if the project adopts this distinction consistently |
| 429 | Rate limit or quota exceeded |
| 500 | Generic unexpected server failure |
| 503 | Temporarily unavailable dependency, where safe and appropriate |

Use 400 for validation as the source blueprint specifies. If 422 is adopted, document it and use it consistently rather than mixing conventions.

## 26. Planned public discovery endpoints

### GET /api/v1/listings

Actor: anonymous visitor, student, owner, moderator.

Purpose: return only approved, visible, currently eligible residential listings.

Allowlisted query fields:
- category: pg, room, apartment.
- locality: active locality slug/ID.
- minRent and maxRent in the documented money representation.
- meals filter, if supported.
- sort: recent, rent ascending, rent descending.
- cursor.
- bounded page size.

Rules:
- Normalize and validate filters.
- Reject unsupported category/sort values.
- Enforce a maximum page size.
- Query only the approved public projection.
- Never return owner private profile data, exact private address, report data, unpublished revisions, or internal moderation fields.
- Include deterministic ordering.
- Bind cursor to normalized query.
- Use no-store caching initially so a hide is reflected immediately without invalidation races.
- Return empty state cleanly when no records match.

### GET /api/v1/listings/:slug

Actor: anonymous visitor, student, owner, moderator.

Purpose: public detail for the currently published approved revision only.

Rules:
- Resolve by public slug.
- Require listing visible and eligible for public display.
- Do not reveal drafts or pending revisions.
- Return only approved fields and authorized media references.
- If hidden, paused, unavailable, removed, or not found, return a public-safe not-found response.
- Do not reveal the owner account's private contact details.
- No-store caching initially.

---

## 27. Planned owner listing endpoints

### POST /api/v1/owner/listings

Actor: authenticated owner.

Purpose: create an owned draft listing and initial revision.

Rules:
- Resolve owner ID from session.
- Ignore or reject owner_id supplied by client.
- Validate category and fields.
- Create listing and first revision transactionally.
- Do not publish.
- Return IDs, version, and safe draft summary.

### PATCH /api/v1/owner/listings/:id/draft

Actor: authenticated owner.

Purpose: update an editable revision.

Rules:
- Verify listing belongs to caller.
- Verify target revision is editable.
- Require expected version.
- Validate all fields and category-specific constraints.
- Reject changes to owner_id, published_revision_id, review status, staff fields, and protected lifecycle fields.
- Return 409 for stale version.
- Keep approved revision immutable.

### POST /api/v1/owner/listings/:id/photos/init

Actor: authenticated owner.

Purpose: reserve one bounded upload for a specific editable revision.

Rules:
- Verify owner and revision relationship.
- Enforce max count and size.
- Generate staging key server-side.
- Return only the upload instructions required by the chosen storage design.
- Keep the bucket private.
- Do not return service credentials.

### POST /api/v1/owner/listings/:id/photos/finalize

Actor: authenticated owner.

Purpose: validate and finalize a staged image.

Rules:
- Verify reservation and ownership.
- Inspect actual bytes.
- Validate signature, dimensions, decode limits, and image format.
- Re-encode and strip metadata.
- Persist safe metadata.
- Do not trust a browser-provided storage key or MIME type.
- Return a safe photo representation.

### POST /api/v1/owner/listings/:id/submit

Actor: authenticated owner.

Purpose: submit a complete draft revision for moderation.

Rules:
- Verify owner.
- Verify draft state and expected version.
- Validate all required fields and attestation.
- Verify photo finalization state.
- Transition to pending review transactionally.
- Prevent duplicate submissions.
- Return submitted version and current review state.

### POST /api/v1/owner/listings/:id/pause

Actor: authenticated owner.

Purpose: mark own listing unavailable.

Rules:
- Verify ownership.
- Require expected state/version.
- Atomically set pause/unavailable state.
- Block new enquiries immediately.
- Record appropriate event if the action is part of the audit model.
- Do not let stale moderator approval reverse the pause.

---

## 28. Planned enquiry endpoints

### POST /api/v1/listings/:slug/enquiries

Actor: authenticated student.

Headers:
- Idempotency-Key: required unique key for the logical create attempt.

Body:
- message: bounded plain text.

Rules:
- Derive student ID from session.
- Resolve listing by slug.
- Verify currently published, visible, available state.
- Snapshot current published revision ID.
- Derive owner ID from listing.
- Validate message.
- Enforce idempotency.
- Enforce one active enquiry per student/listing in the database.
- Make eligibility check and insert concurrency-safe.
- Return 201 on first successful creation.
- A replay with the same actor/key/payload returns the same logical result.
- Reusing a key with a different payload returns 409.
- A different key cannot bypass one-active-enquiry uniqueness.
- If listing visibility changes before commit, reject the request.

### GET /api/v1/me/enquiries

Actor: authenticated student.

Purpose: student's own enquiry history.

Rules:
- Query only current user's enquiries.
- Cursor pagination.
- Stable order.
- Return listing-safe summary and owner response where allowed.
- Never return another student's enquiry.
- Historical thread remains readable to the participant even if listing is hidden, but do not expose nonpublic listing details.

### GET /api/v1/owner/enquiries

Actor: authenticated owner.

Purpose: inbox for listings owned by caller.

Rules:
- Derive owner from session.
- Query only enquiries for listings owned by caller.
- Cursor pagination.
- Do not accept arbitrary owner ID as authority.
- Return safe student display information only where required by the product.
- Avoid exposing student email, phone, exact address, or identity documents.

### POST /api/v1/owner/enquiries/:id/reply

Actor: authenticated owner.

Purpose: submit one owner response.

Rules:
- Verify the caller owns the listing associated with the enquiry.
- Verify enquiry is in an eligible state.
- Validate bounded plain text.
- Enforce one response.
- Insert reply and update enquiry state atomically.
- Prevent duplicate concurrent replies.
- Return 409 on stale/duplicate response.

### POST /api/v1/me/enquiries/:id/close

Actor: authenticated student.

Purpose: close own enquiry.

Rules:
- Verify current user is the student participant.
- Only permit closure from an allowed active state.
- Preserve history.
- Update state and closed timestamp transactionally.
- Do not expose other participants' records.

---

## 29. Planned reporting and moderation endpoints

### POST /api/v1/listings/:slug/reports

Actor: authenticated student.

Purpose: submit a private report.

Body:
- category: allowlisted report category.
- message: optional bounded plain text.

Rules:
- Verify listing reference.
- Derive reporter ID from session.
- Apply rate limit/quota.
- Store report privately.
- Do not expose report details publicly.
- Do not auto-hide solely because a report exists unless a separately approved policy requires it.

### GET /api/v1/moderation/queue

Actor: authenticated moderator/staff.

Purpose: list submitted revisions awaiting decision.

Rules:
- Verify staff membership server-side.
- Return only review-eligible records.
- Cursor pagination.
- Include safe review context and version identifiers.
- Exclude unrelated private enquiry data.
- Never grant access because the request contains role=moderator.

### POST /api/v1/moderation/listings/:id/decision

Actor: authenticated moderator/staff.

Purpose: approve, reject, or hide a listing/revision.

Body should include:
- decision: allowlisted approve, reject, or hide.
- reason: bounded plain text where required.
- expected version/state.

Rules:
- Verify staff membership.
- Validate decision and reason.
- Lock or compare-and-swap current state.
- Ensure target revision is the exact submitted version.
- Do not approve a stale revision.
- Do not reverse a newer owner pause or staff hide.
- Update publication pointer only after successful approval.
- Record moderation event in the same transaction.
- Return 409 for stale state.
- Return safe decision result.

### POST /api/v1/moderation/reports/:id/resolve

Actor: authenticated moderator/staff.

Purpose: resolve a report.

Rules:
- Verify staff membership.
- Validate resolution and reason.
- Update report and append moderation event transactionally.
- If listing hide is required, use the listing hide workflow with its own expected version/state and event.
- Do not allow student/owner to resolve reports.

## 30. API operations intentionally not specified

The source blueprint does not define exact HTTP endpoints for:
- Sign-in.
- Sign-out.
- Password reset.
- Auth callback.
- Staff provisioning.
- User profile updates.
- Health/readiness.
- Internal cleanup jobs.
- Storage webhook callbacks.

Authentication is expected to use Supabase Auth integration, but the exact route/callback strategy depends on the selected deployment and provider configuration. Do not invent public endpoint paths for these flows. Document actual provider-supported routes and callback URLs only after the auth method is selected and implemented.

---

# Part IX — Validation, authorization, and database security

## 31. Validation layers

Use at least two layers for critical invariants:

1. Application-level schema validation for helpful field errors and predictable API contracts.
2. Database constraints/policies/functions for invariants that must hold even if application code is bypassed.

For high-risk transitions, test both layers independently.

### Validate all inputs

- Path IDs and slugs.
- Query filters and sort values.
- Cursor format and query binding.
- JSON schema and content type.
- String length and character policy.
- Numeric ranges.
- Enum values.
- Date formats/time zones.
- Upload size and file content.
- Idempotency key length and format.
- Expected state/version.
- Report category and reason.
- Request body size.

Reject unknown properties on privileged mutations or use explicit field mapping. Never pass an untrusted JSON object directly into a database update.

## 32. Authorization model

Authorization must be enforced in three complementary places:

1. **Route/adapter:** require a valid session for protected routes and validate request shape.
2. **Application service:** check actor capability and target-resource relationship before executing the use case.
3. **Database:** apply RLS and constraints so direct data access cannot bypass the intended access model.

A route-level check alone is insufficient. A UI guard alone is never security.

### Core authorization predicates

- Is the session valid?
- Is the user active?
- Is the user a student or owner for this use case?
- Does the listing belong to this owner?
- Does the enquiry belong to this student or owner?
- Is the target revision editable?
- Is the current listing state eligible for this transition?
- Is the actor a provisioned staff member?
- Is the requested action permitted for the current state?
- Is the request attempting to change a protected field?

## 33. Row-level security expectations

The blueprint explicitly requires RLS for anonymous, student, owner, and moderator access, including cross-account denial and direct-table access.

Policy intent:

| Table | Anonymous | Student | Owner | Staff |
|---|---|---|---|---|
| profiles | No private profile access | Own profile only | Own profile only | Minimal authorized staff access |
| staff_memberships | No | No | No | Protected authorization lookup / controlled admin |
| localities | Active public rows | Active public rows | Active public rows | Authorized maintenance |
| listings | Published public projection only | Same | Own records plus public | Review access as needed |
| listing_revisions | Only approved public revision through projection | Same | Own drafts/revisions | Submitted revisions for review |
| listing_photos | Only authorized public media delivery | Same | Own revision media | Review media only through controlled workflow |
| enquiries | No | Own student enquiries | Enquiries for owned listings | No by default |
| enquiry_replies | No | Own participant replies | Own participant replies | No by default |
| reports | No | No public access; reporter access only if separately designed | No | Staff review |
| moderation_events | No | No | No | Authorized staff only |

Important implementation points:

- Enable RLS on every table exposed through the Supabase API.
- Prefer denying direct writes to protected tables and exposing narrow server-side services or database functions.
- Public listing reads should use an explicit view/projection with only approved fields.
- Never expose service-role credentials to browser clients.
- Service-role access bypasses normal RLS protections; if used in a server environment, every query still needs explicit authorization and narrow scope.
- Avoid broad policies such as authenticated users can read all rows.
- Avoid trusting user_metadata for staff status.
- Ensure staff membership lookup itself cannot be self-modified.
- Test policies with multiple distinct user identities and direct database/API calls.
- Test anonymous access separately.
- Test cross-account access for every private resource.

## 34. Narrow privileged database functions

For transitions requiring elevated database permissions:

- Use narrowly scoped functions.
- Set a fixed safe search_path.
- Grant execute only to the intended role/service.
- Check actor identity and target ownership/role inside the transaction.
- Validate expected version and state.
- Lock the relevant row or use compare-and-swap.
- Update business state and audit event atomically.
- Return only a safe result.
- Do not expose a generic “update any table” function.
- Do not let browser callers choose arbitrary actor IDs.
- Revoke unnecessary default execute permissions.
- Review function ownership and security-definer behavior carefully.

Use such functions only where they materially protect an invariant. Do not route every simple read through an overprivileged function.

## 35. CSRF, CORS, cookies, and session safety

The [Stage 2.3 record handoff](ROOM_POINT_PHASE_2_STAGE_2_3_PROFILE_STAFF_RECORDS.md) now defines Auth-linked profile state, separate operator-managed staff memberships and the protected grant/revocation process. These changes are locally verified and have not yet been deployed to hosted projects.

The chosen GitHub Pages model is external bearer authentication with document-memory tokens and a ten-minute PKCE-only tab-storage handoff. `apiFetch()` omits cookies and rejects redirects. Real login remains disabled. The [Stage 2.2 review](ROOM_POINT_PHASE_2_STAGE_2_2_STATIC_SESSION_MODEL.md) records logout, refresh, independent tabs, XSS exposure and revocation limits. The following cookie controls apply if a future architecture introduces cookies.

For cookie-authenticated browser mutations:

- Validate request origin against an environment-specific allowlist.
- Use CSRF tokens where appropriate.
- Use Secure cookies on HTTPS.
- Use HttpOnly for session cookies where supported by the chosen auth integration.
- Choose SameSite intentionally.
- Avoid broad wildcard CORS.
- Do not enable credentialed CORS for arbitrary origins.
- Use exact redirect allowlists for auth callbacks.
- Never trust a returnTo/redirect parameter without validating same-origin or a strict allowlist.
- Do not automatically replay an enquiry after login; the blueprint explicitly says the user must confirm again.
- Never store long-lived access or refresh tokens in localStorage.
- Revoke/refresh sessions according to the auth provider's supported lifecycle.
- Ensure logout clears the server-visible session and client state.

The exact cookie and CORS configuration depends on whether the selected architecture is same-origin Next.js or a separate cross-origin API. Record and test that decision.

## 36. Rate limiting and abuse resistance

The source blueprint requires persistent rate limiting or database-backed quotas. In-memory counters are insufficient for serverless/multi-instance deployments.

Apply limits to:
- Sign-in attempts through provider-supported controls.
- Enquiry creation.
- Report creation.
- Listing submission.
- Photo initialization/finalization.
- Password recovery if enabled.
- Repeated failed authorization attempts where operationally useful.

Requirements:
- Store counters in a shared durable system or database-backed quota mechanism.
- Define keys using authenticated actor and operation; IP-based limits should be privacy-reviewed and not become the only identity control.
- Return 429 with a safe retry indication.
- Avoid revealing whether an account exists.
- Use idempotency for side-effecting operations.
- Set upload concurrency limits.
- Do not log full user message content to diagnose abuse.
- Document limits and thresholds as configurable values; do not hard-code arbitrary production quotas without a decision.

---

# Part X — Privacy, data retention, and observability

## 37. Data minimization

The prototype's stated constraints exclude exact home addresses, contact details, identity documents, and precise device location. Preserve those exclusions.

Collect only:
- Minimum account/profile details needed by the chosen authentication and application workflow.
- Listing fields needed for discovery and moderation.
- Student enquiry message and the minimum participant relationship.
- Report category and optional bounded explanation.
- Moderation reason and audit metadata.
- Photo objects needed for listing display.

Do not collect:
- Government ID documents.
- Exact residential address.
- Precise GPS/device location.
- Unnecessary phone/email exposure in public listing payloads.
- Sensitive student attributes unless a separately reviewed product requirement exists.
- Payment details.
- Unnecessary device fingerprinting.

## 38. Retention and deletion decisions

Phase 0 froze the retention and deletion policy in `instructions/ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`. The approved v1 defaults are:

- Revoke sessions and stop public activity immediately on account deletion; anonymize profile data within 30 days.
- Retain enquiry messages and owner replies for 12 months after closure, then delete message content and direct participant identifiers.
- Retain reports and moderation/audit events for 24 months; pseudonymize reporter/actor identity after account deletion where possible.
- Delete removed or replaced listing media within 30 days and abandoned upload objects within 24 hours.
- Retain operational/security logs for 90 days without secrets, tokens, signed URLs, or message bodies.
- Use manual encrypted Free-plan database exports before consequential migrations; primary deletion does not rewrite existing provider copies.

Deletion jobs must be coordinated, retryable, and covered by tests. Any legal hold or incident-preservation requirement must be recorded as an explicit hold before deletion runs. These are product/operational defaults and require privacy/legal review before real-user onboarding.

## 39. Telemetry and logging

The architecture reserves src/server/telemetry for server-only observability.

Log structured operational events such as:
- Request ID.
- Route template, not sensitive raw path parameters.
- HTTP status.
- Duration.
- Authenticated actor type, not secret identity tokens.
- Operation result.
- Safe error code.
- Migration version/deployment SHA where relevant.
- Upload validation outcome.
- Moderation action category without unnecessary private message content.

Do not log:
- Passwords.
- Access/refresh tokens.
- Service-role keys.
- Database connection strings.
- Signed photo URLs.
- Raw uploaded filenames.
- Full enquiry messages.
- Full report text unless a separately justified secure audit process is approved.
- Exact addresses or sensitive personal data.

### Initial operational indicators

Track aggregate or synthetic-ID metrics:
- Public browse latency and failure rate.
- Listing detail failures.
- Sign-in failure rate.
- Listing submission failures.
- Upload validation failures.
- Enquiry creation failures.
- Owner reply failures.
- Moderation queue size/age.
- Report resolution backlog.
- 401/403/409/429 rates.
- Database connection and query latency.
- Storage errors.
- Build/deployment smoke results.

Define alert thresholds and responsible operator before launch. Do not treat the presence of a dashboard as an operational response process.

## 40. Health and readiness

A future health/readiness endpoint may expose only:
- Service status.
- Build/version identifier.
- Readiness of required dependencies at a coarse level.

It must not expose:
- Database hostnames.
- Project references.
- Secret configuration.
- User details.
- Stack traces.
- Storage keys.
- Internal network topology.

The source blueprint does not specify a concrete health endpoint path. Do not claim one exists or create an endpoint path without adding it to the approved API contract.

---

# Part XI — Development, migration, and release pipeline

## 41. Required environments

### Local development

- Disposable local database/Auth/storage stack or isolated test project.
- Synthetic seed data.
- Dummy/test accounts only.
- Mail catcher only if an email-based auth flow is enabled.
- No production data.
- Local environment variables not committed.
- Local startup and reset commands documented.

### Pull request preview

- Isolated preview environment where feasible.
- No production data.
- No production service-role or migration credentials.
- Fork PRs receive no secrets.
- Preview environment must be disposable and resettable.
- If a shared preview is used, document isolation and reset coordination.
- Auth redirect URLs must be environment-specific.
- Preview database migrations must be compatible and controlled.
- Preview is not public launch authorization.

### Production

- Separate Supabase project/environment.
- Separate storage bucket.
- Separate provider environment scopes.
- Protected migration credential.
- No seed/demo accounts.
- Least-privilege operator access.
- Backup/restore plan.
- Monitored deployment and incident response.
- No public access until all readiness gates are approved.

## 42. CI workflow

The blueprint proposes ci.yml triggered on pull_request and push to main.

Expected pipeline:

1. Checkout exact commit.
2. Install pinned Node runtime.
3. Install dependencies with frozen lockfile.
4. Lint.
5. Format check if configured.
6. Type-check.
7. Unit tests.
8. Start/reset disposable PostgreSQL/Auth/storage test environment.
9. Apply all migrations from an empty database.
10. Test upgrade from the previous schema version.
11. Run RLS and database invariant tests.
12. Run API/application integration tests.
13. Build production application.
14. Run Playwright browser acceptance and feature tests.
15. Publish sanitized test reports.
16. Fail if a required suite is missing or skipped.

Do not hide flaky tests by adding unbounded retries. A retry may diagnose transient infrastructure but must not convert an unreliable required check into an accepted pass.

## 43. Preview deployment workflow

The blueprint proposes deploy-preview.yml after successful trusted internal PR CI or approved dispatch.

Expected gates:
- Confirm the trusted SHA.
- Do not run privileged deploy steps against untrusted fork code.
- Provision preview-only environment variables.
- Apply approved preview migrations to an isolated database.
- Build/deploy the exact tested SHA.
- Run hosted smoke tests.
- Link preview URL and test results to the PR.
- Keep preview data synthetic.
- Tear down/reset disposable resources according to policy.

If the preview depends on a database change, apply the migration before directing reviewers to the preview.

## 44. Release workflow

The blueprint proposes release.yml via approved dispatch from a validated main SHA.

Expected sequence:
1. Verify target SHA is on protected main.
2. Verify required CI checks.
3. Verify code review/release approval.
4. Verify environment approval and deploy permission.
5. Verify backup/restore point for consequential schema changes.
6. Apply compatible migration in protected release job.
7. Deploy the exact validated SHA.
8. Run hosted smoke tests.
9. Verify auth isolation, listing publication, enquiry access, moderation, and media delivery.
10. Mark release successful or stop/rollback application deployment.
11. Record SHA, migration version, environment, approvals, smoke results, and operator.

Serialize deployment and migrations per target environment.

### Repository protection

- Require CI and review before merge.
- Protect main.
- Protect production environment.
- Restrict deployment to protected branches/approved actors.
- Use least-privilege GitHub Actions permissions.
- Pin third-party actions to reviewed commit SHAs.
- Do not checkout untrusted PR code in privileged workflows.
- Avoid duplicate competing production deploy workflows.
- Keep secrets out of artifacts and logs.

## 45. Database migration strategy

- Every schema change is a versioned migration.
- Migrations must run on an empty database and from the previous supported schema.
- Never run schema migrations automatically at web request startup.
- Test migration against disposable PostgreSQL.
- Keep application code compatible with the schema during rolling deploys.
- Prefer expand → deploy compatible reader/writer → backfill → verify → contract in a later release.
- Back up before consequential changes and rehearse restoration.
- Do not blindly reverse a migration or restore over newer production data.
- If a release fails, assess data compatibility before rolling back the application.
- Prefer forward-fix migrations for irreversible data changes.
- Record migration version in release evidence.

### Migration review checklist

- Does it preserve existing data?
- Does it lock a large table for too long?
- Are new constraints validated safely?
- Are indexes built using an appropriate low-downtime method for the environment?
- Are RLS policies enabled and tested?
- Are grants and function permissions explicit?
- Are rollback/recovery instructions documented?
- Is the application compatible with both pre- and post-migration states during rollout?
- Does the migration include seed data that is synthetic and safe?
- Are no secrets included?

---

# Part XII — Implementation roadmap and acceptance gates

## 46. Sequential implementation rule

Build sequentially. Each chunk starts from the previous green commit. Do not build all modules in parallel before authentication and listing rules are established. Each PR must record migration numbers, demo steps, tests, residual risks, and rollback controls.

## 47. Chunk 0 — Foundation

**Input:** approved blueprint and architecture decision.  
**Output:** repository foundation, app shell, local database, environment contract, protected CI skeleton, and documented startup.

Tasks:
- Lock hosting arrangement.
- Lock Node/package manager/dependency versions.
- Create documented local startup.
- Configure disposable database/Auth/storage environment.
- Establish migration tooling and first migration baseline.
- Establish seed data strategy.
- Add environment validation without logging values.
- Add CI skeleton with lint/typecheck/build and database setup.
- Add test commands.
- Add local reset command that refuses non-test targets.
- Add basic readiness behavior only if approved.

Acceptance:
- Clean checkout can install and boot using documented commands.
- Disposable database resets safely.
- Migrations apply from empty database.
- CI passes.
- No secrets in repository or build output.
- Preview contains no production data.
- Reviewer can reproduce the setup.

Fallback:
- Delete disposable preview resources.
- Do not use real data.
- No user onboarding.

## 48. Chunk 1 — Accounts and authorization

**Input:** foundation.  
**Output:** auth integration, session handling, profiles, staff provisioning, authorization, and initial RLS.

Tasks:
- Select auth method per environment.
- Implement server-validated session resolution.
- Implement sign-in, session refresh, and sign-out using provider-supported flow.
- Implement profile lookup.
- Implement student/owner role handling.
- Implement staff membership lookup and protected provisioning.
- Add route/service guards.
- Add RLS policies and grants.
- Configure per-environment callback/redirect allowlists.
- Create synthetic fixtures for two students, two owners, and one moderator in disposable environments only.

Acceptance:
- Anonymous user cannot read private records.
- Student A cannot read Student B records.
- Owner A cannot read Owner B drafts or media.
- Owner cannot elevate to staff.
- Browser-supplied role/owner ID is ignored/rejected.
- Moderator is recognized only from protected staff membership.
- Stale/disabled sessions cannot mutate records.
- Direct database/API access tests pass.

Fallback:
- Disable protected writes.
- Preserve additive schema.
- Do not seed production test users.

## 49. Chunk 2 — Owner listings and media

**Input:** authenticated roles and authorization.  
**Output:** owner draft/revision lifecycle, photos, attestation, submit, and pause.

Tasks:
- Add localities.
- Add listings and listing revisions.
- Add listing photos metadata.
- Add RLS and constraints.
- Add owner create/edit/submit services.
- Add revision versioning.
- Add permission attestation.
- Add media staging/finalization.
- Add upload validation and re-encoding.
- Add private media delivery.
- Add pause workflow.

Acceptance:
- Owner can create PG, room, and apartment drafts.
- Owner A cannot access Owner B records.
- Drafts never appear publicly.
- Approved revision cannot be edited.
- New revision does not replace existing public revision before approval.
- Oversize, malformed, unsupported, and unsafe files are rejected.
- Stale edit returns conflict.
- Permission attestation is required for submission.
- Paused listing blocks new enquiries.

Fallback:
- Disable upload/submission feature flag server-side.
- Preserve drafts and approved content.
- Never expose staged objects publicly.

## 50. Chunk 3 — Moderation and publication

**Input:** owner-submitted listing revisions.  
**Output:** staff queue, approve/reject/hide decisions, public projection, and audit.

Tasks:
- Add staff-only queue.
- Add approve/reject/hide service.
- Add reason validation.
- Add expected version/state checks.
- Add publication pointer update.
- Add append-only moderation events.
- Add safe audit history projection.
- Add concurrency controls.

Acceptance:
- Only staff can access queue and make decisions.
- Stale approval fails.
- Rejected edit retains previously approved revision.
- Approved edit atomically updates public revision.
- Hide removes listing from public browse and blocks new enquiries.
- Pause cannot be reversed by stale approval.
- Every committed moderation action has an audit event.
- Failed action does not create a success audit event.

Fallback:
- Disable publication writes and preserve current public projection.
- Keep queue/events for investigation.

## 51. Chunk 4 — Student discovery

**Input:** approved listing projection.  
**Output:** server-rendered browse, filters, details, pagination, and states.

Tasks:
- Add public browse query.
- Add allowlisted filters.
- Add stable sort and cursor.
- Add listing detail read service.
- Add private media authorization.
- Add no-store caching initially.
- Add loading, empty, error, and unavailable states.

Acceptance:
- Only visible approved listings appear.
- PG, room, apartment filters work.
- Locality/rent/meals filters work as configured.
- Sort is stable.
- Cursor cannot be reused with incompatible filters.
- Hidden/pending listings do not leak.
- Public payload has no private fields.
- Mobile and keyboard flows work.

Fallback:
- Disable a broken filter or roll back app version.
- Never bypass publication checks.

## 52. Chunk 5 — Enquiries and owner replies

**Input:** authenticated users and visible listings.  
**Output:** persistent enquiries, student history, owner inbox, one owner response, student history.

Tasks:
- Add enquiries and enquiry_replies.
- Add active-enquiry database invariant.
- Add idempotency storage/contract.
- Add student create/history/close.
- Add owner inbox/reply.
- Add concurrency-safe transactions.
- Add private access policies.

Acceptance:
- Student can enquire only against eligible listing.
- Student A cannot read Student B enquiry.
- Owner A cannot read enquiries for Owner B listings.
- Duplicate same idempotency request returns stable result.
- Different key cannot bypass active uniqueness.
- Owner can reply once.
- Concurrent replies cannot both succeed.
- Student can read owner response.
- Closed enquiry retains private history.
- Hidden listing rejects new enquiries.

Fallback:
- Pause new enquiry creation while retaining existing records.

## 53. Chunk 6 — Reports and operations

**Input:** integrated listing/enquiry flows.  
**Output:** private reports, staff resolution, takedown, abuse limits, telemetry, and runbooks.

Tasks:
- Add reports.
- Add report queue and resolution.
- Add moderation events.
- Add persistent rate limiting/quota.
- Add safe telemetry.
- Add backup and restore procedure.
- Add migration/deployment runbooks.
- Add incident runbooks.
- Rehearse hide/takedown and recovery.

Acceptance:
- Student can report.
- Public cannot read report.
- Only staff can resolve.
- Staff hide immediately removes public listing.
- New enquiries blocked after hide.
- Logs do not expose message text, secrets, or signed URLs.
- Backup restore rehearsal passes.
- Operational owner and alert process are named.
- Privacy/age/safety review completed before pilot decision.

Fallback:
- Disable report writes selectively if necessary.
- Keep takedown capability.
- Preserve event history.

## 54. Chunk 7 — Integrated synthetic demo release

**Input:** chunks 0–6 accepted.  
**Output:** reproducible synthetic demo, tagged release, and handoff.

Tasks:
- Reset from clean environment.
- Seed demo fixtures.
- Execute full owner → moderator → student → owner → student journey.
- Run all automated tests.
- Deploy exact approved SHA.
- Run hosted smoke.
- Verify environment isolation.
- Rehearse rollback on preview.
- Publish release notes and known limitations.

Acceptance:
- Reviewer can reproduce local setup.
- Reviewer can complete the main workflow with fixtures.
- No real data or production secrets in preview.
- CI and hosted smoke pass.
- Release record contains SHA and migration version.
- Real pilot remains a separate approval decision.

---

# Part XIII — Testing strategy

## 55. Test layers

### Unit tests

Cover:
- Currency paise conversion/formatting.
- Listing field validation.
- Category-specific field requirements.
- Locality normalization.
- Filter normalization.
- Stable sorting.
- Cursor encoding/validation.
- Role/capability decisions.
- Listing state transitions.
- Revision immutability rules.
- Enquiry state transitions.
- Active-enquiry logic.
- Idempotency key semantics.
- Report category validation.
- File type/size/dimension rules.
- Safe error mapping.

Unit tests must not be the only evidence for database-enforced rules.

### Database and integration tests

Cover:
- Fresh migrations.
- Upgrade migrations.
- Foreign key integrity.
- Check constraints and enums.
- RLS policies for anonymous/student/owner/staff.
- Cross-account denial.
- Direct table access.
- Direct storage access.
- Protected status-field writes.
- Staff membership provisioning and revocation.
- Atomic listing transitions.
- Stale approval conflict.
- Concurrent pause vs approval.
- Concurrent enquiry create.
- Active-enquiry unique constraint.
- Idempotency replay and payload mismatch.
- Concurrent owner replies.
- Hidden listing enquiry rejection.
- Report resolution and audit atomicity.
- Media staging/finalization.
- Cleanup safety.
- Rate-limit persistence across app instances.

Use at least two students, two owners, and one moderator in disposable tests. Test each account independently, not only with a privileged service client.

### API tests

Cover:
- Valid request and response schema.
- Missing/invalid session.
- Wrong role.
- Cross-account access.
- Malformed JSON.
- Unknown fields.
- Oversized body.
- Unsupported content type.
- Invalid cursor.
- Invalid enum.
- Stale expected version.
- Idempotency replay.
- Rate limit.
- Safe 404 privacy behavior.
- No stack trace or secret leakage.

### Browser end-to-end tests

Required north-star journey:
1. Owner signs in.
2. Owner creates listing.
3. Owner submits listing.
4. Moderator signs in.
5. Moderator approves listing.
6. Student signs in.
7. Student discovers listing.
8. Student creates enquiry.
9. Owner opens inbox.
10. Owner replies once.
11. Student reads reply.
12. Student closes enquiry.
13. Student reports another listing.
14. Moderator resolves report/hides listing as applicable.
15. Verify hidden listing is no longer public and rejects new enquiries.

Also test:
- Anonymous browse.
- Invalid sign-in and recovery states.
- Owner A vs Owner B.
- Student A vs Student B.
- Admin/staff route denial.
- Mobile width around 360 px.
- Keyboard navigation and focus.
- Empty, loading, error, and no-results states.
- Upload validation errors.
- Revision approval/rejection.
- Pause and re-review.
- Shop directory separation from residential listing data, if shops are later included in backend scope.

### Release tests

- Exact commit built and deployed.
- Migration version recorded.
- No production secrets in preview.
- Correct database/storage environment selected.
- Hosted smoke passes.
- Backup/restore steps verified.
- Previous known-good app deployment identified.
- Schema compatibility checked before app rollback.
- Monitoring and incident ownership confirmed.

## 56. Definition of done

A backend chunk is not complete because a page appears to work.

It is complete only when:
- The application service exists.
- The API contract exists and is implemented.
- Database constraints and RLS exist where required.
- Authorization is tested with multiple identities.
- Concurrency and idempotency are tested for relevant writes.
- Error responses are safe and documented.
- Tests run in CI from a clean checkout.
- Documentation and migration status are updated.
- Demo steps and residual risks are recorded.
- No production-readiness claim is made beyond evidence.

---

# Part XIV — Operational runbooks and failure handling

## 57. Listing takedown runbook

Purpose: remove a problematic listing from public visibility.

1. Moderator authenticates through provisioned staff identity.
2. Moderator opens the correct listing and current revision.
3. Moderator verifies current version/state.
4. Moderator submits hide decision with reason.
5. Service re-checks staff membership and expected state in transaction.
6. Listing is marked hidden and new enquiries are blocked.
7. Moderation event is written atomically.
8. Public browse/detail reads stop returning the listing.
9. New signed photo URLs are no longer issued.
10. Existing signed URLs expire according to their configured TTL.
11. Record incident reference and follow-up owner.
12. Do not delete audit evidence during investigation.

## 58. Bad release runbook

1. Stop further deployments.
2. Identify exact deployed SHA and migration version.
3. Check hosted smoke and error telemetry.
4. Determine whether issue is application-only or schema/data related.
5. If schema compatible, roll back application to last known-good deployment.
6. Do not blindly reverse migrations.
7. If data integrity is affected, preserve evidence and follow incident/restore plan.
8. Apply a forward fix after review.
9. Verify core listing, auth, enquiry, moderation, and media flows.
10. Record timeline, operator, impact, and recovery evidence.

## 59. Backup and restore runbook requirements

The blueprint requires backup/restore rehearsal but does not prescribe provider-specific commands or retention periods.

Before production:
- Document database backup method and schedule.
- Document storage-object backup/recovery strategy.
- Define RPO and RTO with the project owner.
- Restrict backup access.
- Encrypt backups at rest and in transit according to provider capability.
- Define retention and deletion.
- Rehearse restoration to an isolated environment.
- Verify schema migrations after restore.
- Verify object references and media availability.
- Record restore duration and gaps.
- Do not restore over production without an approved incident decision.

## 60. Access loss and credential compromise

- Revoke affected credentials/sessions through the provider's supported process.
- Rotate server-side secrets.
- Review deployment environment access.
- Review recent staff membership changes.
- Review audit and access logs.
- Check for unexpected repository/workflow changes.
- Do not paste secrets into incident notes.
- Re-establish least-privilege access.
- Confirm auth, API, and storage boundaries before resuming service.

---

# Part XV — Developer handoff and implementation conventions

## 61. Required scripts and command contract

The source blueprint recommends the following script names. They are a target convention, not a claim that all currently exist in package.json:

    npm ci
    npm run lint
    npm run format:check
    npm run typecheck
    npm run test:unit
    npm run db:reset:test
    npm run test:integration
    npm run build
    npm run test:e2e

The currently inspected package.json has:
- dev: next dev
- build: next build
- start: next start
- lint: eslint .
- typecheck: tsc --noEmit
- test:e2e: playwright test

The unit, integration, database reset, and format scripts must be added only when the corresponding tooling and tests are implemented. Do not document a command as working before verifying it.

### Database reset safety

The db:reset:test command must:
- Require an explicit test target.
- Refuse known production URLs/project references.
- Require a disposable environment marker.
- Print the selected non-secret target identity.
- Never run against production by default.
- Require explicit confirmation for destructive local reset if appropriate.
- Be covered by tests that verify production targets are refused.

## 62. Example environment file policy

Keep placeholders only. Expected categories:

- Public application URL.
- Supabase project URL.
- Supabase publishable key.
- Test database URL.
- Private photo bucket name.
- Photo count and size limits.
- Protected migration database URL.
- Any additional server-only auth/storage settings only after provider selection.

Add new environment variables to:
- Example file with blank/safe placeholder.
- Runtime schema validation.
- Deployment environment documentation.
- CI/preview/production setup checklist.
- Secret classification table.

Never add private credentials to examples or test fixtures.

## 63. API documentation and OpenAPI

As each endpoint is implemented:
- Add an OpenAPI operation.
- Document actor and authorization requirement.
- Document path/query/header/body schemas.
- Document success and error responses.
- Document idempotency and expected-version semantics.
- Document privacy behavior for 403/404.
- Add examples using synthetic IDs and messages.
- Keep generated docs synchronized with implementation.
- Do not publish internal staff-only schema details to public docs unless intended.

## 64. Code review checklist

### Security
- [ ] Identity is server-validated.
- [ ] User/owner/student/staff IDs are not trusted from body.
- [ ] Service credentials are server-only.
- [ ] RLS is enabled and tested.
- [ ] Direct database access cannot bypass rules.
- [ ] Private records are scoped to participants.
- [ ] State transitions validate expected version/state.
- [ ] Mutations have CSRF/origin protection where applicable.
- [ ] Request body and upload limits exist.
- [ ] Rate limits are persistent.
- [ ] Logs are redacted.

### Data correctness
- [ ] Currency uses integer paise.
- [ ] Timestamps are UTC.
- [ ] Foreign keys and uniqueness constraints exist.
- [ ] Approved revisions are immutable.
- [ ] Published pointer refers to approved revision.
- [ ] One active enquiry rule is database-enforced.
- [ ] One reply per enquiry is enforced.
- [ ] Moderation events are append-only.
- [ ] Idempotency semantics are documented.
- [ ] Query order is deterministic.

### Operations
- [ ] Migrations tested from empty and previous schema.
- [ ] CI runs all required suites.
- [ ] Preview uses synthetic data and isolated secrets.
- [ ] Release uses exact tested SHA.
- [ ] Rollback and restore procedures are documented.
- [ ] Monitoring and operational owner are defined.

## 65. Coding-agent guardrails

Any future coding agent working in this repository must:

1. Read this backend document and the original blueprint before backend implementation.
2. Read AGENTS.md and the relevant installed Next.js documentation before changing Next.js code; the repository warns that its installed Next.js version has breaking changes.
3. Inspect current code and git status before editing.
4. Distinguish placeholder README files from implemented modules.
5. Never invent environment credentials or provider IDs.
6. Never add secrets to Git.
7. Never trust browser role or owner identifiers.
8. Never implement public admin registration.
9. Never expose service-role database access to browser code.
10. Never bypass RLS for convenience.
11. Never add unreviewed commercial shop schema to residential v1.
12. Never deploy, merge, or onboard users without explicit approval.
13. Add tests for each business invariant.
14. Run the relevant checks and report exact outcomes.
15. Update implementation status and this document when facts change.

---

# Part XVI — Phase 0 decisions and Phase 1 prerequisites

## 66. Phase 0 decision status

The previously open Phase 0 decisions are frozen in `instructions/ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md` and linked from `docs/architecture/decisions-to-lock.md`. They are no longer implementation blockers:

1. The initial launch area is Meerut, Uttar Pradesh, focused on the IIMT University area and configured localities.
2. Supabase Auth remains the backend service. Phase 1 deferred real login and plans Google integration for final launch. Staff is provisioned separately.
3. GitHub Pages remains the static frontend host; Supabase Edge Functions provide the external API.
4. Supabase Free Mumbai (`ap-south-1`) is selected for the initial launch, with manual backup/recovery controls and documented Free quotas.
5. Backend v1 supports PG, private room, whole apartment, and shops as a separate `shop` domain.
6. Location, contact visibility, verification language, enquiry/reply rules, report categories, retention, deletion, geography, and monetization are frozen.
7. Staging and production project references are recorded in the hosted-state verification; publishable keys remain environment-managed and uncommitted.

## 67. Phase 1 prerequisites

These are execution tasks, not open Phase 0 decisions:

- Provision local, staging, and production Supabase resources.
- Register exact OAuth clients, Site URLs, redirects, and CORS origins.
- Add migrations, grants, RLS policies, pgTAP tests, and synthetic seeds.
- Implement the Edge Function API and the static frontend adapter.
- Assign named operational approvers and document the incident/legal-hold procedure before production onboarding.

Do not make these decisions silently in implementation. Record them in docs/architecture/decisions-to-lock.md and update this file.

---

# Part XVII — Backend completion checklist

## 67. Current-to-target checklist

| Capability | Current verified status | Target acceptance |
|---|---|---|
| Auth provider configured | Repository client and Auth flow implemented; remote provider configuration pending | Validated session and account lifecycle |
| Profile persistence | Repository migration/trigger implemented; remote migration pending | Auth-linked profile with server-controlled role |
| Staff membership | Repository schema/API guard implemented; membership provisioning pending | Separate protected membership and provisioning |
| PostgreSQL schema | Versioned migration present; remote application pending | Versioned relational schema |
| Migrations | `supabase/migrations/20261223000000_room_point_initial_schema.sql` present | Fresh/upgrade migrations in CI |
| RLS | Policies and pgTAP scaffold present; not yet remotely tested | Policies for all exposed tables and direct-access tests |
| Listing draft service | Schema/API foundation present; full owner mutation endpoints pending | Owner-scoped draft creation/edit |
| Revision lifecycle | Schema foundation present; full moderation mutations pending | Immutable approved versions and safe publication pointer |
| Listing browse API | Edge Function source implemented; deployment pending | Approved public projection with filters/cursor |
| Listing detail API | Edge Function source implemented; deployment pending | Visible approved revision only |
| Media upload | Private bucket and Storage rules defined; remote application pending | Private staged validation/finalization |
| Media delivery | Signed-media endpoint source implemented; deployment pending | Authorized short-lived access |
| Moderation API | Staff guard and queue source present; full decisions pending | Staff-only approve/reject/hide with audit |
| Enquiry create | RPC/API source implemented; deployment pending | Idempotent, concurrency-safe, one-active invariant |
| Owner reply | RPC/API source implemented; deployment pending | One owner response, transactionally enforced |
| Student history/close | API source implemented; deployment pending | Participant-only private history |
| Reports | RPC/API source implemented; deployment pending | Private submission and staff resolution |
| Rate limiting | Persistent bucket RPC/API source implemented; deployment pending | Persistent quota/rate controls |
| Telemetry | Audit-event schema/API writes present; operational deployment pending | Redacted structured operational signals |
| Backup/restore | Not implemented | Rehearsed procedure |
| Release pipeline | Current static Pages workflows only | Protected backend release and migration gates |
| Security/privacy review | Not completed | Formal pre-pilot review |

## 68. Full-stack acceptance gate

The backend is not ready for a real-user pilot until all of the following are true:

- Hosting architecture is selected and deployed on a server-capable runtime.
- Auth provider is configured with secure callbacks and sessions.
- Staff membership is separately provisioned.
- Database schema and migrations are implemented.
- RLS is enabled and cross-account tests pass.
- Listing lifecycle and immutable revisions are transactionally correct.
- Public listing projection cannot expose drafts or pending revisions.
- Private media pipeline is validated end-to-end.
- Enquiry uniqueness, idempotency, and owner reply rules are database-enforced.
- Reports and moderation audit are persistent and private.
- Rate limits and abuse controls are operational.
- Logs and telemetry are redacted.
- Backup/restore has been rehearsed.
- CI, preview, and release gates pass.
- Privacy, security, accessibility, age/safety, and operational reviews are completed.
- Moderation staffing and incident ownership are established.
- The project owner explicitly approves a pilot.

A passing frontend test suite or successful static Pages deployment is not evidence that these backend gates have passed.

---

# Part XVIII — References and source record

## 69. Repository source files

- Original uploaded specification: Room_Point_Prototype_Build_Blueprint.md
- Frontend handoff: instructions/ROOM_POINT_FRONTEND_MASTER_DOCUMENTATION.md
- Current API note: app/api/v1/README.md
- System architecture: docs/architecture/system-overview.md
- Feature boundaries: docs/architecture/feature-boundaries.md
- Decisions to lock: docs/architecture/decisions-to-lock.md
- Implementation status: docs/implementation-status.md
- Roadmap: docs/roadmap.md
- Supabase workspace note: supabase/README.md
- Feature README notes under src/features/
- Server application note: src/server/README.md
- Shared primitives note: src/shared/README.md
- Test strategy: tests/README.md
- Environment placeholders: .env.example
- Next.js agent instructions: AGENTS.md

## 70. External technical references

These are reference documentation destinations, not proof that a provider is configured or selected:

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase Storage: https://supabase.com/docs/guides/storage
- Supabase local development: https://supabase.com/docs/guides/cli/local-development
- Vercel environments: https://vercel.com/docs/deployments/environments
- Vercel deployment protection: https://vercel.com/docs/security/deployment-protection
- GitHub Actions environments: https://docs.github.com/en/actions/deployment/targeting-different-environments/using-environments-for-deployment
- GitHub Actions security hardening: https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions
- Next.js documentation: https://nextjs.org/docs

Provider behavior and documentation may change. Verify current provider limits, feature support, runtime compatibility, and pricing before implementation.

---

## Final engineering handoff

Room Point's backend is a planned modular monolith, not a collection of microservices. The frozen stack is a static Next.js export on GitHub Pages plus Supabase Auth, Supabase PostgreSQL with RLS and transactional invariants, private Supabase Storage, Supabase Edge Functions, and GitHub Actions. The separate Free staging and production projects are in Mumbai; remote application and deployment remain Phase 1 work.

The most important backend properties are not the number of endpoints or screens. They are the trust boundaries and invariants:

- Server-validated identity.
- Separately provisioned staff privileges.
- Owner-scoped drafts and immutable approved revisions.
- Public access only to the approved published projection.
- Transaction-safe pause, hide, approve, and reject transitions.
- Private media with validated processing and short-lived access.
- Participant-only enquiries and one owner response.
- Database-enforced uniqueness and idempotency.
- Private reports and append-only moderation events.
- RLS, persistent rate limits, safe logging, backups, and release controls.

**Current reality:** the frontend remains a static GitHub Pages prototype with mock mode preserved, while the repository contains the backend implementation baseline and two provisioned Free Supabase projects. The remote migration and Edge Function deployment are still pending. This document is retained as architecture guidance; the Phase 0 handoff and hosted-state verification are authoritative for current status.

**No merge, deployment, infrastructure provisioning, paid-service activation, or real-user onboarding is authorized by creating this documentation file.**
