# ROOM POINT — REMAINING PROJECT DETAILS & COMPLETE HANDOVER DOCUMENTATION

> **Status reconciliation (23 December 2026):** This document contains historical prototype and pre-provisioning notes. Current Phase 0 decisions and hosted status are authoritative in [`ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`](ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md) and [`ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md`](ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md). Shops are included in backend v1 as a separate domain; Supabase Free staging/production projects are provisioned, while remote migrations/functions remain pending.

**Document name:** `ROOM_POINT_REMAINING_PROJECT_DETAILS.md`  
**Recommended location:** `C:\PiJi\instructions\ROOM_POINT_REMAINING_PROJECT_DETAILS.md`  
**Project:** Room Point  
**Frontend display name:** Roommx (used in some frontend iterations)  
**Repository:** `missingo01/room-point`  
**Current hosting:** GitHub Pages  
**Documentation purpose:** Preserve all remaining project context, product requirements, business logic, workflows, architectural decisions, operational considerations, pending decisions, and future implementation requirements.

---

# PART 1 — PROJECT IDENTITY AND OVERVIEW

## 1.1 Project introduction

Room Point is a room-rental discovery and listing platform intended to make it easier for students, tenants, property owners, and people looking for accommodation to discover and manage rental properties.

The platform focuses particularly on rental discovery in cities in Uttar Pradesh, with Meerut and the IIMT University area being important initial demonstration contexts.

The platform is intended to provide a structured digital marketplace where:

- People can discover available rooms and accommodation.
- Students can find suitable rental properties.
- Property owners can publish and manage rental listings.
- Owners can receive and respond to enquiries.
- Moderators can review listings and manage reported content.
- Administrators can eventually manage the broader platform.
- Commercial shop listings can be discovered separately from residential properties.

Room Point is not intended to be merely a static collection of room advertisements. The broader product concept includes discovery, listing management, enquiries, moderation, user dashboards, and eventually a persistent backend.

## 1.2 Project objectives

The primary objectives are:

1. Simplify rental property discovery.
2. Reduce the difficulty of finding accommodation near colleges and educational institutions.
3. Provide a structured interface for property owners.
4. Allow prospective tenants to communicate with owners through the platform.
5. Improve listing quality through moderation.
6. Separate residential rental discovery from commercial shop discovery.
7. Build a scalable product that can eventually support multiple cities.
8. Establish a foundation for future monetization.
9. Provide a consistent experience across desktop and mobile devices.
10. Move from a frontend prototype to a fully functional production marketplace.

## 1.3 Target geographical market

The initial demonstration context includes:

- Meerut, Uttar Pradesh.
- Areas around IIMT University.
- Other localities within Meerut.
- Other cities in Uttar Pradesh as potential future expansion markets.

The initial city and location data used in demonstrations should not automatically be considered verified real-world property inventory.

Expansion to other cities should be supported through configurable city, locality, and location data rather than hardcoded assumptions.

## 1.4 Product positioning

Room Point should be positioned as a rental discovery and property-listing platform.

Its core value proposition:

**For tenants:** Find suitable accommodation more easily.

**For property owners:** Publish, manage, and receive enquiries for rental properties.

**For moderators:** Maintain listing quality and platform trust.

**For the platform operator:** Manage a structured rental marketplace that can expand geographically.

---

# PART 2 — PRODUCT SCOPE AND PROPERTY CATEGORIES

## 2.1 Residential rental marketplace

The residential marketplace is a primary product component.

It should support the following property types:

- PG accommodation.
- Private rooms.
- Shared rooms.
- Whole flats.
- Apartments.
- Other supported residential rental arrangements.

The platform should allow visitors to distinguish between different types of accommodation without mixing unrelated property categories.

## 2.2 Residential listing information

A residential listing should eventually support:

### Basic information

- Listing title.
- Property category.
- Description.
- Monthly rent.
- Security deposit, where applicable.
- Availability status.
- City.
- Locality.
- Full address, subject to privacy settings, as a future backend field only. The current frontend collects city and locality, and explicitly instructs users not to enter exact street addresses or personal contact details.
- Nearby landmarks.
- Property owner information.

### Accommodation information

- Room type.
- Furnishing status.
- Number of available rooms.
- Occupancy arrangements.
- Suitable tenant categories.
- Available facilities.
- Attached or shared bathroom information.
- Kitchen availability.
- Parking availability.
- Other property-specific facilities.

These are proposed product fields and should be finalized against the original product blueprint before database implementation.

### Media information

- Property photographs.
- Cover photograph.
- Additional photographs.
- Image captions, where supported.
- Media upload status.
- Media moderation status.

### Rental information

- Rent frequency.
- Security deposit.
- Additional charges.
- Availability date.
- Minimum rental duration, if applicable.
- Other rental conditions.

## 2.3 Commercial shop directory

Room Point also contains a separate commercial shop directory.

This is an important product distinction.

Commercial shops must not be mixed into the residential accommodation discovery experience.

The shop directory is intended for people searching for commercial rental spaces.

Potential commercial listing information includes:

- Shop title.
- Description.
- Commercial property type.
- Monthly rental price.
- Security deposit.
- Approximate area.
- Location.
- Availability.
- Photographs.
- Owner information.
- Commercial-specific facilities.

The exact commercial property categories and required fields should be finalized before production implementation.

## 2.4 Separation of residential and commercial data

The application should maintain clear distinctions between:

1. Residential listings.
2. Commercial shop listings.

This separation should exist in:

- User interface.
- Discovery filters.
- Listing creation.
- Listing details.
- Owner dashboard.
- Moderation.
- Database classification.
- API resources.
- Reporting and analytics.

Do not simply treat every commercial shop as an ordinary residential listing.

A future implementation may use shared underlying property components while maintaining separate listing types and validation rules.

---

# PART 3 — USER TYPES AND PERMISSION MODEL

## 3.1 Visitor

A visitor is someone browsing the platform without signing in.

Expected capabilities:

- Access public pages.
- View available residential listings.
- Explore commercial shops.
- Use available discovery filters.
- View listing details.
- Read About information.
- Access Contact and support information.
- Navigate to registration and sign-in.

Authentication-dependent actions should require a valid account.

The current frontend may show some flows as demonstrations, but production permissions must be enforced on the server.

## 3.2 Student / Tenant

The student experience is designed for people looking for accommodation.

Expected capabilities:

- Create an account.
- Sign in.
- Browse rental properties.
- Save or otherwise organize relevant listings if this feature is included in the finalized scope.
- Submit enquiries.
- View enquiry history.
- Open enquiry details.
- Read owner responses.
- Report suspicious or inappropriate listings.
- Manage their account information.

The implemented frontend includes student dashboard and enquiry-related workflows.

Saved-listing functionality should be treated as a separately verified feature rather than assumed to be fully implemented.

## 3.3 Property owner

Property owners are users who publish and manage rental listings.

Expected capabilities:

- Create an account.
- Sign in.
- Access the owner dashboard.
- Create residential listings.
- Create commercial shop listings.
- Preview listings.
- Edit existing listings.
- Pause listings.
- Submit changes or revisions.
- Receive enquiries.
- View enquiry details.
- Respond to enquiries.
- Monitor listing status.

The owner interface includes routes and workflows for listing creation, editing, management, and enquiries.

## 3.4 Moderator

Moderators are responsible for reviewing platform content.

Expected capabilities:

- Access moderation dashboard.
- View listing review queues.
- Review submitted listings.
- Approve eligible listings.
- Reject listings.
- Hide listings where appropriate.
- Review user reports.
- Resolve reports.
- View available audit information.

Moderation actions must eventually be recorded on the backend.

A production moderator must not be able to grant themselves additional permissions through browser-side state.

## 3.5 Administrator

The administrator role is intended for platform-level management.

Potential responsibilities:

- Manage users.
- Manage owner accounts.
- Manage moderators.
- Manage platform configuration.
- Manage cities and localities.
- Monitor platform activity.
- Review operational metrics.
- Handle escalated reports.
- Manage subscription or monetization configuration.
- Review audit records.

**Current implementation status:** `/admin` and `/admin/sign-in` route shells exist, but they render an explicit unavailable/lockout screen. The browser-local admin dashboard is not exposed, and there is no verified production administrator system or secure admin provisioning mechanism.

Administrator functionality must not be considered operational until authentication, authorization, and backend management features are implemented.

## 3.6 Role-based access control

The production system should implement role-based access control.

Conceptual role set:

- `visitor`
- `student`
- `owner`
- `moderator`
- `admin`

The final backend should enforce permissions independently of frontend navigation.

For example:

| Action | Visitor | Student | Owner | Moderator | Admin |
|---|---|---|---|---|---|
| Browse public listings | Yes | Yes | Yes | Yes | Yes |
| Submit enquiry | No | Yes | Subject to policy | Subject to policy | Yes |
| Create listing | No | No | Yes | No | Policy-dependent |
| Manage own listing | No | No | Yes | No | Yes |
| Review listings | No | No | No | Yes | Yes |
| Resolve reports | No | No | No | Yes | Yes |
| Manage platform roles | No | No | No | No | Yes |

This is a proposed permission matrix. Final permissions must follow the approved product requirements.

---

# PART 4 — COMPLETE USER JOURNEYS

## 4.1 Visitor journey

1. Visitor opens Room Point.
2. Visitor views the homepage.
3. Visitor chooses residential discovery or commercial shop discovery.
4. Visitor searches or filters available results.
5. Visitor opens a property detail page.
6. Visitor reviews available information.
7. Visitor chooses an authentication-dependent action if required.
8. Visitor is directed to the relevant account flow.

## 4.2 Student journey

1. Student opens the platform.
2. Student registers or signs in.
3. Student accesses the student experience.
4. Student explores residential listings.
5. Student applies search filters.
6. Student opens a suitable property.
7. Student submits an enquiry.
8. Student receives an enquiry record.
9. Student opens enquiry history.
10. Student checks the enquiry status.
11. Student views any owner response.
12. Student can report a suspicious listing where permitted.

A production implementation must persist these actions in the database.

## 4.3 Owner journey

1. Owner registers or signs in.
2. Owner opens the owner dashboard.
3. Owner starts the listing creation workflow.
4. Owner selects the appropriate property category.
5. Owner enters property information.
6. Owner adds media.
7. Owner reviews the listing preview.
8. Owner submits the listing.
9. The listing enters the appropriate review process.
10. Owner can view its status.
11. Owner can edit or pause the listing, subject to the applicable rules.
12. Owner receives enquiries.
13. Owner opens an enquiry.
14. Owner submits a response.
15. Owner monitors their listing and enquiry activity.

## 4.4 Moderator journey

1. Moderator signs in using an authorized account.
2. Moderator opens the moderation dashboard.
3. Moderator reviews pending listings.
4. Moderator opens a listing.
5. Moderator evaluates the listing against platform policies.
6. Moderator approves, rejects, or hides the listing as appropriate.
7. The decision is recorded.
8. Moderator reviews reported listings.
9. Moderator investigates a report.
10. Moderator resolves or escalates it.
11. The system preserves the moderation history.

## 4.5 Commercial shop discovery journey

1. Visitor opens the shop directory.
2. Visitor explores commercial listings.
3. Visitor applies commercial-specific filters.
4. Visitor opens a shop detail page.
5. Visitor reviews rental and location information.
6. Visitor follows the permitted enquiry or contact process.

Commercial discovery should remain independent of residential listing filters.

---

# PART 5 — LISTING LIFECYCLE AND BUSINESS RULES

## 5.1 Listing lifecycle

A listing should have an explicit lifecycle.

A possible production lifecycle:

1. Draft.
2. Submitted.
3. Pending moderation.
4. Approved.
5. Published.
6. Paused.
7. Rejected.
8. Hidden.
9. Archived.

The exact state transitions must be approved before implementation.

Do not assume every state is currently implemented in the backend.

In the current frontend prototype, the owner-facing label for the moderation state is **Pending review**. The backend design may use `pending_review` as its canonical state; **Pending moderation** above is conceptual product language, not the current UI label.

## 5.2 Listing creation

A listing should not be published merely because the browser form has been submitted.

The backend should:

- Authenticate the owner.
- Verify ownership and permissions.
- Validate required fields.
- Validate numeric values.
- Validate property category.
- Validate media.
- Apply business rules.
- Save the listing.
- Create the appropriate moderation record.
- Return a stable listing identifier.
- Record relevant activity.

## 5.3 Listing editing

Editing an approved listing may affect information that has already been reviewed.

A production design should define which changes require moderation.

For example:

- Major price changes.
- Address or locality changes.
- Property category changes.
- Significant description changes.
- Changes to important facilities.
- Replacement of photographs.

A revision-based model is recommended where necessary.

The previously approved version should not be silently overwritten if the new version needs moderation.

## 5.4 Listing pause and reactivation

Owners should be able to pause their own eligible listings.

A paused listing should:

- Stop appearing in normal public discovery.
- Remain visible in the owner's dashboard.
- Preserve its existing information.
- Retain its relevant history.
- Be reactivatable according to the approved rules.

Reactivation may require another review depending on the policy.

## 5.5 Listing rejection

A rejected listing should have:

- A recorded decision.
- A reason or explanation.
- A timestamp.
- The moderator responsible.
- A reference to the affected listing revision.

The owner should be able to understand why the listing was rejected.

## 5.6 Listing ownership

A property owner must only manage listings they are authorized to manage.

Never trust an owner identifier submitted by the browser.

The backend should derive the authenticated user identity from the verified session and check the listing relationship.

---

# PART 6 — ENQUIRY AND COMMUNICATION SYSTEM

## 6.1 Enquiry purpose

The enquiry system allows prospective tenants to express interest in a rental property.

It is a central feature of the Room Point marketplace.

## 6.2 Enquiry information

A production enquiry may contain:

- Enquiry identifier.
- Listing identifier.
- Student or tenant identifier.
- Owner identifier.
- Message.
- Creation timestamp.
- Status.
- Response history.
- Last updated timestamp.

The exact fields should be finalized in the backend schema.

## 6.3 Enquiry lifecycle

A possible lifecycle:

- Submitted.
- Received.
- Viewed.
- Responded.
- Closed.
- Cancelled, where supported.

This is a proposed lifecycle and must be reconciled with the actual frontend labels and the final product blueprint.

## 6.4 Enquiry permissions

Students should be able to access their own enquiries.

Owners should be able to access enquiries associated with their listings.

Other users must not be able to read these records by guessing an identifier.

Moderators and administrators should only access enquiry information where an approved operational or policy requirement authorizes it.

## 6.5 Owner responses

Owners should be able to respond to eligible enquiries.

Responses should be persisted with:

- Sender identity.
- Enquiry identifier.
- Message.
- Timestamp.
- Relevant status information.

The system should preserve communication history instead of replacing the original enquiry.

## 6.6 Abuse prevention

The production system should consider:

- Enquiry rate limits.
- Duplicate submission prevention.
- Spam detection.
- Malicious links.
- Harassment reporting.
- Message length limits.
- Access restrictions.
- Audit logging for administrative access.

---

# PART 7 — REPORTING AND TRUST

## 7.1 Reporting purpose

Users should be able to report listings that appear suspicious, inaccurate, inappropriate, misleading, or otherwise problematic.

## 7.2 Potential report categories

The final list must be decided by product policy.

Possible categories include:

- Incorrect information.
- Unavailable property.
- Misleading photographs.
- Suspicious listing.
- Duplicate listing.
- Inappropriate content.
- Suspected fraud.
- Other concern.

## 7.3 Report lifecycle

A report may follow:

1. Submitted.
2. Pending review.
3. Under investigation.
4. Resolved.
5. Dismissed.
6. Escalated.

These are proposed statuses.

## 7.4 Report records

The backend should preserve:

- Report identifier.
- Reporter identifier.
- Target listing.
- Report category.
- Description.
- Creation timestamp.
- Review status.
- Moderator decision.
- Resolution timestamp.
- Relevant audit information.

## 7.5 Trust and safety principles

Room Point should prioritize:

- Accurate property information.
- Clear listing ownership.
- Responsible moderation.
- Privacy-conscious communication.
- Reporting mechanisms.
- Protection against unauthorized access.
- Appropriate handling of suspicious listings.

Do not present the platform as guaranteeing the legitimacy of every property unless an actual verification program exists and has been implemented.

---

# PART 8 — PRODUCT DESIGN AND USER EXPERIENCE PRINCIPLES

## 8.1 General design principles

The interface should be:

- Clear.
- Consistent.
- Responsive.
- Easy to navigate.
- Accessible.
- Mobile-friendly.
- Structured around user tasks.
- Consistent across role-specific dashboards.

## 8.2 Homepage

The homepage should communicate:

- What Room Point does.
- What types of properties users can discover.
- How to begin searching.
- How owners can publish listings.
- Why users should use the platform.
- How users can access the rest of the website.

Previously identified homepage sections included:

- Navigation.
- Hero section.
- Quick search.
- Featured rental listings.
- Property categories.
- How Room Point works.
- Why use Room Point.
- Footer.

The frontend has subsequently undergone completion work. The latest frontend completion claim applies to the agreed prototype scope, not production backend readiness.

## 8.3 Discovery experience

The discovery experience should support:

- Search.
- Filtering.
- Sorting.
- Pagination.
- URL-based search state.
- Listing cards.
- Listing detail navigation.

The residential and commercial discovery experiences must remain distinct.

## 8.4 Responsive experience

The product should be usable on:

- Desktop browsers.
- Laptop browsers.
- Tablets.
- Mobile browsers.

Responsive testing should include navigation, forms, dashboards, listing cards, tables, modals, and image previews.

## 8.5 Accessibility

Future production quality assurance should consider:

- Semantic HTML.
- Keyboard navigation.
- Focus management.
- Form labels.
- Error announcements.
- Sufficient contrast.
- Descriptive image alternatives.
- Screen-reader compatibility.
- Accessible interactive controls.

---

# PART 9 — FRONTEND AND TECHNICAL PROJECT CONTEXT

## 9.1 Current repository

Repository:

`https://github.com/missingo01/room-point`

Local project path:

`C:\PiJi`

Git remote:

`https://github.com/missingo01/room-point.git`

SSH remote:

`git@github.com:missingo01/room-point.git`

Default branch:

`main`

Feature branch:

`feature/room-point-page-completion`

## 9.2 Frontend framework

The recorded repository stack is:

- Next.js 16.5.1.
- React 19.3.1.
- TypeScript 6.0.3.
- CSS Modules and global CSS.
- Playwright 1.66.x.
- Node.js 24.
- npm 11.6.0.

Important historical decision:

An earlier development preference specified JavaScript without TypeScript. However, the later repository context records TypeScript 6.0.3.

This discrepancy should be resolved by inspecting the actual repository and making one explicit decision. Do not rewrite the stack in documentation based only on the earlier preference.

## 9.3 Frontend architecture

The application uses Next.js App Router.

The frontend includes:

- Public-facing pages.
- Residential listing discovery.
- Commercial shop discovery.
- Listing details.
- Authentication interface previews.
- Student dashboard.
- Owner dashboard.
- Moderator dashboard.
- Shared interface components.
- Browser-local demonstration workflows.

The frontend currently represents a static/demo prototype rather than a complete production application.

## 9.4 Current state management limitation

Some workflows use browser-local state to simulate persistence.

This means:

- Data may be specific to the current browser.
- Data may not synchronize between users.
- Different devices may not share changes.
- Browser storage is not a trusted security boundary.
- Local state cannot replace server-side authorization.
- Local demo actions must not be treated as real backend transactions.

Production functionality must use persistent server-side storage and APIs.

---

# PART 10 — BACKEND IMPLEMENTATION BOUNDARY

## 10.1 Current status

The backend is not yet fully implemented.

The current project should be understood as a frontend prototype with documented future backend requirements.

The following are not verified as implemented:

- Production authentication.
- Persistent server sessions.
- Production role-based access control.
- PostgreSQL production schema.
- Production database migrations.
- Real listing APIs.
- Real enquiry APIs.
- Real report APIs.
- Real image upload services.
- Production object storage.
- Persistent moderation actions.
- Production administrative management.
- Production audit logging.

## 10.2 API status

The recorded repository contains:

`app/api/v1/README.md`

This is documentation, not a functioning API.

There are no verified active API route handlers.

Do not invent endpoint URLs or claim that a REST API is operational.

## 10.3 Supabase status

Supabase project resources are provisioned according to the Phase 0 hosted-state verification. The repository example environment remains intentionally blank for secrets and publishable keys until each environment is configured.

The following configuration values were previously blank:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_DB_URL`
- `SUPABASE_PRIVATE_PHOTO_BUCKET`

A production database and authentication service must be explicitly configured before related features can work.

## 10.4 Proposed backend responsibilities

The eventual backend should manage:

1. Authentication.
2. Session management.
3. User profiles.
4. Role permissions.
5. Residential listings.
6. Commercial listings.
7. Listing revisions.
8. Moderation decisions.
9. Student enquiries.
10. Owner responses.
11. User reports.
12. Image metadata.
13. Media access.
14. Audit logs.
15. City and locality information.
16. Platform configuration.
17. Operational metrics.

## 10.5 Database design principles

The future database should:

- Use stable identifiers.
- Enforce foreign keys.
- Use suitable indexes.
- Validate important constraints.
- Maintain timestamps.
- Preserve relevant history.
- Prevent unauthorized cross-user access.
- Support transactional operations.
- Handle concurrent updates.
- Support migrations.
- Provide a backup and restoration strategy.

PostgreSQL is the recorded preferred production database direction.

The final schema must be checked against the backend master documentation before implementation.

---

# PART 11 — PRODUCTION SECURITY REQUIREMENTS

## 11.1 Authentication security

Production authentication should include:

- Secure password handling.
- Session management.
- Login protection.
- Account recovery.
- Session expiry.
- Logout invalidation.
- Appropriate cookie configuration.
- Protection against account enumeration.
- Appropriate authentication rate limits.

## 11.2 Authorization security

Every protected backend operation should verify:

- Authenticated identity.
- Account status.
- User role.
- Resource ownership.
- Required permissions.
- Relevant moderation or workflow state.

Frontend visibility is not authorization.

## 11.3 Database security

Production database security should include:

- Restricted database credentials.
- Least-privilege access.
- Server-side credential handling.
- Appropriate row-level access policies.
- Secure migrations.
- Backups.
- Recovery testing.
- Auditability of privileged actions.

## 11.4 Media security

Property photographs should eventually use private or appropriately controlled object storage.

The system should consider:

- File size limits.
- File type validation.
- Actual file content validation.
- Safe filenames.
- Image processing.
- Malware scanning where appropriate.
- Access control.
- Upload authorization.
- Deletion policies.
- Storage lifecycle management.

Never expose private storage credentials in frontend code.

## 11.5 Application security

Security review should cover:

- Cross-site scripting.
- Cross-site request forgery.
- SQL injection.
- Broken access control.
- Insecure direct object references.
- Session fixation.
- Rate-limit bypass.
- File upload abuse.
- Sensitive information leakage.
- Dependency vulnerabilities.
- Misconfigured deployment settings.

## 11.6 Privacy requirements

Before launch, establish:

- Privacy policy.
- Terms of use.
- Data retention policy.
- Account deletion process.
- Data access process.
- Data correction process.
- Reporting policy.
- Media retention policy.
- Appropriate handling of personal contact information.

Do not expose owners' private contact details by default without an approved product and privacy policy.

---

# PART 12 — DEPLOYMENT AND HOSTING CONTEXT

## 12.1 Current hosting platform

The recorded public hosting platform is **GitHub Pages**.

Website:

`https://missingo01.github.io/room-point/`

This is a GitHub Pages project site using the `github.io` domain.

It is not currently verified as deployed on Vercel.

## 12.2 GitHub Pages configuration

Recorded configuration:

- Static export.
- `output: "export"`.
- `basePath: "/room-point"`.
- `trailingSlash: true`.
- Image optimization disabled for static export.
- GitHub Actions-based deployment.
- HTTPS enforced.
- No custom domain recorded.

## 12.3 Hosting limitations

GitHub Pages serves static frontend output.

It cannot execute the Next.js server-side route handlers required for a complete backend.

Consequently, the production architecture must eventually use one of these approaches:

**Option A — Static frontend plus separate backend**

- Frontend hosted on GitHub Pages.
- Backend hosted separately.
- Database hosted independently.
- Frontend communicates with backend over authenticated HTTPS APIs.

**Option B — Server-capable application hosting**

- Host the application on a platform that supports the required server-side Next.js functionality.
- Vercel is a previously discussed target.
- Connect a production database and authentication service.
- Configure environment variables and deployment protection appropriately.

The final architecture should be selected before backend integration.

## 12.4 Vercel status

Vercel compatibility has been an important project consideration.

However:

- Vercel is not confirmed as the active hosting provider.
- A production Vercel deployment is not confirmed.
- No claim should be made that production backend functionality is hosted on Vercel.

## 12.5 Deployment links

GitHub Pages:

`https://missingo01.github.io/room-point/`

Repository:

`https://github.com/missingo01/room-point`

Actions:

`https://github.com/missingo01/room-point/actions`

Pages settings:

`https://github.com/missingo01/room-point/settings/pages`

CI workflow:

`https://github.com/missingo01/room-point/actions/workflows/ci.yml`

Pages workflow:

`https://github.com/missingo01/room-point/actions/workflows/deploy-pages.yml`

---

# PART 13 — GIT AND VERSION CONTROL HANDOVER

## 13.1 Repository identity

- Repository owner: `missingo01`
- Repository name: `room-point`
- Visibility: Public, according to the last recorded check.
- Default branch: `main`.
- Local working directory: `C:\PiJi`.

## 13.2 Recorded branches

Main:

`main`

Feature branch:

`feature/room-point-page-completion`

## 13.3 Recorded feature commit

Commit:

`8edad8f57ad25ad4b7c89eab5ab965c334145b89`

Message:

`Complete Room Point frontend prototype flows and QA`

## 13.4 Recorded pull request

Pull request:

`https://github.com/missingo01/room-point/pull/1`

The last recorded status was:

- Open.
- Clean.
- Not merged.

Do not assume it has subsequently been merged.

## 13.5 Recorded CI run

Feature branch CI run:

`50372152471`

Job ID:

`155401601959`

Job:

`Lint, type-check, build and browser acceptance`

Recorded outcome: Passed.

CI URL:

`https://github.com/missingo01/room-point/actions/runs/50372152471`

## 13.6 Recorded Pages deployment

Last recorded successful main deployment:

`50363345975`

Deployment URL:

`https://github.com/missingo01/room-point/actions/runs/50363345975`

Recorded deployed main commit:

`e26915c7f27a48b83d425e9797ba083fde879f96`

The feature commit was not recorded as merged or deployed at that time.

These identifiers are historical records and should be checked against GitHub before making new deployment decisions.

## 13.7 Git commands

Check current repository status:

```bash
git status
```

Check current branch:

```bash
git branch --show-current
```

List branches:

```bash
git branch -a
```

Check remotes:

```bash
git remote -v
```

Check recent commits:

```bash
git log --oneline -15
```

Fetch remote updates:

```bash
git fetch origin
```

Check differences from main:

```bash
git diff main...HEAD
```

Check latest remote main:

```bash
git log origin/main --oneline -10
```

Do not push, merge, rebase, reset, or overwrite project history without an explicit decision.

---

# PART 14 — ENVIRONMENT AND CONFIGURATION

## 14.1 Recorded environment variables

This is the original variable inventory. Use the [Stage 1.2 environment contract](ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md) and its separate frontend and Edge Function templates for current configuration.

The following variables were recorded in the earlier `.env.example`:

| Variable | Recorded purpose |
|---|---|
| `NEXT_PUBLIC_APP_URL` | Public application URL |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public Supabase key |
| `TEST_DATABASE_URL` | Test database connection |
| `SUPABASE_PRIVATE_PHOTO_BUCKET` | Private photograph storage bucket |
| `PHOTO_MAX_FILES_PER_REVISION` | Photograph count limit |
| `PHOTO_MAX_FILE_SIZE_BYTES` | Photograph size limit |
| `SUPABASE_DB_URL` | Database connection configuration |

Recorded example values:

- `NEXT_PUBLIC_APP_URL`: `http://localhost:3000`
- `PHOTO_MAX_FILES_PER_REVISION`: `5`
- `PHOTO_MAX_FILE_SIZE_BYTES`: `5242880`

Supabase-related values and test database configuration were previously blank.

These are example settings, not proof of an active backend connection.

## 14.2 Secret management

Never commit:

- Database passwords.
- Service-role keys.
- Authentication secrets.
- Private API tokens.
- Storage credentials.
- Deployment tokens.
- Private signing keys.

Never expose privileged credentials through `NEXT_PUBLIC_*` environment variables.

## 14.3 Local development

Recorded local development URL:

`http://localhost:3000`

Recorded Playwright server URL:

`http://127.0.0.1:3100`

Recorded commands:

```bash
npm ci
npm run dev
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```

Run the commands from the repository root after checking the actual package scripts.

---

# PART 15 — QUALITY ASSURANCE AND TESTING

## 15.1 Recorded test tooling

- Playwright.
- Frontend linting.
- Type checking.
- Production build validation.
- Browser acceptance tests.

## 15.2 Recorded test count

The latest recorded frontend test suite contained 43 Playwright tests.

This is a historical test count and should be verified against the current repository.

## 15.3 Testing areas

The project should be tested across:

### Public experience

- Homepage.
- Navigation.
- Residential discovery.
- Commercial shop discovery.
- Filters.
- Sorting.
- Pagination.
- Listing details.
- About page.
- Contact page.

### Authentication interface

- Sign-in interface.
- Registration interface.
- Password recovery interface.
- Form validation.
- Error states.

These screens are interface previews, not proof of production authentication.

### Student experience

- Student dashboard.
- Enquiry creation.
- Enquiry history.
- Enquiry detail.
- Owner response visibility.
- Reporting interface.

### Owner experience

- Owner dashboard.
- Listing creation.
- Listing preview.
- Listing editing.
- Listing pause.
- Listing revision.
- Enquiry inbox.
- Enquiry response.

### Moderator experience

- Listing review queue.
- Listing approval.
- Listing rejection.
- Listing hiding.
- Report review.
- Report resolution.
- Audit view.

### Responsive testing

- Desktop.
- Tablet.
- Mobile.

### Production backend testing

Future tests must include:

- Authentication.
- Authorization.
- Database constraints.
- Cross-user access prevention.
- API validation.
- Upload security.
- Concurrent updates.
- Transaction handling.
- Rate limits.
- Audit logging.
- Backup restoration.

---

# PART 16 — FUTURE BUSINESS MODEL AND MONETIZATION

## 16.1 Business direction

Room Point has been discussed as a subscription-based room-rental application.

The broader idea is to create a marketplace that can eventually generate revenue through property-owner services or other approved commercial offerings.

However, the final pricing and monetization structure should not be assumed to be finalized.

## 16.2 Potential monetization options

Possible models to evaluate:

1. Free basic owner listings.
2. Paid listing subscriptions.
3. Premium owner accounts.
4. Featured property placement.
5. Additional listing capacity.
6. Subscription-based commercial shop listings.
7. Optional property promotion services.

These are business possibilities, not confirmed live features.

## 16.3 Monetization decisions still required

Before implementation, determine:

- Who pays: owner, tenant, or both?
- Whether free listings are allowed.
- Whether owners pay per listing or by subscription.
- Subscription duration.
- Listing limits.
- Premium listing benefits.
- Refund policy.
- Cancellation policy.
- Payment failure handling.
- Invoice and receipt requirements.
- Tax and legal obligations.
- Whether commercial shops use separate pricing.

## 16.4 Payment integration

No production payment gateway is confirmed.

Do not create a payment workflow that suggests money is being collected unless the gateway, backend verification, order lifecycle, refunds, and reconciliation are actually implemented.

---

# PART 17 — MULTI-CITY EXPANSION

## 17.1 Expansion objective

The product should eventually support additional cities without requiring major architectural changes.

Meerut is an initial demonstration context, not a permanent limitation.

## 17.2 Location hierarchy

A possible location model:

- Country.
- State.
- City.
- Locality.
- Sub-locality.
- Landmark.

The final hierarchy should match the actual search and property requirements.

## 17.3 Location management

A future administrative interface may allow authorized administrators to:

- Add cities.
- Add localities.
- Disable unsupported locations.
- Correct locality names.
- Manage aliases.
- Review location coverage.

## 17.4 Search considerations

Future search improvements may include:

- City-based search.
- Locality-based search.
- Landmark search.
- Location suggestions.
- Distance-based discovery.
- Map-based browsing.
- Geospatial filtering.

Map functionality should not be assumed to exist until implemented and tested.

---

# PART 18 — MEDIA AND PROPERTY PHOTOGRAPHS

## 18.1 Media requirements

Property photographs are important to the rental discovery experience.

The system should eventually support:

- Multiple photographs per listing.
- Cover image selection.
- Image ordering.
- Image replacement.
- Image deletion.
- Image previews.
- Upload validation.
- Media moderation.

## 18.2 Recorded image configuration

Previously recorded example configuration:

- Maximum files per revision: 5.
- Maximum file size: 5,242,880 bytes.

These are example values from `.env.example`, not necessarily final business rules.

## 18.3 Media processing

Potential production requirements:

- Resize large photographs.
- Generate thumbnails.
- Optimize image formats.
- Preserve aspect ratio.
- Remove unsafe metadata where appropriate.
- Validate image contents.
- Avoid exposing internal storage paths.

## 18.4 Media storage

The planned direction includes private object storage.

Supabase Storage was considered in the configuration, but it is not confirmed as configured.

---

# PART 19 — OPERATIONAL REQUIREMENTS

## 19.1 Monitoring

A production system should monitor:

- Application availability.
- Backend errors.
- Database availability.
- API response times.
- Authentication failures.
- Upload failures.
- Enquiry failures.
- Moderation backlog.
- Deployment failures.
- Resource consumption.

## 19.2 Logging

Logs should help developers diagnose problems without unnecessarily recording sensitive personal information.

Important operational events may include:

- Authentication events.
- Listing submissions.
- Listing moderation decisions.
- Enquiry creation.
- Owner responses.
- Report resolutions.
- Administrative changes.
- Deployment failures.

## 19.3 Backups

Production planning should include:

- Database backups.
- Backup retention.
- Recovery procedures.
- Restoration testing.
- Storage backup strategy.
- Access restrictions.
- Recovery objectives.

A backup is not considered reliable until restoration has been tested.

## 19.4 Incident response

A future operational runbook should define how to respond to:

- Application outages.
- Database outages.
- Unauthorized account access.
- Suspicious listing activity.
- Data exposure.
- Failed deployments.
- Corrupted records.
- Storage failures.

---

# PART 20 — DEVELOPMENT PHASES AND IMPLEMENTATION ROADMAP

The following is a suggested high-level roadmap. It must be reconciled with the existing backend master documentation and any approved project blueprint.

## Phase A — Product and architecture verification

- Verify the product blueprint.
- Verify existing frontend functionality.
- Finalize user roles.
- Finalize listing types.
- Finalize listing fields.
- Finalize enquiry lifecycle.
- Finalize moderation lifecycle.
- Finalize business rules.
- Select production hosting architecture.
- Finalize database design.

## Phase B — Backend foundation

- Establish backend project structure.
- Configure PostgreSQL.
- Implement database models.
- Implement migrations.
- Configure secure environment variables.
- Configure database access.
- Add automated tests.
- Configure development and production environments.

## Phase C — Authentication and authorization

- Registration.
- Login.
- Logout.
- Password recovery.
- Session management.
- Role assignment.
- Permission checks.
- Account status handling.
- Secure staff provisioning.

## Phase D — Listing management

- Residential listing creation.
- Commercial listing creation.
- Listing retrieval.
- Listing updates.
- Listing pause.
- Listing revision.
- Listing status management.
- Owner authorization.
- Listing history.

## Phase E — Discovery integration

- Search API.
- Residential filters.
- Commercial filters.
- Sorting.
- Pagination.
- Listing detail API.
- Location data.
- Frontend API integration.

## Phase F — Enquiry system

- Enquiry creation.
- Enquiry retrieval.
- Owner inbox.
- Owner responses.
- Enquiry history.
- Status management.
- Access control.
- Spam prevention.

## Phase G — Moderation and reports

- Moderation queue.
- Approval.
- Rejection.
- Hiding.
- Listing revisions.
- User reports.
- Report resolution.
- Audit history.

## Phase H — Media and storage

- Secure upload.
- Media validation.
- Private storage.
- Image processing.
- Thumbnail generation.
- Image access controls.
- Deletion lifecycle.

## Phase I — Payments and monetization

Only after business rules are approved:

- Subscription plans.
- Payment gateway.
- Payment verification.
- Subscription lifecycle.
- Refund handling.
- Billing history.
- Owner plan management.

## Phase J — Production readiness

- Security audit.
- Privacy review.
- Performance testing.
- Backup configuration.
- Recovery testing.
- Monitoring.
- Deployment automation.
- Production acceptance tests.
- Launch checklist.

---

# PART 21 — IMPORTANT PROJECT DECISIONS AND CONSTRAINTS

## 21.1 Current project naming

The overall project is Room Point.

Roommx has appeared as a frontend-facing name during development.

The exact branding decision should be finalized before public marketing and production launch.

Do not assume that the repository has been renamed.

## 21.2 GitHub Pages is the recorded active hosting platform

The currently recorded public URL is:

`https://missingo01.github.io/room-point/`

Do not describe the website as currently hosted on Vercel without verifying a new deployment.

## 21.3 Vercel compatibility

Vercel was considered as a future deployment target.

The production architecture should account for server-side functionality if Vercel is selected.

## 21.4 No active production backend

Do not describe local browser-state workflows as real backend functionality.

## 21.5 No verified production Supabase configuration

Supabase-related environment variables were previously blank.

Do not claim that authentication, PostgreSQL, or object storage is connected.

## 21.6 No verified live payment system

The subscription business direction does not establish that payment processing is implemented.

## 21.7 No fabricated API endpoints

The API directory contains a README placeholder.

Any future endpoint list must be labelled as proposed until implemented and tested.

## 21.8 No unauthorized repository changes

Documentation and development work should not automatically merge pull requests or push changes to GitHub.

---

# PART 22 — PROJECT FILES AND DOCUMENTATION STRUCTURE

The documentation directory is:

`C:\PiJi\instructions`

The four intended master documents are:

1. `ROOM_POINT_FRONTEND_MASTER_DOCUMENTATION.md`
2. `ROOM_POINT_BACKEND_MASTER_DOCUMENTATION.md`
3. `ROOM_POINT_REMAINING_PROJECT_DETAILS.md`
4. `ROOM_POINT_BACKEND_DATABASE_DEVELOPMENT_PLAN.md`

## 22.1 Frontend master documentation

This document should remain the main reference for:

- Frontend routes.
- Frontend components.
- Implemented screens.
- User-interface workflows.
- Frontend architecture.
- Browser-local state.
- Frontend test results.
- Build and deployment configuration.

## 22.2 Backend master documentation

This document should remain the main reference for:

- Backend architecture.
- Authentication.
- Authorization.
- Database schema.
- API design.
- Listing lifecycle.
- Enquiry system.
- Moderation.
- Reports.
- Storage.
- Security.
- Backend implementation phases.

## 22.3 Remaining project details

This document serves as the broader product and handover reference for:

- Product purpose.
- Business context.
- User journeys.
- Property categories.
- Functional requirements.
- Operational requirements.
- Business model considerations.
- Expansion requirements.
- Development decisions.
- Project history.
- Future implementation priorities.
- Cross-document references.

The four documents should be maintained consistently.

If a feature changes, update the appropriate master document and record any cross-document implications.

## 22.4 Backend and database development plan

`ROOM_POINT_BACKEND_DATABASE_DEVELOPMENT_PLAN.md` is the execution plan for:

- GitHub Pages-compatible backend architecture.
- Environment and provider decisions.
- Database migrations and schema stages.
- Authentication and authorization.
- Listing, media, moderation, enquiry, and reporting implementation.
- Static-frontend API integration.
- CI, security, operations, release, rollback, and production-readiness gates.

---

# PART 23 — PHASE 0 DECISIONS AND PHASE 1 EXECUTION ITEMS

The Phase 0 decision set is complete and is recorded in:

`instructions/ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`

That handoff freezes the hosting boundary, Supabase provider/region/plan, Auth/OAuth method, RLS and private Storage requirements, residential and separate-shop backend v1 scope, launch geography, address/contact/privacy policy, verification language, enquiry/reply/report behavior, retention/deletion, monetization, and the external API contract.

The remaining items below are implementation or production-readiness work. They are not unresolved Phase 0 choices.

| Item | Frozen Phase 0 position | Phase 1 or launch action |
|---|---|---|
| Product name | Backend documentation uses Room Point; Roommx remains the current frontend label | Finalize public branding separately |
| Initial launch geography | Meerut, Uttar Pradesh; IIMT-area configured localities | Seed and validate locality configuration |
| Commercial listings | Included in backend v1 as a separate `shop` domain | Implement and test separately from residential categories/projections |
| Monetization | Deferred; no payments/subscriptions in v1 | Revisit after product and legal review |
| Authentication | Supabase Auth service with demo-only access in the current release | Configure Google when the final release is ready |
| Database/API/storage | Supabase PostgreSQL, Edge Functions, private Storage | Provision projects, migrate, and test |
| Hosting | Static GitHub Pages frontend plus external HTTPS backend | Keep Pages deployment green during integration |
| Admin/staff | No public admin registration; backend provisioning required | Implement membership provisioning and revocation |
| Location policy | City/locality only; no exact address or precise GPS | Enforce fields and public projection |
| Verification claim | “Reviewed for publication,” never independent verification | Apply copy consistently in UI/API |
| Account deletion/retention | Frozen in Phase 0 handoff | Implement jobs, holds, and privacy notice |
| Monitoring/operations | Free-plan quotas, manual encrypted backups, spend cap, and recovery posture frozen | Configure alerts, restore rehearsal, and runbooks |
| Terms/privacy | Required before real-user onboarding | Prepare and review legal copy |

---

# PART 24 — DEFINITION OF PRODUCTION READINESS

Room Point should not be declared production-ready merely because its frontend screens work.

A production release should require all of the following.

## 24.1 Functional readiness

- User registration works.
- Login works.
- Logout works.
- Password recovery works.
- Role permissions work.
- Listings persist.
- Listing search works.
- Enquiries persist.
- Owner responses persist.
- Moderation works.
- Reports work.
- Media uploads work.
- Administrative operations work where included.

## 24.2 Security readiness

- Authentication is secure.
- Authorization is enforced server-side.
- Private information is protected.
- Uploads are validated.
- Secrets are protected.
- Database permissions are correct.
- Cross-user access is prevented.
- Security tests pass.

## 24.3 Operational readiness

- Production hosting is configured.
- Database is configured.
- Environment variables are configured.
- Monitoring is available.
- Backups are enabled.
- Restoration is tested.
- Error handling is implemented.
- Deployment rollback is understood.

## 24.4 Legal and policy readiness

- Terms of use are available.
- Privacy policy is available.
- Data retention is defined.
- Reporting policy is defined.
- User support process is defined.
- Relevant legal and regulatory requirements have been reviewed.

## 24.5 Acceptance readiness

- Browser acceptance tests pass.
- Backend tests pass.
- Integration tests pass.
- Mobile testing is complete.
- Security review is complete.
- Production smoke tests pass.

---

# PART 25 — INSTRUCTIONS FOR FUTURE DEVELOPERS AND AI CODING AGENTS

Anyone continuing the Room Point project should follow these instructions.

## 25.1 Understand the existing implementation first

Before modifying anything:

1. Inspect the repository.
2. Read the README.
3. Read the frontend master documentation.
4. Read the backend master documentation.
5. Read this remaining-project-details document.
6. Inspect the current Git branch.
7. Inspect the Git working tree.
8. Inspect the existing routes.
9. Inspect the actual components.
10. Inspect package scripts and dependencies.
11. Inspect the current deployment workflows.

Do not assume that historical documentation perfectly matches the latest repository.

## 25.2 Never invent implementation status

Clearly distinguish:

- Implemented.
- Implemented locally.
- Demonstration-only.
- Partially implemented.
- Planned.
- Not started.
- Blocked.
- Requires verification.

## 25.3 Preserve existing functionality

Before changing an existing feature:

- Understand its current behaviour.
- Identify its dependencies.
- Check existing tests.
- Preserve existing routes where possible.
- Avoid unnecessary rewrites.
- Avoid removing working functionality without approval.

## 25.4 Maintain Git discipline

Before making changes:

```bash
git status
git branch --show-current
git remote -v
```

After making changes:

```bash
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```

Only run commands that exist in the current project scripts.

Review the resulting diff before committing.

Do not merge or push without explicit authorization.

## 25.5 Keep documentation accurate

Whenever a feature is changed:

- Update its implementation status.
- Update relevant route documentation.
- Update relevant API documentation.
- Update database documentation where necessary.
- Update security requirements.
- Update test information.
- Update deployment instructions if affected.

## 25.6 Do not introduce unnecessary technology

Use the established project architecture unless there is a clear technical reason to change it.

Do not add unnecessary services, dependencies, paid platforms, or infrastructure.

Any new service should have:

- A clear purpose.
- Cost implications.
- Security implications.
- Operational requirements.
- An integration plan.

## 25.7 Protect the existing repository

Do not:

- Delete project directories without checking their contents.
- Overwrite environment files.
- Expose credentials.
- Commit private secrets.
- Rewrite Git history unnecessarily.
- Replace existing workflows without review.
- Deploy untested production changes.

---

# PART 26 — FINAL PROJECT STATUS SNAPSHOT

The following is the last recorded project snapshot available in the project context. It must be refreshed against the actual repository before being used as a current status report.

| Area | Recorded status |
|---|---|
| Product concept | Defined |
| Residential rental discovery | Frontend prototype implemented |
| Commercial shop directory | Frontend prototype implemented |
| Public pages | Implemented within prototype scope |
| Student dashboard | Implemented within prototype scope |
| Owner dashboard | Implemented within prototype scope |
| Moderator dashboard | Implemented within prototype scope |
| Admin routes | Disabled |
| Authentication screens | UI previews, not production authentication |
| Enquiry workflows | Frontend demonstration workflows |
| Listing workflows | Frontend demonstration workflows |
| Moderation workflows | Frontend demonstration workflows |
| Browser-local persistence | Used for demonstration workflows |
| Production authentication | Project provisioned; Auth configuration and environment keys pending |
| Production PostgreSQL | Project provisioned; repository migration not yet applied |
| Production API | Edge Function source exists; remote deployment pending |
| Production object storage | Private bucket/policies defined in migration; remote application pending |
| Production payment gateway | Not confirmed |
| Frontend test suite | 43 Playwright tests currently present; GitHub CI passed for commit `7bb54dc` |
| GitHub CI | Passed for current main commit `7bb54dc` |
| GitHub repository | Created |
| GitHub Pages | Configured and publicly hosted |
| Vercel production deployment | Not confirmed |
| Backend production readiness | Not ready |

---

# PART 27 — FINAL HANDOVER STATEMENT

Room Point is a rental discovery marketplace prototype with a broad functional frontend covering residential rentals, commercial shop discovery, student workflows, owner workflows, and moderation workflows.

The project has an established GitHub repository, a recorded GitHub Pages deployment, and separate frontend and backend master documentation.

The frontend prototype should be preserved as the foundation for the production application.

The next major engineering objective is to connect the existing frontend to a real backend with secure authentication, persistent PostgreSQL storage, server-side authorization, listing management, enquiries, moderation, reporting, and media storage.

The project must maintain a clear distinction between:

1. Features already implemented in the frontend.
2. Features simulated using browser-local state.
3. Backend features whose hosted deployment and verification are still pending.
4. Future business features outside the frozen Phase 0 scope that still require decisions.
5. Production infrastructure configuration and release work that remains for Phase 1.

No developer or AI coding agent should represent planned functionality as an existing production capability.

**The ultimate goal is to evolve Room Point from a complete frontend prototype into a secure, persistent, scalable rental marketplace without losing the existing product structure, workflows, or project history.**

---

**END OF DOCUMENT**

**Suggested filename:** `ROOM_POINT_REMAINING_PROJECT_DETAILS.md`  
**Save location:** `C:\PiJi\instructions\ROOM_POINT_REMAINING_PROJECT_DETAILS.md`

# PART 28 — HISTORICAL FRONTEND/BACKEND ALIGNMENT AUDIT

**Audit date:** 23 December 2026
**Audited commit:** `7bb54dc` — `Refresh homepage design and add handover documentation`

This audit matched the backend master documentation and this handover against the frontend under `app/`, the frontend acceptance suite, `package.json`, `.env.example`, the Next.js configuration, the repository backend baseline, Supabase dashboard evidence, and the GitHub Actions workflows. Its original findings describe the pre-provisioning snapshot at commit `7bb54dc`; the current Phase 0 status is recorded above and in the Phase 0 handoff.

## 28.1 Overall verdict

The backend instructions were substantively correct about the most important boundary at the time: the product was a static/browser-local frontend prototype, not a production backend. The repository now contains the Phase 0 migration, RLS scaffold, Edge Function source, private Storage rules, Auth/API adapter, and hosted-project evidence; none of those hosted services are claimed callable until Phase 1 deployment and testing finish.

The following are implemented only as frontend demonstrations:

- Residential discovery and listing details.
- Separate commercial shop discovery.
- Owner listing creation, editing, preview, submission, pause, and re-review flows.
- Moderator listing decisions, report resolution, and audit-history screens.
- Student enquiries, owner responses, enquiry closing, and private report submission.
- Browser-local demo persistence using `localStorage`.

These demonstrations must not be described as live backend capabilities.

## 28.2 Corrections and clarifications applied to this document

1. **Administrator access:** Admin route shells exist, but `/admin` and `/admin/sign-in` show an explicit backend-authentication lockout. The old browser-local admin dashboard component and local configuration reader remain as unreachable legacy source code; they are not an active admin system and must not be treated as authorization.
2. **Listing-state terminology:** The frontend displays **Pending review**. A future backend may normalize this to `pending_review`; the phrase **Pending moderation** is conceptual documentation language only.
3. **Address privacy:** The current owner wizard collects city and broad locality only and tells users not to enter an exact house number, street address, or personal contact details. A full-address field is a future product decision and is not part of the current frontend behavior.
4. **Commercial scope:** Shop creation and `/shops` discovery exist in the frontend prototype. Phase 0 now includes shops as a separate backend `shop` domain; shop data must not be added to the residential category enum or residential browse projection.
5. **Current evidence:** The repository contains 43 Playwright acceptance tests, the two Free Mumbai projects are provisioned, and the Phase 0 baseline is recorded in the hosted-state verification. Remote migrations/functions remain pending.

## 28.3 Frontend behavior the backend must preserve

When backend work begins, it must preserve these observed prototype invariants unless an approved product decision explicitly changes them:

- Only published, visible, available residential listings appear in `/listings`; Shop records remain in `/shops`.
- A published listing remains publicly visible through its previously approved snapshot while a new revision is pending review.
- Rejecting a revision keeps the prior approved version public and records the rejection reason.
- Paused, unavailable, and hidden listings are not public and must be resubmitted for review before becoming public again.
- A student report is private to the moderation workflow and does not expose reporter identity in the public listing experience.
- Student enquiries and owner responses are participant-scoped workflows; browser-local records are only synthetic demonstrations today.
- Exact private addresses and personal contact details are not displayed in public listing views.
- Admin controls remain unavailable until server-side authentication, staff provisioning, authorization, persistence, and audit logging exist.

## 28.4 Items still requiring backend implementation or verification

The frontend match does not reduce the backend work still listed in the backend master documentation. The following remain unimplemented or unverified:

- Authenticated identity and session lifecycle.
- Server-derived roles, owner/resource checks, and staff membership provisioning.
- Applying and testing the PostgreSQL schema, migrations, constraints, and RLS in each environment.
- Deploying and staging-testing the listing, revision, moderation, enquiry, report, and audit services.
- Applying the private media bucket/rules and validating authorized delivery.
- Enabling and testing rate limiting, concurrency controls, idempotency, telemetry, backup, restore, privacy, and retention operations.
- Completing production hosting configuration for the external server-side functionality.
- Implementing the already-frozen shop domain, address/contact policy, monetization deferral, maps decision, and launch geography.

This audit confirms alignment of the current frontend with the backend plan; it does not certify production readiness or authorize real-user onboarding.
