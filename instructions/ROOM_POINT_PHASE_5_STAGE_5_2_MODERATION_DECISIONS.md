# Phase 5 Stage 5.2 — Server-side moderation decisions

Status: **requested `9809492` publication and protected staging deployment succeeded; complete hosted Stage 5.2 acceptance is blocked by an audit-table grant mismatch.** Owner-approved `9809492` is on main and deployed in staging, with all fourteen publication checks and all sixteen protected-run jobs passed. Hosted source, health, gates, strict lint and verified encrypted backups passed. The hosted policy suite stopped at missing authenticated audit SELECT; it is not accepted as a complete pass. Forward migration `20261228023500` is prepared locally and awaits a new explicit publishing/staging migration-only decision. No frontend login, owner/staff dashboard, Pages API mode or upload gate is activated. Production remains unchanged.

## Protected release and remaining acceptance gate

- Exact payload: `9809492a6df82db7167ce447b3a71a82e1a93483`, published from `17a68f9` by normal fast-forward.
- [Publication CI 52209190598](https://github.com/missingo01/room-point/actions/runs/52209190598): all fourteen checks passed.
- [Protected staging run 52209460185](https://github.com/missingo01/room-point/actions/runs/52209460185): all sixteen jobs passed, attempt 1. Deployment job `161451922326` logged exact source at `02:32:22Z`, applied `20261228023000` at `02:32:29Z` and completed at `02:33:00Z` on 28 December 2026 UTC.
- Staging: twelve migrations, ACTIVE API v7/retention v3/processor v2; private buckets, 50,000,000-byte budget, fifteen-minute cleanup and uploads false. Unchanged retention/processor bundles retain their provider versions. Signup/email/Google and frontend real login remain disabled; Pages remains mock.
- Independent hosted verification passed all thirteen executable files plus exact processor WASM, strict public/private lint, validated links/RPC grants, private base rows, health 200, expected CORS and anonymous/private/no-store controls. Original counts remain one synthetic owner/two drafts, zero staff/reports/revisions/media/objects/uploads/variants.
- Full hosted policy acceptance **failed**: 532 assertions completed before SQL `42501` on authenticated SELECT from `audit_events`. The transaction rolled back. Read-only inspection confirmed SELECT absent and residual TRUNCATE grants present for anon/authenticated/service_role. No live synthetic Auth/session rehearsal was started.

Correction `20261228023500_explicit_audit_privileges.sql` explicitly revokes all audit-table grants from PUBLIC/anon/authenticated/service_role, then grants authenticated SELECT under existing staff/conflict RLS and service_role INSERT for existing Edge writers. It changes no API/frontend code or RLS predicate. No applied migration is edited, no hosted grant is patched manually and no assertion is weakened. Five new privilege assertions bring the local matrix to **557**; the full **81** integration nodes passed again with zero skips. Fresh/upgrade/repeat rehearsals passed, including explicit reproduction of the hosted ACL drift, strict application lint, twelve query-plan checks and preservation of existing reports/data. The correction is not published/applied until separately approved because the prior approval named `9809492`.

Production remains Phase 4: ten migrations through `20261227080000`, ACTIVE API v4/retention v2/processor v1 and the same bundles/timestamps, function/RLS fingerprints and zero domain/identity/media counts as before. Both hosted Auth/API health checks returned 200; signup/email/Google remain off. CORS remains `http://localhost:3001` for staging and `https://missingo01.github.io` for production. No production mutation, secret rotation or deployment occurred.

## Verified encrypted exports

Both sets passed original-byte decryption comparison, encrypted byte/hash checks and independent in-memory SQL/COPY structure validation. No plaintext export or credential was written/printed. Direct CLI database operations ran serially.

| Export | Directory beneath `%LOCALAPPDATA%/RoomPoint/backups/staging/ggoqxphkqmivoikxolgt/` | Encrypted bytes, roles/schema/data |
| --- | --- | --- |
| Before deployment | `20261228T022415726Z` | 518 / 158806 / 72054 |
| After deployment | `20261228T023941392Z` | 518 / 172486 / 72198 |

The pre-export schema has the queue but no decision RPC; the post-export includes the decision RPC, shared approval guard and existing media provenance. Full per-file SHA-256 metadata is in the [release evidence](evidence/PHASE_5_STAGE_5_2_STAGING_RELEASE.json). These are Windows-account-bound database exports; Storage bytes/provider secrets and complete restore/off-site portability remain separate recovery work. The circular listing/revision FK dump warning is preserved; no full restore rehearsal is claimed.

## Verification of the forward correction

The local correction passes 557 policy assertions, 81 full integration nodes, lint/types and append-only history checks. Fresh/upgrade/repeat strict schema checks, three strict public/private lint rehearsals and twelve query-plan checks passed. The upgrade harness explicitly removes the local authenticated audit SELECT and restores residual TRUNCATE permissions at the `20261228023000` baseline, then requires the forward migration to restore least privilege while preserving existing synthetic data/reports. The prepared eight-group fixed-staging probe passed syntax checks only and deliberately retains its audit SELECT preflight and RLS assertions; execution waits for the protected correction. Source for the currently deployed API remains exact `9809492`.

Documentation checkpoint `36211cc` is published on main with the actual deployment results and remaining blocker. The next approval concerns only the separate local audit correction: publish its candidate, run all protected CI gates, then staging `migrations_only=true`. That path skips Edge/retention/media deployment and Vault/configuration changes. Production and the currently deployed `9809492` Edge bundles remain unchanged.

The following sections preserve the implementation contract and original local `9809492` acceptance; the release status above supersedes their former pending-publication checkpoint.

## Requirement mapping and chosen workflow

`POST /v1/moderation/listings/{id}/decisions` accepts a typed command with `action`, `expected_state`, `revision_id`, `listing_version`, `revision_version`. It accepts no actor/role, snapshot, owner ID, storage path or publication pointer. All state decisions use the verified caller JWT, not a service-role actor argument.

| Plan operation | Implemented behavior |
| --- | --- |
| Approve | Only the current canonical pending revision; validate snapshot, active matching location and Phase 4 photo provenance/approval; atomically switch the approved public pointer. An unavailable snapshot stays unavailable. |
| Reject with reason | Reject pending revision, retain the old public snapshot for a published edit; initial submission becomes rejected. Owner-readable reason is stored on the private revision. |
| Hide | Require reason and current revision anchor; reject a pending proposal and set hidden, making public listing/media authority unavailable. |
| Restore/reopen | Both enter paused from hidden/paused/unavailable/rejected; neither republishes. No pending proposal may exist. Fresh owner submission plus independent review is required. |
| Resolve report | Require open matching report, its positive current version, private reason, resolved/dismissed outcome and independent staff; never implicitly change listing visibility. |
| Keep unavailable | Require reason; reject the pending proposal and set unavailable. A stale approval cannot reverse the decision. |

All commands verify live staff membership and provider/profile status, independent reviewer, current parent lifecycle, exact same-listing revision, listing/revision versions and transactional locks. Report authors cannot resolve their own reports; listing owners cannot use staff privileges to decide their own listing. Publication/lifecycle decisions require a canonical revision, active owner and non-archived/non-deleted listing. Report resolution can continue for archived/deleted listings, inactive owners and legacy schema-0 revisions with the matching anchor; it changes only the complaint and audit. The listing-wide anchor is current pending revision, otherwise published revision, otherwise latest canonical revision number (latest existing legacy revision is also accepted for report resolution). This makes a stale or unrelated revision a conflict rather than permission to decide a different proposal.

The restore/reopen choice preserves the existing fresh-review publication invariant and does not manufacture owner attestation. New owner submissions continue to use the existing service-protected domain writer until authenticated writer/frontend work is separately approved.

## Execution and privacy

Edge verifies session/live authorization → staff gate → no query parameters and JSON-only body → bounded 4096-byte read/strict command whitelist → per-staff 30/minute fail-closed rate store → caller-JWT `public.moderation_decision()` → actor account/listing/revision/membership/report locks → authoritative current state/versions/target → decision and one audit → safe response whitelist.

The RPC has fixed empty search path and EXECUTE only for `authenticated`; PUBLIC/anon/service_role are revoked. Its actor is exclusively `auth.uid()`. Direct authenticated Data API calls recheck live staff and every database precondition independently of Edge. The Edge limiter is an API control; direct guarded staff RPC calls retain database authorization/state/lock protection.

Success returns only listing/revision/public-pointer/report IDs, current versions and lifecycle/report state. No report explanation, reporter/owner/contact identity, private reason, arbitrary snapshot, Storage path or signed capability is returned. Reasons live in the protected revision/report/audit reason columns, not safe audit metadata. Existing student-reporters retain read access to their own complaint and resolution explanation under RLS, so resolution text must not contain confidential internal notes. Independent staff can read reports; a staff listing owner cannot read other people's complaints about that property. The audit records actor/live role, entity/revision, correlation UUID, versions and before/after state. All decision writes and audit are one database transaction. Stale retries return conflict; reload after an uncertain response instead of blindly repeating the command. No separate idempotency store is introduced for versioned decisions.

Every moderation response, including denial/error/preflight, is private/no-store. Errors are sanitized: malformed 400, no session 401, unauthorized 403, stale/lifecycle 409, invalid publication evidence 422, rate limit 429 with Retry-After, unavailable authorization/rate/database 503. No new paid provider, service or package is introduced.

## Migration and required acceptance

Forward migration `20261228023000_moderation_decisions.sql` adds the guarded command, report version/bump trigger, shared legacy/new approval guard and report/audit conflict predicates. Previously accepted migrations remain unchanged. Fresh/Stage 5.1/original-baseline upgrade/repeat rehearsals verify privileges/constraints and preserve an existing report with initial version 1 and verbatim explanation.

The existing required authorization CI job includes new decision units, rollback pgTAP and real disposable Auth/Data API/Edge tests. Focused `npm run test:moderation` runs queue and decision HTTP suites plus all policies. Full `npm run test:authorization` prevents silently skipped acceptance. Existing publication, authorization, media and static Pages checks remain enabled. The deployed executable comparator includes the new decision helper.

Commands used for verification:

```powershell
npm run test:backend
npm run test:auth
npm run lint
npm run typecheck
pwsh -NoProfile -File scripts/verify-migrations.ps1 -BaseRef 17a68f9
npm run test:authorization
npm run build:pages
npm run verify:pages
```

Only synthetic disposable identities and SQL media metadata are used for decision tests; no new claim of image-byte processing is based on those fixtures. Public hosted signup/email/Google and uploads stay disabled. Production receives read-only boundary verification only.

## Observed verification and release boundary

| Verification | Observed result |
| --- | --- |
| Backend units | 17/17 passed |
| Auth/session units | 11/11 passed; disabled facade makes no network requests |
| Required full authorization acceptance | 81/81 real Auth/Data API/Edge integration nodes passed, zero skipped |
| New live decision coverage | All 27 subcases passed; includes actual simultaneous approve/reject with exactly one success/one conflict |
| Database/RLS pgTAP | 552 assertions in ten files passed: original 256 unchanged plus 296 decision/audit assertions; rollback passed |
| Media regression within full gate | Existing normalization/upload/security lifecycle and four unique-worker format/boundary benchmark jobs passed |
| Source-comparator units | Three passed; executable comparison now covers thirteen source files when deployed |
| Lint/TypeScript | Final checks passed |
| API contract/operator verifier | OpenAPI parsed with closed decision schemas; PowerShell verifier parsed without errors |
| Pages build/boundary/environment/privacy | Passed: ten required routes, 39 browser chunks, 292 files, six boundary units, 242 documents free of private media |
| Append-only/fresh/upgrade/repeat migration | Passed against frozen final source: fresh, Stage 5.1 and original-baseline upgrades, repeat/idempotency, strict public/private lint, twelve query plans and existing-report preservation |
| Hosted protected CI / Stage 5.2 apply | Exact `9809492` deployed successfully; full hosted acceptance is blocked as recorded above |

Local live tests cover missing/forged identities, anonymous/service/nonstaff RPC denial, exact actor binding, body/query/size/type validation, reasons, stale/cross-listing revisions, live suspension/provider bans/revocation without refreshing JWTs, initial/shop/edit approvals, initial/edit rejection, provenance failure rollback, actual staff concurrency, hide/reopen plus fresh owner submission, every restore state, pending/public/latest anchor order, keep-unavailable, report reason/version/outcome/relationship/author guards, duplicate resolution, 30th/31st request boundary, fail-closed 503 and exact limiter restoration, safe output and unchanged media gate/objects. Rollback pgTAP additionally verifies failed audit insertion rolls back every publication/report write, archived/deleted/inactive-owner/schema-0 report resolution, and owner/staff report/audit privacy with independent-staff and unrelated-audit positive controls.

Hosted **read-only** baseline: staging latest `20261227180000`, one synthetic owner/two drafts, zero staff/objects, private buckets and uploads false. Production latest `20261227080000`, zero users/listings/staff/objects, no decision RPC and uploads false. At `02:07:58Z` staging and `02:08:05Z` production, Auth/API health were 200 and signup was disabled with email/Google false. No hosted mutation, secret change or production deployment was performed.

The initial 526-assertion run correctly failed two new regressions: a preexisting pending proposal could be approved from paused/unavailable. The fixed command plus shared revision trigger closes both new/legacy paths; assertions were retained. A subsequent broader run passed 544 policies and all new decision cases but failed an old sequential media benchmark with an empty fourth response during one-job worker retirement. Add only the established 200 ms drain interval to that fixture; retain strict response/resource/unique-worker assertions. The final full rerun passed all 552 policies, all 81 nodes and all four benchmark jobs. No production/runtime media relaxation was introduced.

Verification logs remain in `%TEMP%/room-point-stage5-2-authorization-accepted.log`, `room-point-stage5-2-migrations-accepted.log`, `room-point-stage5-2-pages.log` and `room-point-stage5-2-hosted-health.json`. The [sanitized evidence record](evidence/PHASE_5_STAGE_5_2_MODERATION_DECISIONS.json) binds accepted counts and source digests without credentials or capabilities.

The user-approved `9809492` publication/deployment is complete. Publishing/applying the new forward correction requires a new explicit decision under `ROOM_POINT_REMAINING_PROJECT_DETAILS.md:1217`, because it changes the approved release. No production deployment is included. Phase 5 Stages 5.3–5.5 and full launch are not claimed complete by this handoff.
