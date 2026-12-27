# Room Point — Phase 0 Backend Handoff

**Status:** COMPLETE — decisions frozen; free hosted projects provisioned; implementation baseline added
**Phase 0 baseline commit:** `2cd3a7374a7013b893cb366235fd11392437da48`
**Decision date:** 23 December 2026
**Repository:** `C:\PiJi`
**Product:** Room Point (frontend currently presents the Roommx name)
**Decision owner:** Project owner; staff/admin membership remains a separately provisioned backend responsibility
**Authority:** This handoff records the approved Phase 0 decisions. It supersedes earlier “open decision” placeholders when they conflict.
**Implementation status:** Free Supabase staging and production projects are provisioned in Mumbai. Repository migrations, RLS policies, policy-test scaffolding, Edge Functions, private Storage rules, retention SQL, and a mock-preserving frontend adapter are present. Remote migration/function application remains a protected deployment step. Secrets and publishable keys remain environment-managed and are not committed.

**Hosted evidence:** [`ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md`](ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md) records the project references, Free plan, Mumbai region, dashboard observations, and the exact boundary between provisioning evidence and deployment evidence.

## 1. Phase 0 outcome

Room Point will keep its Next.js frontend as a static GitHub Pages artifact and will use an external Supabase HTTPS API for backend operations. The backend will not depend on Next.js API routes, Route Handlers, Server Actions, cookies issued by the Pages site, or any server runtime inside the Pages artifact.

The selected backend stack is:

| Layer | Frozen decision |
|---|---|
| Frontend | Next.js static export on GitHub Pages |
| Authentication | Supabase Auth infrastructure for protected endpoints. Phase 1 deferred real login and Google integration until final launch. |
| Database | Supabase PostgreSQL |
| Authorization | Application service checks plus PostgreSQL RLS; staff membership is separate from public profile role |
| API runtime | Supabase Edge Functions, exposed as a versioned HTTPS JSON API |
| File storage | Supabase Storage, private bucket only; short-lived signed URLs or authorized downloads |
| Launch region | Mumbai, India — `ap-south-1` |
| Hosted environments | Separate staging and production Supabase projects |
| Local environment | Supabase CLI local stack with synthetic seed data |
| Commercial shops | Included as a separate `shop` listing domain in backend v1; residential fields and enquiry rules remain distinct |
| Monetization | None in backend v1; payments, subscriptions, featured listings, and commissions are deferred |

The architecture boundary is:

```text
Browser on GitHub Pages
        │
        ├── Supabase Auth HTTPS endpoints
        │
        └── Supabase Edge Functions HTTPS API (/functions/v1/api/v1/*)
                │
                ├── Supabase PostgreSQL + RLS
                └── Supabase private Storage
```

This is consistent with the current repository: the frontend is exported to `out/`, `app/api/v1/README.md` documents the external boundary, and no `route.ts` API handler exists. Next.js static export does not support request-dependent server features or Server Actions, and GitHub Pages publishes static files rather than running server-side application code. See the [Next.js static export documentation](https://nextjs.org/docs/app/guides/static-exports) and [GitHub Pages hosting documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site).

## 2. Stage 0.1 — Hosting model

### Decisions

1. GitHub Pages remains the frontend host for the first backend integration.
2. The backend is hosted outside GitHub Pages.
3. All backend reads and mutations use external HTTPS endpoints.
4. No implementation may add Next.js API routes, Route Handlers, Server Actions, database access, private storage access, or server sessions to the Pages artifact.
5. The static frontend may contain only public configuration: API base URL, Supabase project URL, and Supabase publishable key. It must never contain a secret key, database URL, SMTP credential, OAuth client secret, or migration credential.
6. If the frontend later moves to a server-capable host, that is a deliberate future architecture change. It is not assumed by v1.

### Why this is frozen

GitHub Pages is a static host. The current Next.js configuration uses `output: "export"` for Pages, and the official Next.js documentation lists request-dependent Route Handlers, cookies, redirects, headers, and Server Actions as unsupported in static export. The backend therefore has its own deployable runtime from the first integration.

### Stage 0.1 exit gate

- **Passed:** no Phase 0 decision depends on a server runtime inside GitHub Pages.

## 3. Stage 0.2 — Provider selection and verification

### Selected provider combination

**Option A: Supabase Auth + Supabase PostgreSQL + Supabase private Storage + Supabase Edge Functions.**

A separate API vendor is not selected for v1. Edge Functions are the external API runtime because they reduce the number of services and keep Auth, database, storage, and request authorization in one provider boundary. The API will still be a normal HTTPS JSON contract; the frontend will not call database tables directly for business mutations.

### Region and residency

- **Selected region:** Mumbai, India (`ap-south-1`), closest to the initial Meerut launch geography.
- Supabase states that a project's primary data is stored in its selected region, and that the region cannot be changed after project creation; moving regions requires a new project and migration. This makes region selection a provisioning prerequisite, not a later tuning choice.
- Region selection is a data-location control. It is not by itself a legal or regulatory compliance certification.

Reference: [Supabase available regions](https://supabase.com/docs/guides/platform/regions).

### Plan, price, quota, and cost controls

Use a Supabase Free organization for the initial free-tool launch. Use the local CLI stack for developer work and disposable tests. The owner has explicitly chosen a $0 launch, so Free-plan limits and inactivity pausing are accepted and must be visible in operational monitoring. Upgrade only after an approved paid budget.

The following values were checked against the official Supabase pricing/billing documentation on 23 December 2026:

| Item | Free plan used for the initial launch | Pro later option |
|---|---:|---:|
| Plan price | `$0/month` | Starts at `$25/month` per organization |
| Active projects | 2 | Additional projects are listed from `$10/month`; each project also adds compute cost |
| Database | 500 MB/project | 8 GB disk/project included, then usage pricing |
| Monthly active users | 50,000 | 100,000 included, then usage pricing |
| Egress | 5 GB | 250 GB included, then `$0.09/GB` |
| File storage | 1 GB | 100 GB included, then `$0.021/GB` |
| Edge Function invocations | 500,000 | 2 million included, then `$2/million` |
| Image transformations | Not included | 100 included, then usage pricing |
| Daily backups | No automatic production backup baseline; run manual encrypted exports before migrations | 7 days of daily backups |
| API/database log retention | 1 day | 7 days |

The Free plan is $0 but is not unlimited: database, storage, egress, function, user, and inactivity limits apply. Keep usage monitoring enabled and do not add paid billing or overage without explicit owner approval.

References: [Supabase pricing](https://supabase.com/pricing), [Supabase billing and quotas](https://supabase.com/docs/guides/platform/billing-on-supabase), [Supabase Edge Function usage](https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations), and [Supabase cost controls](https://supabase.com/docs/guides/platform/cost-control).

### Backup and recovery

- Production uses manual encrypted database exports because the initial launch is on Free. The project owner must run an export before consequential migrations and rehearse a restore before real-user onboarding.
- A database dump is required before every consequential production migration.
- Before real-user onboarding, add an encrypted off-site export procedure and perform a restore rehearsal. The dump must not be stored in the repository.
- Point-in-time recovery is not selected for Phase 0; it is a paid operational add-on to evaluate only if recovery objectives require it.
- The application deletion policy applies to the primary database and storage. Data can remain in provider backups until the documented backup retention window expires.

Reference: [Supabase database backups](https://supabase.com/docs/guides/platform/backups).

### RLS and authorization

- RLS is mandatory on every exposed table and view.
- Grants and RLS policies must be explicit; do not rely on default `anon` or `authenticated` grants.
- Every policy must name its role and be tested for allow and deny cases.
- `service_role`/secret keys are server-only and bypass RLS. Edge Functions may use them only for narrowly scoped operations with explicit caller and resource checks.
- Staff membership is stored separately and provisioned by an operator. A browser-submitted role cannot grant staff privileges.
- RLS tests are required for anonymous, student, owner, moderator, cross-account, and direct-table access.

Reference: [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).

### Private Storage

- Create a private bucket named by environment, for example `listing-photos-staging` and `listing-photos-production`.
- Public buckets are prohibited for listing photos in v1.
- Upload and download permissions are enforced through `storage.objects` RLS and application ownership checks.
- Public listing responses contain media identifiers or short-lived signed URLs, never permanent public object URLs.
- Signed URLs are short-lived and are never written into static build output, logs, analytics, or durable database fields.
- Abandoned upload objects are deleted after 24 hours; removed or rejected listing media is deleted within 30 days unless an audit/legal hold applies.

References: [Supabase Storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals), [private Storage downloads](https://supabase.com/docs/guides/storage/serving/downloads), and [Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

### API runtime and runtime limits

The single `api` Edge Function will route `/v1/*` requests. Functions are suitable for short request/transaction work, not long-running jobs or heavy image processing.

Important documented constraints for the selected runtime include:

- 256 MB worker memory.
- 2 seconds CPU time per worker.
- 150 seconds request idle timeout.
- 400 seconds wall-clock duration on Pro and above.
- 5 MB server-side bundle size when deployed through the Management API or Dashboard.
- Node libraries requiring multithreading, including `sharp`/`libvips`, are not supported in the Edge runtime.

The v1 media plan therefore uses provider Storage upload controls and provider image transformation capabilities where suitable. If a later media pipeline requires a worker that cannot run within Edge limits, that is a separately approved Phase 4 architecture change; it is not hidden inside the Phase 0 API contract.

**Dated clarification — 27 December 2026, Phase 4 Stage 4.1:** The current Free policy does not use Supabase's Pro-only image transformations or introduce a paid worker/scanner. [Media policy `rp-media-v1`](../docs/architecture/media-policy.md) fixes five photos, 5 MiB input, bounded trusted normalization into two private JPEG variants, metadata stripping and the existing 24-hour/30-day retention rules. Quarantine, actual processing, physical cleanup and runtime feasibility acceptance belong to Stage 4.2 onward. Existing deployed schema/signing is not a processed-upload pipeline; this policy clarification makes no hosted change and keeps real login disabled. Untrusted raw image bytes may temporarily contain metadata inside private quarantine; no GPS coordinate is extracted into application records/logs, originals are never served or held, and the absolute raw-input deletion deadline is 24 hours. Scrubbed outputs and the listing data model retain no precise GPS field. [Stage 4.1 handoff](ROOM_POINT_PHASE_4_STAGE_4_1_MEDIA_POLICY.md).


Reference: [Supabase Edge Function limits](https://supabase.com/docs/guides/functions/limits).

### OAuth and authentication support

Supabase Auth supports email/password and social providers including Google. The Phase 1 decision deferred real login in the current version. See [`Decisions.md`](../Decisions.md) for the current scope.

- The public prototype uses browser-local demo access.
- The owner plans to enable Google sign-in when the final release is ready.
- No phone OTP, WhatsApp authentication, or magic-link-only account flow in v1.
- No public admin registration. Staff/admin identities are provisioned directly in the backend.

The static frontend uses the browser Supabase client. The session is held by the Supabase client and refreshed through Supabase Auth. API calls use the current access token as a bearer token. Room Point does not issue an application-owned HttpOnly cookie from GitHub Pages.

References: [Supabase Auth](https://supabase.com/docs/guides/auth), [password authentication](https://supabase.com/docs/guides/auth/passwords), [social sign-in](https://supabase.com/docs/guides/auth/social-sign-in), and [redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls).

### Environment separation

| Environment | Supabase resource | Data | Credentials | Frontend usage |
|---|---|---|---|---|
| Local | Supabase CLI local stack | Synthetic/resettable | Local-only generated keys | `http://localhost:3000` |
| Staging | `ggoqxphkqmivoikxolgt` Free project in Mumbai | Synthetic fixtures only | Staging publishable key and staging secrets | Local build or an explicitly approved staging host |
| Production | `xlixjbcuvlpkdjdysqaw` Free project in Mumbai | Real pilot data only after launch approval | Production secrets held by protected CI/provider | `https://missingo01.github.io/room-point/` |

No database, Auth tenant, Storage bucket, secret, log stream, backup, or OAuth client is shared between staging and production. Supabase Branching can be used later for preview environments, but separate hosted staging and production projects are the Phase 0 baseline.

Reference: [Supabase deployment and branching](https://supabase.com/docs/guides/deployment/branching).

### Stage 0.2 exit gate

- **Passed:** provider, region, plan, quotas, backups, RLS, private storage, API runtime, OAuth capability, and environment separation are selected and documented.
- **Passed:** no credentials were committed.

## 4. Stage 0.3 — Product scope freeze

### Backend v1 categories

The residential backend v1 supports exactly:

1. PG.
2. Private room.
3. Whole apartment.

The residential category is a server-controlled enum. Shops use the separate `kind = shop` and `category = shop` domain below.

### Commercial shops

Commercial shops are included in backend v1 as `kind = shop` and `category = shop`, with separate `shop_category` and `business_hours` fields. Shops use the same publication, private-media, report, and staff-moderation boundary, but are not coerced into residential categories. Exact shop addresses and direct owner contact details remain prohibited.

### Launch geography

The initial launch is restricted to **Meerut, Uttar Pradesh, India**, focused on the IIMT University area and the configured localities currently represented by the prototype:

- Shastri Nagar
- Pallavpuram
- Modipuram
- Daurli

City and locality are configuration/seed data, not hard-coded authorization logic. Other cities are out of v1 launch scope.

### Residential listing policy

- A listing must have a server-controlled category, city, locality, rent, availability, description, rules, and approved media before publication.
- Owners must attest that they have permission to advertise the property.
- Only `published + available` listing projections are public and eligible for new enquiries.
- A new revision does not replace the currently published projection until approved.
- Paused, hidden, unavailable, rejected, draft, and pending-review records are not public.

### Monetization

Backend v1 is free to students and owners. It has no payment collection, subscription, commission, featured placement, paid verification, or booking flow. Monetization is explicitly deferred until product usage, legal terms, and operational support are reviewed.

### Stage 0.3 exit gate

- **Passed:** residential categories, shop treatment, launch geography, and monetization scope are written and frozen.

## 5. Stage 0.4 — Product, privacy, and trust freeze

### Location and address policy

- Store only city and broad locality in v1.
- Do not store an exact street address, house number, apartment/flat number, precise GPS point, device location, or hidden exact address field.
- A nearby landmark is optional, public, and limited to a broad non-unique description. It must not identify the property's exact entrance or unit.
- No radius search or map pin is part of v1.
- The owner form must continue warning users not to enter exact addresses or personal contact details.

### Owner contact visibility

- Never publish an owner's phone number, email address, WhatsApp number, or direct social handle in a listing payload.
- Students contact owners only through the authenticated enquiry workflow.
- Owner and student display names, if needed inside a private thread, are participant-scoped and are not public listing contact data.
- No direct-contact exchange, real-time chat, or external notification is included in v1.

### Verification language

Use this meaning everywhere in UI, API, moderation notes, and public copy:

> “Reviewed for publication” means a moderator reviewed the submitted listing against Room Point's publication rules. It does not prove ownership, identity, rent, availability, address, safety, or property condition.

Do not use “verified property,” “verified owner,” or equivalent claims in v1.

### Enquiry rules

- Only an authenticated student can create an enquiry.
- The listing must currently be public and available.
- One student may have at most one active enquiry per listing. The database enforces this invariant.
- A closed enquiry remains readable to its participants under the retention policy. A student may create a new enquiry for the same listing only after the prior enquiry is closed and the listing is still eligible.
- The initial message is plain text and bounded to 1,200 characters.
- Idempotency is required for create requests; a retry with the same idempotency key returns the original result.
- Paused, hidden, unavailable, rejected, draft, and pending-review listings reject new enquiries.
- Moderators do not automatically receive private enquiry text.

### Owner reply rules

- Only the owner authorized for the listing may reply.
- Each enquiry allows exactly one owner response in v1.
- The response is plain text and bounded to 1,200 characters.
- The response and enquiry state transition are atomic.
- The owner cannot reply after the student closes the enquiry.
- Replies cannot be edited, deleted, or turned into a chat thread in v1.

### Report categories and rules

The required category enum is:

- Misleading description
- Incorrect rent or deposit
- Incorrect availability
- Misleading photographs
- Unsafe or discriminatory rules
- Duplicate listing
- Other concern

Rules:

- Only authenticated students can submit a listing report.
- The explanation is optional plain text up to 500 characters.
- One open report per student/listing is allowed. A duplicate request with the same idempotency key is idempotent.
- Reporter identity is hidden from owners and public listing views.
- Moderators can resolve or dismiss a report with a reason and can hide the associated listing when policy requires it.
- Reports are not a public review or rating system.

### Account deletion and retention

These are the Phase 0 operational defaults for v1. They must be reflected in the privacy notice before real-user onboarding.

| Data | Retention/deletion rule |
|---|---|
| Account/profile | On request, revoke sessions and stop public activity immediately; anonymize profile data within 30 days. Hard-delete the Auth user after the same window unless a documented safety/legal hold applies. |
| Listings | Unpublish immediately on account deletion; delete listing media within 30 days unless held for moderation/safety evidence. |
| Enquiry messages | Keep while active; retain for 12 months after closure or account-deletion closure; then delete message content and direct participant identifiers while retaining only aggregate/non-identifying counters if needed. |
| Owner replies | Same 12-month post-closure rule as the related enquiry. |
| Reports | Keep for 24 months after resolution/dismissal for safety history; pseudonymize reporter identity when the account is deleted. |
| Moderation/audit events | Keep for 24 months; retain action, target, reason, and timestamp; pseudonymize the actor after account deletion where possible. |
| Approved photos | Keep while the approved listing revision is active; delete 30 days after replacement, removal, or listing deletion unless held. |
| Rejected revisions and abandoned uploads | Delete unreferenced media within 30 days; delete abandoned upload reservations/objects after 24 hours. |
| Operational/security logs | Keep 90 days, excluding secrets, tokens, signed URLs, and message bodies. |
| Provider backups | Primary deletion does not rewrite any provider backup copies; Free-plan backup availability/retention must be rechecked before each operational runbook is approved, with manual encrypted exports as the launch baseline. |

An account-deletion request never grants the user access to another participant's data. The implementation must make deletion jobs retryable and must record only the minimum operational metadata needed to prove completion.

### Stage 0.4 exit gate

- **Passed:** address, contact visibility, verification language, enquiry/reply behavior, report categories, retention, deletion, geography, and monetization are frozen.

## 6. Stage 0.5 — Repository baseline and implementation boundary

Baseline checked on 23 December 2026:

| Baseline item | Observed value |
|---|---|
| Branch | `feature/room-point-page-completion` |
| Commit | `7bb54dcdcabf830f269e4ea58c5a96bc13a0f1a8` |
| Frontend | Next.js `16.5.1`, React `19.3.1`, TypeScript `6.0.3` |
| Runtime | Node `>=24 <25`, npm `11.6.0` |
| Pages URL | `https://missingo01.github.io/room-point/` |
| Static export | `out/` via `GITHUB_PAGES=true` |
| Page files | 36 `page.tsx` files |
| API route handlers | 0; `app/api/v1/README.md` is documentation only |
| Browser acceptance suite | 43 tests: 34 route-render cases plus 9 workflow/layout cases |
| Browser-local keys | `roommx-demo-session-v1`, `roommx-owner-prototype-v1`, `roommx-student-prototype-v1`, `roommx-moderation-prototype-v1`, `roommx-admin-config-v1`, `roommx-admin-sellers-v1` |
| CI checks | lint, type-check, build, Playwright Chromium acceptance |
| Pages deployment | Runs only after successful CI and builds the exact tested commit |

### Current known limitations

- Auth and public listing integration now have a real-mode client path; environment keys and OAuth provider configuration are still required before enabling it.
- Mock mode remains browser-local; staging/production mode does not silently fall back to local writes.
- Migration, RLS, API, private bucket rules, signed media delivery, rate limiting, idempotency, and audit-event code are present in the repository and must be applied/deployed per environment.
- The current admin routes are intentionally locked and must remain unavailable until backend staff provisioning and authorization are implemented.
- The current frontend build must remain functional while API integration is introduced behind an explicit backend mode.

### Phase 0 handoff rule

The next implementation phase may create provider projects, migrations, Edge Functions, and client integration only against the decisions in this document. If implementation needs to change a frozen item, update this handoff with a dated decision before changing code or schema.

## 7. Integration contract

### API base URLs

The free hosted project references are now provisioned:

```text
Local:       http://127.0.0.1:54321/functions/v1/api
Staging:     https://ggoqxphkqmivoikxolgt.supabase.co/functions/v1/api
Production:  https://xlixjbcuvlpkdjdysqaw.supabase.co/functions/v1/api
```

`NEXT_PUBLIC_API_BASE_URL` contains one of these environment-specific bases. Every application endpoint appends `/v1/...`; clients must not hard-code a project reference.

### Versioning

- Public API version is `/v1`.
- Breaking changes require `/v2`; do not silently change the shape of `/v1`.
- Additive optional fields are allowed when they do not change existing meanings.
- Every response includes a request ID in `meta.request_id` or `error.request_id`.
- OpenAPI or equivalent generated contract documentation is required when endpoints are implemented.

### Initial endpoint groups

These are the first contract groups implemented by `supabase/functions/api/index.ts` and the database RPCs; owner listing authoring and full moderation mutations remain follow-on API work:

| Method/path | Auth | Purpose |
|---|---|---|
| `GET /v1/health` | None | API readiness; never exposes secrets |
| `GET /v1/listings` | None | Public published residential browse with allowlisted filters |
| `GET /v1/listings/{slug}` | None | Public published residential detail |
| `POST /v1/listings/{id}/enquiries` | Student | Create one active enquiry with idempotency |
| `GET /v1/me/enquiries` | Student | Own enquiry history, cursor paginated |
| `GET /v1/me/enquiries/{id}` | Student | Own enquiry and permitted owner reply |
| `POST /v1/me/enquiries/{id}/close` | Student | Close own enquiry |
| `GET /v1/owner/enquiries` | Owner | Enquiries for listings owned by caller |
| `POST /v1/owner/enquiries/{id}/reply` | Owner | Send the one permitted owner response |
| `POST /v1/listings/{id}/reports` | Student | Submit a private listing report |
| `/v1/owner/*` | Owner | Drafts, revisions, media reservations, submit, pause, and availability |
| `/v1/moderation/*` | Staff | Queue, review, approve, reject, hide, reports, and audit |

The server derives user ID, owner ID, student ID, and staff membership from the validated Supabase session. No endpoint accepts those as trusted caller-supplied authorization fields.

### Public frontend environment variables

```text
NEXT_PUBLIC_APP_URL
NEXT_PUBLIC_BASE_PATH
NEXT_PUBLIC_API_BASE_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
NEXT_PUBLIC_BACKEND_MODE=mock|staging|production
```

`NEXT_PUBLIC_BACKEND_MODE=mock` is permitted only for the existing synthetic demo. `staging` and `production` must not silently fall back to browser-local writes when the API is down.

See the [Stage 1.2 environment contract](ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md) for the implemented frontend and Edge Function settings.

Backend-only variables are held by Supabase/CI and never shipped to GitHub Pages:

```text
SUPABASE_SECRET_KEY
SUPABASE_DB_URL
SUPABASE_PRIVATE_PHOTO_BUCKET
CORS_ALLOWED_ORIGINS
```

### CORS origins

CORS is an exact origin allowlist; the GitHub Pages path is not part of the origin.

- Production: `https://missingo01.github.io`
- Local development: `http://localhost:3000`
- Local alternate: `http://127.0.0.1:3000`
- Staging: the explicitly approved staging host only; until a separate staging host exists, use local development against the staging project.

Do not use `*` for authenticated requests. Do not enable credentialed CORS for arbitrary origins. Edge Function preflight must allow only the headers used by the Supabase client and the application.

Reference: [Supabase browser CORS guidance](https://supabase.com/docs/guides/functions/cors).

### Auth redirect URLs

The allowlist is exact and environment-specific:

```text
http://localhost:3000/auth/callback
http://127.0.0.1:3000/auth/callback
https://missingo01.github.io/room-point/auth/callback
http://localhost:3000/reset-password
http://127.0.0.1:3000/reset-password
https://missingo01.github.io/room-point/reset-password
```

The production Site URL is `https://missingo01.github.io/room-point/`; the local Site URL is `http://localhost:3000/`. No arbitrary `redirectTo`, `returnTo`, or `next` value is accepted. The application validates return paths against this same allowlist and rejects external redirects.

### Authentication headers and session strategy

- Browser-to-API requests use `apikey: <publishable-key>` and, for signed-in users, `Authorization: Bearer <Supabase access token>`.
- The publishable key is safe for browser delivery only because RLS and application authorization are enabled; it is not a secret.
- Secret keys are accepted only inside Edge Functions or protected migration jobs.
- No Room Point application cookie is required or issued by GitHub Pages.
- Refresh, expiry, sign-out, and password reset use the Supabase Auth client flow.
- A failed or expired session returns `401 AUTHENTICATION_REQUIRED` or `401 SESSION_EXPIRED`; the frontend must ask the user to sign in again and must not replay a mutation automatically.

References: [Supabase Edge Function auth headers](https://supabase.com/docs/guides/functions/auth-headers) and [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

### Error envelope

All JSON errors use this stable shape:

```json
{
  "error": {
    "code": "LISTING_NOT_FOUND",
    "message": "The listing could not be found.",
    "details": {},
    "request_id": "uuid"
  }
}
```

Rules:

- `code` is a stable machine-readable value.
- `message` is safe for the user interface and contains no stack trace, SQL, token, signed URL, secret, or unnecessary personal data.
- `details` is optional and contains only documented field-level information.
- `request_id` is safe to show to support staff.

Required status mapping includes: `400` validation, `401` authentication, `403` authorization, `404` missing resource, `409` state/concurrency conflict, `422` business rule failure, `429` rate limit/quota, `503` maintenance, and `500` unexpected server error.

### Pagination

List endpoints use opaque cursor pagination:

```json
{
  "data": [],
  "meta": {
    "limit": 20,
    "next_cursor": "opaque-or-null",
    "has_more": false,
    "request_id": "uuid"
  }
}
```

- Default `limit`: 20.
- Maximum `limit`: 50.
- Cursor is opaque and must not be parsed or constructed by the frontend.
- Sort order is stable and documented per endpoint, normally `created_at DESC, id DESC`.
- Personalized and moderation lists never use page-number pagination.

### Availability and maintenance behavior

- `GET /v1/health` returns a minimal readiness response and no internal details.
- During planned maintenance, the API returns `503 BACKEND_MAINTENANCE` with `Retry-After` and a safe message.
- During maintenance or API outage, the frontend shows a visible unavailable/maintenance state, disables mutations, and does not pretend that a local write succeeded.
- Production does not fall back from API mode to browser-local fixtures.
- Public listing pages may show cached/static seed content only in explicit `mock` mode; they must not mix mock and production records.

## 8. Phase 0 completion checklist

- [x] GitHub Pages frontend retained.
- [x] Separate external HTTPS backend selected.
- [x] Next.js API routes and Server Actions excluded from the Pages architecture.
- [x] Provider selected and current official capability/price/limit evidence recorded.
- [x] Mumbai region selected.
- [x] Free plan, quota, manual-backup, spend-cap, and recovery posture recorded.
- [x] RLS and private Storage requirements frozen.
- [x] Edge Function runtime limits and media constraint recorded.
- [x] The initial Auth provider decision was recorded. Phase 1 deferred real login until the Google launch setup.
- [x] Local, staging, and production separation defined.
- [x] Residential categories frozen.
- [x] Shops included as a separate backend listing kind.
- [x] Exact address, landmark, contact, and verification policies frozen.
- [x] Enquiry and owner-reply rules frozen.
- [x] Report categories and submission limits frozen.
- [x] Account deletion and retention windows frozen.
- [x] Launch geography frozen.
- [x] Monetization deferred explicitly.
- [x] API base URL, versioning, environment variables, CORS, OAuth redirects, auth headers, errors, pagination, and maintenance behavior recorded.
- [x] Repository baseline and known limitations recorded.

**Phase 0 exit condition: satisfied.** The architecture is written down, the decisions are frozen, and no future implementation decision needs a server runtime inside GitHub Pages.

## 9. Next phase handoff

Phase 1 may now continue with applying and deploying the repository foundation:

1. Install/run the local Supabase CLI stack and apply the migration.
2. Apply the migration and RLS policy tests to the two hosted projects.
3. Register exact Auth Site URLs, email confirmation and recovery redirects, CORS origins, and staff memberships.
4. Inject environment-specific public variables and protected secrets without committing them.
5. Deploy the Edge Functions, configure the retention schedule, and run staging security/privacy/E2E tests.
6. Keep the existing static demo mode green alongside the API mode.

Those are Phase 1 implementation tasks, not unresolved Phase 0 decisions. No real-user onboarding, production data, or production credentials are authorized by this handoff alone.

