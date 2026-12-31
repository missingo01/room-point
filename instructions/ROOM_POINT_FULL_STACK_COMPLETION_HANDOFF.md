# Full-stack completion record

## Active scope

Owner request: independently recheck completed stages, finish the remaining backend and frontend integration, and exclude Google login. Email/password uses the existing Supabase adapter. This record distinguishes implementation, local acceptance, hosted acceptance, and launch approval; none implies the others.

## Starting audit — 31 December 2026

- Clean starting commit `78e1634`; published implementation `d5487e9`.
- Docker 29.7.2 and authenticated GitHub/Supabase CLI access verified.
- Both isolated Mumbai Supabase projects report `ACTIVE_HEALTHY`.
- Existing backend unit suite freshly passed: 51 tests, no failures/skips.
- Existing owner, student, moderation and admin screens still contain browser-local demo workflows. Public discovery has a separate validated API adapter.
- Pages build currently forces mock mode; real login is hard-disabled. These are integration gaps, not evidence of a functioning production application.
- Approved 24-hour staging-only Database read/write token created and encrypted directly for GitHub staging. Secret metadata updated `2026-12-31T08:37:56Z`; no plaintext token written or logged. It has no Edge deployment, production or Auth-configuration access.
- Refreshed staging export `20261231T083708752Z`: three encrypted files independently checked by size/hash and in-memory DPAPI decryption. This is account-bound export verification, not a complete restore rehearsal.

## Current acceptance and release boundary

The already-approved Stage 7.1 protected staging deployment is complete, as recorded below. All remaining application workstreams are implemented, and final serial local acceptance passed. The owner subsequently approved publication and full staging rollout of documentation checkpoint `e6ef621`; publication is complete, but new CI browser failures have blocked deployment. The original [local acceptance record](evidence/FULL_STACK_LOCAL_ACCEPTANCE.json) remains evidence for implementation `c43d8dc`, not a claim of successful hosted release. The current correction checkpoint below supersedes the publication-pending statements in that historical record.

| Area | Implemented and observed |
| --- | --- |
| Phases 0–1 | Existing isolated static/external-API architecture, migration/CI/provider boundaries retained; current installed Next.js guides reviewed |
| Phase 2 | Actual email/password, emailed PKCE confirmation/recovery, memory-session provider, server profile/staff authority, expiry/sign-out/disabled handling; Google excluded |
| Phase 3 | Atomic idempotent owner creation, persistent editor/revisions/preview and versioned lifecycle APIs; existing transactional publication constraints retained |
| Phase 4 | Actual browser quarantine upload/progress/retry/finalize/private preview/removal; existing byte validation, metadata stripping and controlled public media |
| Phase 5 | Server-backed staff listing/report queues, decisions, independent publication, escalation and read-only audit UI |
| Phase 6 | Existing public residential/shop discovery and static/base-path/cache/error policies retained; explicit production API build replaces forced mock release configuration |
| Phase 7 | Serialized quotas, late enquiry retry protection, private student/owner conversations, one reply/close, report creation/history and internal-note column protection |
| Phase 8 | Central private transport, typed DTOs, API workspaces, protected paginated administration, explicit mock isolation, account profile/deletion and visible error states |
| Phase 9 | Expanded unit/RLS/API/browser/static/security suites; redacted metrics, monitoring workflow, retention/deletion worker, portable export/recovery tools and runbook |
| Phase 10 | Existing protected exact-source release/rollback controls retained and new CI acceptance wired; candidate publication, hosted rollout/acceptance and Pages approval still pending |

The original repository plan numbers some foundation/media/static stages differently from the owner's expanded checklist. The table maps product capabilities without renumbering historical release records. Endpoint/session/authorization details are in [the integration contract](../docs/architecture/full-stack-integration.md).

## Immutable local candidate

- Implementation commit: `c43d8dceb7b168d274e524503a628d03c7aa2d47` (contains the tested code, decisions, flow documentation and acceptance evidence).
- Normalized runtime/test/build/config manifest: **291 files**, SHA-256 `3ae19d7bd996af25d70b04cc64f286f30e59d2842ef6c23079763028ed5913e7`. Root narrative records and this evidence's own bookkeeping are excluded from that manifest.
- The following documentation-only checkpoint fills in this implementation SHA without changing tested runtime files. Local synthetic acceptance stacks were stopped and their validated generated Temp workspaces removed.
- At this initial local checkpoint, publication and the staging credential were pending. The owner subsequently approved both, as recorded in the current release checkpoint below. Production/Pages approvals have not been submitted.

## Published candidate and blocked release — current checkpoint

- The owner approved publishing `e6ef6212d308455e71be7fe9c39fbefc4a254258` and its full staging rollout. An ordinary fast-forward published that exact source to `main`; production and Pages were excluded.
- The separately approved 24-hour staging-only token was created with Database/Edge Functions read/write and project/pooler metadata read-only, excluding production/Auth configuration/secret management. Browser-side libsodium sealed-box encryption sent only ciphertext to the helper/GitHub. GitHub staging `SUPABASE_ACCESS_TOKEN` metadata verified `updated_at=2026-12-31T18:07:17Z`; no plaintext token was logged or written.
- Pre-export `20261231T180843354Z` passed independent encrypted length/SHA-256, in-memory decryption and schema/data/ledger marker checks for all three sections. A fresh read-only hosted snapshot verified staging's eighteen-entry ledger, production's unchanged ten-entry ledger, original data/audit/SQL/Edge boundaries, private buckets, health/CORS and closed gates.
- [Push CI 53014219630](https://github.com/missingo01/room-point/actions/runs/53014219630) failed the new authenticated Pages/recovery job at recovery-form navigation. [Protected staging run 53014732297](https://github.com/missingo01/room-point/actions/runs/53014732297) independently encountered the same navigation failure plus PIMG-07's cross-document request-counter race. Its CI dependency prevents deployment. No new migration or Edge Function was applied.
- Protected run `53014732297` completed with the deployment job **skipped**, directly demonstrating that failed acceptance blocks the release. Two local test corrections wait for their own publishing decision: wait for the recovery destination heading before filling an email field shared with the departing sign-in form; leave the prior media document before taking the hostile-capability request counter. These preserve all assertions, timeouts, and authorization/media/privacy limits. No application runtime, workflow gate or migration is changed.
- Fresh correction acceptance passed **41 static scenarios, all eighteen authenticated browser scenarios, 966 database assertions, 173 API nodes plus five smokes**, and portable empty-target recovery of **61 tables and all five private objects present in that fresh rehearsal**. The earlier repeat-browser rehearsal's nine-object proof remains in the original implementation record; counts describe different complete synthetic object sets. Exact correction hashes, CI failure/skip evidence, credential metadata and independently verified pre-export are in [the correction record](evidence/FULL_STACK_CI_NAVIGATION_CORRECTION.json).
- Correction implementation commit: `172dac14c73f3986356597a8cccca260678a583c`. Its 291-file normalized tested-source manifest is SHA-256 `ca34d26d91f4f7dbf241cbd63cf41d57810e9280e75893c105dfb1b9006f0497`; only the two browser test files differ from the original runtime/test/build/config manifest. A documentation-only follow-up records this SHA without rewriting tested history. The correction remains local pending explicit publication approval; all generated synthetic acceptance stacks have been stopped/removed.

## Stage 7.1 protected release — verified

- Exact `d5487e9` deployed by [protected run 52932964263](https://github.com/missingo01/room-point/actions/runs/52932964263), all sixteen jobs successful.
- Only `20261231070000` applied. Staging has eighteen migrations; production still has its ten-entry Phase 4 ledger. API/retention/processor deployments were unchanged.
- All **873 hosted policy assertions in fifteen rollback transactions** passed. Strict `public,private` warning-level lint found no errors.
- Seven approved SQL bodies, definer boundaries/search paths, old data/SQL/ACL/policy/index fingerprints, original audit records, private buckets, health/CORS and closed gates passed post-test comparison.
- Pre-export `20261231T083708752Z` and post-export `20261231T085442550Z` each passed independent encrypted length/hash/in-memory DPAPI/SQL-marker verification. A first post-export attempt collided with the temporary CLI login role while other hosted commands ran; the serialized retry passed. Future commands sharing that provider login role must be serialized.
- Both hosted projects passed credential-free API liveness and public database-read monitoring probes (four HTTP 200 responses).

## Candidate implementation and verification

- New forward migrations: `20261231110000_enquiry_rules.sql`, `20261231120000_application_workflows.sql`, `20261231130000_account_deletion.sql`, `20261231140000_report_escalation.sql`. The original eighteen deployed migration files are unchanged.
- The private client owns validated bearer transport, safe retry/cancellation/error behavior, live server session/role state and actor-scoped resources. All owner, media, enquiry/report, staff/admin and account writes in API mode reach the external API; localStorage remains only in explicit mock branches and non-authoritative UI preferences.
- Actual static Pages browser acceptance: **18/18 passed**, including owner and separate shop draft persistence, interrupted upload retry with one capability, removal/replacement/normalization/submission, independent publication, text-only rendering of injected markup, private enquiry/reply/close, separate internal escalation and reporter-visible resolution, protected admin/maintenance/audit, loaded-note clearing after staff revocation, IDOR denial, mobile outage, in-memory reload expiry, sign-out, emailed signup/recovery and reauthenticated deletion through the due Auth Admin purge.
- Existing mock browser regression: **47/47 passed**, including the new exported report-history route; no real Auth request was enabled in mock mode.
- Portable encrypted recovery passed: an empty-target restore of **61 tables**, every table digest, migration ledger, function source/security path/owner, RLS policy and effective table/column grant. All **nine** current synthetic private Storage objects were physically removed and restored/downloaded/hash-checked. This uses a discarded synthetic age identity, not an operational production backup.
- Backend units **65/65**, Auth/session units **11/11**, media units **15/15**, media client units **7/7**, release/boundary units **7/7** passed. TypeScript and lint passed. Current lockfile audit reports zero vulnerabilities. The five-mode static suite passed **41/41** scenarios. Pages checks verified **22 routes, 41 browser chunks, 302 files and 250 static documents**, with no server/secret/private-media artifact content. All **17 media-security cases (18 test nodes)** passed, including real sixty-second signed URL expiry, with no skipped cases. Pinned gitleaks scanning covers tracked and nonignored untracked candidate source.
- Fresh RLS acceptance passed **966 assertions in eighteen pgTAP files**. All **173 API integration nodes and five smoke tests** passed. The full **22-migration** rehearsal passed fresh/previous (`20261231130000`)/Phase 0 (`20261223000000`)/deployed (`20261231070000`) upgrades, repeats, exact history, constraints/indexes/permissions, warnings-fatal public/private lint and twenty measured query plans.
- Earlier regression failures came from fixture setup/cleanup, not relaxed access rules: protected staff revocation requires its reason/reference; the SQL-only reviewer fixture must be cleaned through SQL rather than an Auth Admin lookup; the new publication fixture must be removed before global discovery assertions. Migration assertions now require the intended retained-subject restrictive owner FK. Strict lint required an explicit JSONB initialization cast. Controlled media fixtures now include the required success-envelope metadata; the isolated provider probe substitutes the same explicit public build values as Next. The original validation, rate, CPU/memory, expiry and privacy thresholds remain intact. A concurrent earlier processor benchmark returned an empty body; the unchanged complete suite passed when resource-heavy rehearsals were serialized.
- Independent hosted comparison passed again: exact existing data/SQL/ACL/policy/index/Edge boundaries preserved, all original audit rows retained, Auth/API health and CORS correct, private buckets and closed gates unchanged. Staging remains eighteen migrations; production remains ten. The production browser-safe build variable was configured at `2026-12-31T13:23:23Z`; it is not a secret and no backend/provider setting was changed.

## Remaining release and launch controls

1. Local acceptance is complete at implementation commit `c43d8dceb7b168d274e524503a628d03c7aa2d47`; the local acceptance JSON records tested code hashes and exact successful checks. The documentation-only checkpoint records this immutable SHA before requesting publication.
2. Review the locally accepted browser-navigation correction and obtain the repository's explicit publishing decision for its immutable commit. The approved staging-only Database/Edge credential is now stored; do not create another equivalent token while it is valid. Re-run protected staging CI/deployment only from accepted source, refresh/verify exports and independently accept matching migrations/Edge bundles before production approval.
3. Promote to production only through the required owner-review environment, then publish the compatible exact Pages artifact through its separate approval gate. Neither approval has been submitted by this candidate.
4. **Owner decisions:** Google is excluded; public onboarding remains closed until custom SMTP is ready; live off-site backup setup remains a launch gate. Real SMTP delivery, real staff accounts, off-site recipient/destination/custody, operator notifications, privacy/terms/support approval and responsible-operator onboarding approval are not fabricated or silently bypassed.

Parallel agents were authorized but could not start because the workspace reported exhausted agent credits; work continued directly.

Production has not been changed by this work. Hosted provider login and upload gates have not been opened. No Pages approval has been submitted.
