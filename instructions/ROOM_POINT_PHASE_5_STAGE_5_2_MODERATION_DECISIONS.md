# Phase 5 Stage 5.2 — Server-side moderation decisions

Status: **100% complete for the approved backend/staging scope, with real login and uploads disabled**, accepted 28 December 2026 UTC. Exact API payload `9809492` and the separately approved audit-ACL correction `2b07402` were published and deployed through protected CI. All **557 hosted policy assertions**, **eight live staging groups**, deployed executable/WASM checks, strict database lint, health/CORS/privacy checks, fixture restoration and encrypted backup verification passed. No Stage 5.2 acceptance item remains outstanding within this approved scope.

Production remains unchanged at Phase 4. Public signup/email/Google and frontend real login remain disabled, uploads remain closed, and normal GitHub Pages remains mock. Authenticated frontend workflows, Phase 5 Stages 5.3–5.5 and production Stage 5 promotion remain separately scoped work.

## Protected release evidence

| Release | Exact source and protected run | Observed result |
| --- | --- | --- |
| Decisions API/schema | `9809492a6df82db7167ce447b3a71a82e1a93483`; [run 52209460185](https://github.com/missingo01/room-point/actions/runs/52209460185) | All fourteen CI gates plus resolver/deploy succeeded; applied `20261228023000` and deployed API/retention/processor |
| Explicit audit privileges | `2b07402c42b505d90ac2c2d1bdda21391dc29a6f`; [run 52212624046](https://github.com/missingo01/room-point/actions/runs/52212624046) | All sixteen jobs succeeded; `migrations_only=true` applied `20261228023500`, skipping Edge/Vault/media configuration |

Publication CI [52209190598](https://github.com/missingo01/room-point/actions/runs/52209190598) and [52212401587](https://github.com/missingo01/room-point/actions/runs/52212401587) independently passed all fourteen checks for their exact commits. Original deploy job `161451922326` logged source at `02:32:22Z`, applied the decisions migration at `02:32:29Z` and completed at `02:33:00Z`. Correction job `161461595177` logged source at `02:57:06Z`, applied the ACL migration at `02:57:12Z` and completed at `02:57:13Z` on 28 December 2026 UTC.

Staging has **thirteen migrations** through `20261228023500`, ACTIVE API **v7**, retention **v3** and processor **v2**. Independent version/bundle/timestamp comparison proves the correction retained the `9809492` Edge executables. Both media buckets remain private, the 50,000,000-byte budget and fifteen-minute cleanup remain configured, and uploads remain false. No credential rotation or production deployment was performed.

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

Forward migration `20261228023000_moderation_decisions.sql` adds the guarded command, report version/bump trigger, shared legacy/new approval guard and report/audit conflict predicates. Owner-approved forward correction `20261228023500` also declares audit ACLs explicitly: authenticated SELECT under existing live-staff/conflict RLS and service-role INSERT only, with all other audit-table rights revoked from application roles. Previously accepted migrations remain unchanged. Fresh/Stage 5.1/original-baseline upgrade/repeat rehearsals verify privileges/constraints and preserve an existing report with initial version 1 and verbatim explanation.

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

## Final acceptance matrix

| Verification | Result |
| --- | --- |
| Local backend / Auth-session units | 17 / 11 passed |
| Required complete disposable integration | 81 nodes passed, zero skipped; includes all 27 decision cases |
| Local and hosted pgTAP | 557 assertions in ten files passed; hosted fixture transactions rolled back |
| Fresh / current / original-baseline upgrade / repeat | Passed through `20261228023500`, with explicit reproduction of hosted ACL drift and existing report/data preservation |
| Query plans / strict application lint | All twelve plans and three local lint rehearsals passed; final hosted public/private warning/fail-on-warning lint clean |
| Protected CI | Both approved protected runs passed fourteen checks plus resolver/deployment; publication runs also passed fourteen checks |
| Deployed source integrity | Thirteen complete executable comparisons plus exact processor WASM digest passed |
| Live staging | STGD-01 through STGD-08 all passed, 611 grouped functional/guard assertions, zero skipped |
| Pages boundary/privacy | Ten required routes, 39 browser chunks, 292 files, six boundary units, 242 documents without private media; mock mode preserved |
| Auth / health / CORS / access privacy | Public signup/email/Google off; Auth/API 200; expected origins and private/no-store denials passed |
| Encrypted exports | Four sets verified by encrypted hashes, original-byte decryption comparison and independent in-memory SQL/COPY structure checks |

The final rollback verifier uses its historical filename:

```powershell
pwsh -NoProfile -File scripts/verify-stage4-hosted.ps1 -Environment staging -RunPolicyTests
```

Its synthetic policy execution is forbidden for production. Strict hosted lint is limited to application schemas `public,private`; no provider-extension lint claim is made.

## Live staging execution and restoration

Privileged, synthetic Auth test links created four temporary identities without enabling public providers. Test-only `domain.inc`/`moderation.inc` helpers supplied nine synthetic listing fixtures with photo metadata. **No real image or Storage bytes were uploaded**; these metadata fixtures are not new image-processing evidence. Caller JWTs exercised actual Edge, Data API, RLS and public browse operations.

| Group | Verified behavior |
| --- | --- |
| STGD-01 | Anonymous/invalid/nonstaff/forged authority and direct RPC denials; malformed inputs; no private response fields or caching |
| STGD-02 | Initial approval, safe nine-field output, current versions, public snapshot and exactly one correlated atomic audit |
| STGD-03 | Actual simultaneous independent approve/reject yields exactly one 200 and one 409, with one winning audit |
| STGD-04 | Rejected pending edit preserves the old approved snapshot; a separately approved shop edit switches to candidate rent/locality/media |
| STGD-05 | Hide rejects proposal; stale approval fails; reopening stays paused/private until fresh owner submission and independent approval |
| STGD-06 | Keep-unavailable remains private; report reason/version/outcome/relationship/author controls; resolved/dismissed changes no listing visibility; staff-owner report/audit denial with independent staff and reporter positive controls |
| STGD-07 | The same existing JWT is denied after profile suspension/membership revocation, then succeeds after authorized restoration; no relogin |
| STGD-08 | Guarded finally cleanup restores exact baseline and original-data hashes, keeps Auth/uploads closed, preserves the pre-existing cleanup entry and retains audit history |

Accepted run completed `2026-12-28T08:25:01.457Z`. Before/after counts are identical: one original synthetic owner/profile, two original drafts, zero staff/reports/revisions/media/uploads/variants/objects/holds/enquiries. The original cleanup queue already contained one entry; it remains unchanged. Every rehearsal identity/domain/media/rate fixture was removed; synthetic operational audit trails follow normal retention. Original owner/profile/listing hashes were preserved. The full accepted per-group counts, timings and gates are in [live evidence](evidence/PHASE_5_STAGE_5_2_STAGING_LIVE.json).

## Verified encrypted exports

Directories are beneath `%LOCALAPPDATA%/RoomPoint/backups/staging/ggoqxphkqmivoikxolgt/`. Each row lists encrypted roles/schema/data bytes:

| Export | UTC directory | Encrypted bytes |
| --- | --- | --- |
| Before API deployment | `20261228T022415726Z` | 518 / 158806 / 72054 |
| After API deployment | `20261228T023941392Z` | 518 / 172486 / 72198 |
| Before audit correction | `20261228T025029007Z` | 518 / 172486 / 72326 |
| Final accepted state | `20261228T082531906Z` | 518 / 172326 / 92006 |

All twelve encrypted files passed byte-length/hash checks and decryption validation. Pre-release schema contains the queue without decision commands; final schema includes the decision/approval guards, authenticated audit SELECT and service-role INSERT with no destructive audit grants. Data exports have the expected COPY structure. Per-file encrypted SHA-256 and metadata are in [release evidence](evidence/PHASE_5_STAGE_5_2_STAGING_RELEASE.json).

These are Windows CurrentUser DPAPI database exports, encrypted before filesystem write. No plaintext SQL, token or credential was printed/persisted. Storage bytes/provider secrets and full restore/off-site portability are separate recovery work. The circular listing/revision FK dump warning is retained; this stage does not claim a complete restore rehearsal. Direct remote database operations were run serially.

## Production isolation and preserved gates

Independent final readback confirms production still has ten migrations through `20261227080000`, ACTIVE API v4/retention v2/processor v1, and the same Edge bundle hashes/timestamps plus application-function/RLS fingerprints as before this task. Production users/profiles/listings/revisions/reports/staff/media/uploads/variants/objects remain zero. Both hosted Auth/API health checks returned 200; signup/email/Google remain off. CORS remains `http://localhost:3001` for staging and `https://missingo01.github.io` for production. Production was read only; no mutation, release approval, deployment or secret change was made.

## Corrections retained in the record

- Original hosted `9809492` policy execution stopped after 532 assertions on missing authenticated audit SELECT. Read-only inspection also found inherited TRUNCATE grants. Local defaults had hidden the drift. Owner-approved forward migration `20261228023500` explicitly revoked all application audit grants, restored only RLS-gated authenticated SELECT and service-role INSERT, and passed all 557 hosted assertions. No applied migration was edited, test waived or hosted grant patched out of band.
- The first live preflight assumed zero deletion-queue entries and stopped before mutation. Preserve the actual one-entry operational baseline and require exact before/after counts. The original row was never purged.
- The report stale-replay fixture reused the reporting moderator. Use an independent authorized resolver for the strict 409 check while retaining the separate self-resolution denial. The complete corrected eight-group run passed; neither API behavior nor security assertions were relaxed.
- The original local implementation had exposed paused/unavailable pending-approval bypasses and a sequential media-worker test drain race. Its retained regressions, shared approval trigger and 200 ms fixture pacing are documented in Decisions.md and original local evidence. All required local/protected suites subsequently passed.
- Automatic approval review briefly rejected a status check because the workspace review service reported exhausted credits; that check did not execute. User continuation resumed normal review without bypassing any control. Protected CI finished independently; its immutable source/log evidence was verified afterward.

The [original local evidence](evidence/PHASE_5_STAGE_5_2_MODERATION_DECISIONS.json), [complete release evidence](evidence/PHASE_5_STAGE_5_2_STAGING_RELEASE.json), Decisions.md and FLOW.md preserve decisions, alternatives, execution paths and observed verification. No Stage 5.2 migration redeployment is needed.
