# Room Point implementation status

**Accepted prelaunch follow-up — 1 January 2027:** Owner-approved `ff8362e` is published and live in production API mode. [Push CI 53148488350](https://github.com/missingo01/room-point/actions/runs/53148488350) passed **15/15 jobs**; [protected Pages 53149026314](https://github.com/missingo01/room-point/actions/runs/53149026314) deployed the independently verified artifact, with **316/316 live file hashes** matching. Public `/admin` and `/admin/preview` use only fictional memory state; real production admin authorization is retained. The privacy/use notices and seven live UI checks passed. [Protected backup 53149064942](https://github.com/missingo01/room-point/actions/runs/53149064942) created the first encrypted off-site artifact; independent download/hash verification passed. [Owner-approved hosted recovery 53149564481](https://github.com/missingo01/room-point/actions/runs/53149564481) recovered **60 tables/23 migrations**, sequence positions and compared function/RLS/owner/table/column grants in an isolated no-network container. The owner-assigned public notification rehearsal passed and was closed. Real login/signup/providers/uploads remain disabled, backend `d4de616` is unchanged and SMTP is owner-deferred. [Full sanitized release evidence](../instructions/evidence/PRELAUNCH_PROTECTED_RELEASE.json).

**Initial production API Pages release — historical, 1 January 2027:** Exact owner-approved `6613e5f` is live in production API mode through [protected run 53120766638](https://github.com/missingo01/room-point/actions/runs/53120766638). Both jobs passed required owner review; all **302 live files** match the tested artifact, eight live UI cases and 29 fresh read-only production HTTP checks passed. Real login/signup/providers/uploads remain disabled; production has zero users/staff/listings/objects, all buckets are private and RLS remains enforced. The backend stays at accepted `d4de616`, with 23 migrations. [Sanitized Pages evidence](../instructions/evidence/PAGES_PRODUCTION_RELEASE.json).

**Follow-up acceptance:** The memory-only public admin preview, prelaunch notices, protected off-site backup/recovery and redacted owner-assigned public alerts are deployed and verified above. SMTP remains owner-deferred. [Recovery controls](runbooks/offsite-backups.md).

## Current accepted full production backend release — 1 January 2027

Exact owner-approved `d4de616` deployed through [protected production run 53118678525](https://github.com/missingo01/room-point/actions/runs/53118678525): **17/17 jobs passed**, including fifteen CI checks and required owner review. Production advanced from ten to **23 migrations** through `20261231190000` and now runs **API v5, retention v3, media-processor v2**. Staging remains at its accepted 23-migration source/API10/retention5/processor4 boundary.

All **978 hosted policy assertions in nineteen rollback-only files**, strict public/private warnings-fatal lint, SQL/policy/index equivalence to accepted staging, **nineteen executable Edge source comparisons and exact processor WASM**, 29 HTTP boundary/health/discovery/privacy checks and original-data/audit preservation passed. Natural scheduled cleanup at **2027-01-01T09:30:00.205Z** returned **HTTP 200**, request **452**, with no timeout/transport error and zero account retries. Missing-secret retention returned 404 and the authorized empty worker returned 200. Production pre-export **20270101T092113501Z** and post-export **20270101T093335202Z** independently passed encrypted length/SHA-256, in-memory decryption and schema/migration-ledger checks for all three roles/schema/data sections. No plaintext SQL was written. These account-bound DPAPI exports do not establish live off-site custody/automation or a hosted restore; those remain launch gates.

Every original production audit field/ID is preserved; only the four new envelope columns are excluded from old-row digests. Exact ACL entry sets account for grant-order differences. No runtime fix or weaker policy assertion was introduced during verification. The source manifest remains the same 293 files; private fixtures are rolled back and production domain data remains empty.

**Backend-release checkpoint:** Login/signup/providers/uploads remain disabled and Google is excluded. The later protected Pages promotion is accepted above. SMTP, off-site custody/automation, real staff/policy/support readiness and responsible-operator onboarding remain launch gates. See the [completion handoff](../instructions/ROOM_POINT_FULL_STACK_COMPLETION_HANDOFF.md) and [production release evidence](../instructions/evidence/FULL_STACK_PRODUCTION_RELEASE.json). Earlier stage records below retain their historical scope.

## Stage 7.1 enquiry schema

Stage 7.1 implementation and protected staging acceptance are complete. Exact owner-approved `d5487e9` deployed through [run 52932964263](https://github.com/missingo01/room-point/actions/runs/52932964263), all sixteen jobs successful. Staging now has eighteen migrations through `20261231070000`; all 873 hosted rollback policy assertions, strict public/private lint, seven SQL-source comparisons, original data/audit/Edge/health/CORS/privacy checks and independently verified encrypted pre/post exports passed. Login/uploads remain disabled; production remains at ten migrations and was not changed. Later full-stack integration is in progress and is not included in this completed release. Immutable same-listing revision provenance, generated status/activity/key fields and separate original/one-reply history are implemented with guarded API compatibility mirrors. Legacy bodies, missing-body markers, IDs, timestamps, versions and provable keys survive fresh/upgrade/repeat checks without fabricated provenance. All 873 RLS assertions, 166 disposable integration nodes, unit/API/lint/type/Pages checks passed. Read-only hosted boundaries match; no Edge or provider setting changed. [Verified handoff](../instructions/ROOM_POINT_PHASE_7_STAGE_7_1_ENQUIRY_SCHEMA.md).

## Stage 6.4 shop integration

Stage 6.4 is 100% complete for the approved shop-integration, disabled-login publication scope. Exact owner-approved `36900e5` is on `main`; [CI run 52786312611](https://github.com/missingo01/room-point/actions/runs/52786312611) passed all fourteen release CI jobs on attempt 1, with zero failed/skipped jobs. Real login/signup/providers/uploads remain disabled, default Pages stays mock and production is unchanged. No backend or Pages deployment was approved. Separate commercial browse/filter/catalog/pagination and exported shop detail flows, strict commercial projection, shared privacy/media/cache/report boundaries and explicit domain separation are verified. All 51 five-mode/static/live cases, 51/11/7 unit groups, 784 RLS assertions, 163 disposable integration nodes, five API tests, 46 demo browser tests and lint/type/build/Pages boundaries passed. Exact synthetic staging cleanup and read-only production comparisons passed. No backend deployment is required. [Accepted local/live handoff and publication boundary](../instructions/ROOM_POINT_PHASE_6_STAGE_6_4_SHOP_INTEGRATION.md).

## Stage 6.3 cache and consistency

Stage 6.3 is 100% complete for the approved disabled-login/cache-policy publication scope. Exact owner-approved `4638606` is on `main`; [CI run 52777215015](https://github.com/missingo01/room-point/actions/runs/52777215015) passed all fourteen release-gating jobs on attempt 1, with zero failed/skipped jobs. Real login/signup/providers/uploads remain disabled, Pages stays mock and production is unchanged. No backend or Pages deployment was approved. Zero reusable response caching and bounded 30-second visible snapshots are implemented, with lifecycle/history/offline/session clearing. All 34 static/media/cache/live scenarios, 44/11/7 unit groups, 784 RLS assertions, 162 disposable integrations, five API tests, 46 demo browser tests and build/type/lint/Pages boundaries passed. Original hosted boundaries and cleanup are verified. [Accepted handoff and publication evidence](../instructions/ROOM_POINT_PHASE_6_STAGE_6_3_CACHE_CONSISTENCY.md).

## Stage 6.2 static-site behavior

**Stage 6.2 is 100% complete for the approved static-client, disabled-login publication scope.** Exact owner-approved `17df67c` is on `main`; [CI run 52756445906](https://github.com/missingo01/room-point/actions/runs/52756445906) passed all fourteen release-gating jobs with zero failures/skips on attempt 1. No migration, Edge/backend deployment, Pages approval or real-user activation was performed. Real login/signup/providers/uploads remain disabled, the Pages builder remains mock and production is unchanged. The local/live rehearsal passed all 22 scenarios; CI independently passed 19 static/media scenarios, 46 browser cases, 784 RLS assertions, migrations and the full disposable Auth/authorization/media suites. Read-only hosted boundaries match the accepted baseline. Pages built and waited at owner review; no new backend workflow was dispatched. Current `main` has no branch protection/rulesets; release protection is enforced by CI dependencies and owner-reviewed deployment environments. [Handoff and exact evidence](../instructions/ROOM_POINT_PHASE_6_STAGE_6_2_STATIC_SITE.md).

## Stage 6.1 public browse API

**100% complete for the approved backend/staging scope.** Exact owner-approved `686ee01a768f266285f5d8ef3829a0d5433566f0` deployed through [protected staging run 52523151012, attempt 5](https://github.com/missingo01/room-point/actions/runs/52523151012/attempts/5), with all sixteen jobs successful. Only forward migration `20261229043000` was applied, at 06:32:24Z; full deployment completed at 06:32:48Z on 30 December 2026. Staging now has seventeen migrations. ACTIVE API v9 matches the approved source; matching retention v4 and media-processor v3 bundles were reused without version changes. The existing Vault-backed cleanup remains every fifteen minutes, with a 50MB budget and uploads=false. All **784 hosted rollback policy assertions in fourteen files**, strict public/private warnings-fatal lint, **fifteen executable source comparisons**, exact processor WASM and all three new database function bodies/definer boundaries/search paths passed. The live discovery matrix passed **eight scenarios/nine test nodes**, zero failures/skips, covering allowed/untrusted CORS, malformed UTF-8, public role parity, safe projection, composed filters, approved/pending separation, three tied keysets/concurrent publication, bound cursors, active location metadata, sanitized errors, Auth-context outage independence, database denial/recovery and immediate listing/owner/media revocation. Scoped synthetic cleanup restored exact inventory, removed the owned test accounts/listings/locations and metadata-only deletion paths, and left zero Storage objects. Original application data/counts, all pre-existing SQL/RLS/trigger/index fingerprints, and every original audit record (**595 staging / 177 production**) are preserved. Normal audit retention/appends remain in force. Production's ten-entry Phase 4 ledger, exact ACTIVE Edge deployments, data, private buckets, health and CORS are unchanged; production was read-only inspected. Auth/API health returned 200 in both projects. Signup, every external provider, real frontend login and uploads remain disabled; Pages remains mock. Encrypted pre/post exports independently verified. Initial hosted Unicode-fixture transport failures were corrected and the complete matrix rerun; no runtime changes or production rollout were needed. Local/CI acceptance also retains 25 backend/11 Auth units, 162 integration nodes, five legacy API tests, all 47 publication cases, fresh/previous/original/repeat migration rehearsals, twenty measured query plans, media units and Pages boundaries. Stages 6.2–6.4, production promotion and real-user integration remain separate. [Verified handoff and evidence](../instructions/ROOM_POINT_PHASE_6_STAGE_6_1_PUBLIC_DISCOVERY.md).

## Stage 5.5 audit history

**Stage 5.5 is 100% complete for the approved disabled-login/backend-staging scope.** Exact approved `53e95fe` passed fourteen publication jobs; protected run `52329521492` passed sixteen and applied `20261228150000` plus matching ACTIVE API v8/retention v4/processor v3. Staging now has sixteen migrations. All 711 hosted rollback policies, strict lint, fourteen executable source/exact-WASM comparisons, seven exact database bodies and ten live groups/1,051 assertions passed, including 248 new audit checks. Actual report idempotency/correlation, safe history/privacy, immutable operator/API boundaries, filter-bound pagination/rates, existing-JWT revocation and retained source-deletion RLS passed. Cleanup restored original owner/two drafts/queue; all 469/93 pre-existing staging/production audit fields and other existing definitions/data are preserved. Vault-backed retention returned 200 with a safe version 1 system audit; encrypted pre/post exports independently verified. Local/CI acceptance retains 153 integration nodes/all 47 publication cases, 17 media security cases and migration/Pages checks. Real login/signup/providers/uploads remain disabled and Pages stays mock. Production's ten-migration Phase 4 data/functions/triggers/RLS/exact Edge/gates/health/CORS remain unchanged; no production deployment occurred. [Accepted handoff and evidence](../instructions/ROOM_POINT_PHASE_5_STAGE_5_5_AUDIT_HISTORY.md).

## Stage 5.4 revision safety

**Stage 5.4 is 100% complete for the approved disabled-login/backend-staging scope.** Exact owner-approved `c755b19` passed all fourteen publication checks, then protected run `52312460990` passed sixteen jobs and applied only migration `20261228093400`. At that checkpoint staging had fifteen migrations and the exact new private guard/active trigger; all pre-existing functions/triggers/RLS and Edge bundles/versions/timestamps were unchanged. Hosted acceptance passed all 657 rollback assertions, strict lint, thirteen source/exact-WASM comparisons and nine live groups/787 assertions, including 172 new revision-safety checks. Owner feedback/privacy, hidden denial/explicit reopening/fresh review, immutable identity/history, cleanup with original owner/two drafts/queue preserved and independently verified encrypted pre/post backups passed. Required local/CI acceptance also passed 142 integration nodes, all 47 publication subcases, backend/Auth units, migrations/query plans and Pages checks. Real login/signup/all external providers/uploads remain disabled and Pages remains mock. Production's ten-migration Phase 4 ledger/data/functions/policies/exact Edge bundles/health/CORS/gates match pre-release; no production deployment occurred. [Accepted handoff and sanitized evidence](../instructions/ROOM_POINT_PHASE_5_STAGE_5_4_REVISION_SAFETY.md).

## Stage 5.3 publication transaction

**Stage 5.3 is 100% complete for the approved disabled-login/backend-staging scope.** Owner-approved `448ea32` was published; documentation-only checksum correction `c896a23` preserves all implementation bytes. Protected staging run `52263375279` passed all sixteen jobs and applied only migration `20261228040000`. At that checkpoint staging had fourteen migrations; exact guard source, unchanged other functions/RLS/Edge bundles, all 582 hosted rollback assertions, strict lint, thirteen source/exact-WASM comparisons, eight live groups/611 assertions, exact original baseline restoration and both independently verified encrypted backup sets passed. All 47 publication cases/129 integration nodes and fresh/upgrade/repeat/Pages checks also passed protected CI. Real login/signup/all external providers/uploads remain disabled, Pages remains mock and production is independently unchanged at Phase 4. [Accepted handoff and evidence](../instructions/ROOM_POINT_PHASE_5_STAGE_5_3_PUBLICATION_TRANSACTION.md).

## Stage 5.2 implementation and acceptance

**Stage 5.2 is 100% complete for the approved disabled-login/backend-staging scope.** Exact API payload `9809492` and separately approved audit ACL correction `2b07402` deployed through protected runs `52209460185` and `52212624046`, each with fourteen CI gates plus resolver/deploy passed. Staging has thirteen migrations through `20261228023500`, ACTIVE API v7/retention v3/processor v2. All 557 hosted policies, eight live groups, thirteen source/exact-WASM comparisons, strict lint, health/CORS/privacy checks, original fixture restoration and four encrypted export sets passed. The initial hosted grant mismatch is resolved by the protected forward correction; no assertion was waived. Real login/uploads remain disabled, Pages stays mock and production data/functions/policies/bundles remain unchanged. [Accepted handoff](../instructions/ROOM_POINT_PHASE_5_STAGE_5_2_MODERATION_DECISIONS.md).

**Stage 5.1 is 100% complete for the approved backend/staging, disabled-login scope.** Exact `5487dac` deployed successfully in protected run `52144696042`, attempt 2, after all fourteen CI gates. Hosted acceptance passed all 256 policy assertions, twelve source/WASM comparisons, strict database lint and eight live synthetic queue controls, restoring one original owner/two drafts and zero staff/objects/uploads/variants. Encrypted pre/post exports were independently verified. Production remains Phase 4; real login/signup/email/Google/uploads stay disabled and Pages stays mock. [Stage 5.1 handoff and scope](../instructions/ROOM_POINT_PHASE_5_STAGE_5_1_MODERATION_QUEUE.md).

Last implementation review: 27 December 2026 UTC. **Phase 4 implementation/staging acceptance and the approved production backend promotion are complete.** Protected production run `52116998321` deployed exact `e50f65b` after all fourteen checks, verified encrypted pre-release exports and required owner approval. Independent production schema/RLS/source/WASM/health/privacy/worker/automatic-cleanup checks and postdeployment exports passed. Real login/signup/email/Google and uploads remain disabled; default Pages stays mock. This is not real-user launch or authenticated frontend activation. [Production release handoff and evidence](../instructions/ROOM_POINT_PHASE_4_PRODUCTION_RELEASE.md).

## Current backend release status

Phase 2 is complete for the approved disabled-login foundation in staging and production. Protected production run `51967041290` succeeded on 27 December 2026 at 03:23:10Z, using workflow controls `2d11c1e` and exact payload `b154978`. At Phase 2 acceptance, both hosted ledgers reached `20261226125804`, with API v2 and retention v1. The subsequent Phase 3 state is recorded below. Production health, CORS, anonymous route/RPC denials, retention secret checks and empty-data/private-bucket boundaries passed. Fresh encrypted predeployment exports passed decryption comparison. Real login/signup/email/Google remain disabled. See the [production verification record](../instructions/ROOM_POINT_PHASE_2_PRODUCTION_RELEASE.md).

Phase 3 Stages 3.1–3.5 are **100% complete for the approved disabled-login scope**, implemented and verified locally, in staging and in production at `e3a5a22`. Protected staging run `52053078353` and owner-approved production run `52054051127` passed their resolvers/all 12 CI checks and deployment. At that checkpoint both ledgers contained seven migrations through `20261227040000`; APIs were ACTIVE v3 (retention staging v2/production v1, with matching unchanged source). Hosted staging passed 185 policy assertions; production passed strict lint, validated-FK/RLS/private-storage boundaries, health/CORS/privacy/source/retention checks. All 13 then-existing tables enforced RLS, policy/public-view definitions matched, and production domain data was empty. Subsequent Phase 4 promotion is recorded below. Real login/signup/email/Google remain disabled. No Phase 3 release work is pending. [Phase 3 evidence and lifecycle contract](../instructions/ROOM_POINT_PHASE_3_LISTING_DOMAIN.md).

Phase 4 production promotion is complete at `e50f65b` in owner-reviewed [run 52116998321](https://github.com/missingo01/room-point/actions/runs/52116998321). At the Phase 4 production checkpoint both hosted ledgers reached ten migrations through `20261227080000`; production API v4/retention v2/media-processor v1 are ACTIVE. All 18 application tables enforce RLS and policy/public-view fingerprints match staging. Eleven executable source comparisons, exact processor WASM, strict public/private lint, health/CORS/access denials and four non-persisted worker boundary jobs passed. The 750,000,000-byte budget is configured with uploads false. The first automatic fifteen-minute cleanup returned HTTP 200 at 16:45 UTC. Verified pre/postdeployment encrypted exports are preserved. Production users/listings/staff/objects/uploads/variants remain zero; expected operational audit/heartbeat data may advance. [Full production evidence and backup limitations](../instructions/ROOM_POINT_PHASE_4_PRODUCTION_RELEASE.md).

## Phase 4 Stage 4.1 — Media policy definition

**100% complete for Stage 4.1.** All twelve media decisions are frozen in [policy `rp-media-v1`](architecture/media-policy.md), covering photo/file/type/dimension limits, SVG/animation rejection, metadata removal, malware-control trade-off, abandoned/rejected/removed retention and fixed private variants under the Free constraint. [Handoff and verification](../instructions/ROOM_POINT_PHASE_4_STAGE_4_1_MEDIA_POLICY.md).

This is the policy-definition checkpoint. The subsequent Stage 4.2 local implementation and separate hosted acceptance boundary are recorded below. Real login stays disabled and Pages remains static/mock.

## Phase 4 Stage 4.2 — Staged upload flow

**100% complete for the approved backend/staging scope.** Owner/draft/version-bound reservations, JWT/RLS quarantine uploads, pinned WASM validation/normalization/metadata stripping, immutable variants, provenance, moderation-aware signed access, quotas and physical cleanup/holds/retries are implemented. Staging has ten migrations through `20261227080000`, ACTIVE API v5/retention v3/processor v2, encrypted verified backups and a working fifteen-minute Vault-backed schedule. Protected deployment passed all thirteen CI checks, including 224 policies and 45 provider/authorization/media cases. Four hosted media cases passed; eleven deployed source files and exact WASM bytes match. [Full evidence and handoff](../instructions/ROOM_POINT_PHASE_4_STAGE_4_2_STAGED_UPLOADS.md).

Temporary synthetic fixtures were removed; staging returned to one reserved owner, two draft listings and no Storage objects. Uploads are closed by default, public Auth providers/signup remain off, `realLoginEnabled=false`, and Pages stays mock. At Stage 4.2 acceptance, production still had seven Phase 3 migrations; the subsequently approved Phase 4 production promotion is complete as recorded above. Subsequent Stages 4.3/4.4 acceptance is recorded below. The media/source/operator suite has 15 passing nodes; Stage 4.4 adds seven delivery/lifecycle units and a sixth boundary test. The current Pages export verifies ten routes, 39 browser chunks and 292 files, including the new local placeholder.

## Phase 4 Stage 4.3 — Media security testing

**100% complete for this stage.** The same synthetic matrix passed all twelve plan requirements plus five additional policy cases: invalid/spoofed/oversized/malformed/animated bytes, SVG, ownership/immutable states, actual orphan cleanup, real signed URL expiry, public/pending/hidden access, exact-once finalization, metadata/provenance, reservation races, holds/retries, rate limiting and kill switch. All 17 cases/18 test nodes passed locally and in staging; the corrected Linux CI matrix also passed all 18 nodes. Both variants were tested before/after a real 67-second wait while their stored bytes remained available to the authorized control.

[CI 52100259234](https://github.com/missingo01/room-point/actions/runs/52100259234) passed all 14 checks at `846019b`. The initial failed CI and 200 ms fixture-pacing correction are documented, with no runtime change or accepted 503. Fresh independent hosted verification passed all 224 policy assertions, restored counts, private buckets/RLS, closed gate, disabled Auth, health/CORS/private-route denials, eleven downloaded source comparisons and exact WASM digest. Staging is back to one synthetic owner/two drafts, zero objects/uploads/variants/staff. Production was checked read-only: seven Phase 3 migrations, no Phase 4 schema, zero users/listings/objects, Auth/API 200, approved CORS and signup/email/Google disabled. [Handoff and sanitized per-case evidence](../instructions/ROOM_POINT_PHASE_4_STAGE_4_3_MEDIA_SECURITY.md).

## Phase 4 Stage 4.4 — Static Pages image integration

**100% complete for this stage and the approved disabled-login scope.** Residential/commercial cards and static query-based detail galleries load approved media IDs through a bounded, private, runtime signing/download path. Capabilities stay out of HTML, Web Storage and application logs; images use revocable blob URLs. Monotonic lease renewal, tab/session/unmount invalidation, abort/generation guards, byte/MIME/path validation and safe base-path placeholders are implemented. Real login and default mock mode are preserved.

[CI 52115051604](https://github.com/missingo01/room-point/actions/runs/52115051604) passed all 14 checks at `e50f65b`, including eight Pages-browser cases, 46 existing browser tests, seven media-client units, six boundary units and the existing migration/RLS/authorization/media-security gates. Six real staging checkpoints verified upload→processing→independent publication→anonymous static-browser display→hide/revocation for residential/shop fixtures, including valid long slugs. Browser Auth, capability-log/page-error and Storage referrer/credential counters were zero without a server referrer override. Independent hosted source/WASM/Auth/health/CORS/private-boundary checks passed; a final read-only query confirmed original synthetic counts, private buckets and uploads closed. At Stage 4.4 acceptance, production was still Phase 3 with empty domain data and disabled signup/email/Google; the subsequently approved production promotion is recorded above. [Handoff, requirement mapping and sanitized proof](../instructions/ROOM_POINT_PHASE_4_STAGE_4_4_PAGES_IMAGES.md).

The production Phase 4 backend deployment subsequently completed as recorded above. Full authenticated owner/student/staff workflows, production frontend API-mode activation and launch approval remain separate work. No new paid service was added.

## Completed: Phase 0 backend decisions and integration contract

- Hosting boundary frozen: GitHub Pages remains a static frontend and the backend is external HTTPS.
- Provider frozen: Supabase Auth, PostgreSQL, private Storage, and Edge Functions in Mumbai (`ap-south-1`).
- Separate local, staging, and production environment strategy recorded.
- Residential and shop backend v1 domains, Meerut/IIMT launch geography, privacy rules, retention/deletion, enquiry/reply/report rules, monetization scope, and API contract are frozen.
- Full handoff: `instructions/ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`.

## Completed: static frontend prototype

- Public home, residential discovery, four published sample detail pages, commercial shop discovery, About, Contact and account entry.
- Student, owner and moderator page surfaces.
- Nine-step residential and commercial listing wizard, local draft/preview, authorization attestation and mock moderation submission.
- Moderation approval, rejection, hide, report resolution and local audit history.
- Published-listing revision flow: the previously approved version remains visible while a proposed revision is pending; rejection restores the prior published version.
- Pause/unavailable and hidden listings must be resubmitted for review before becoming public again.
- Local-only demo student/seller session, student enquiry creation, owner one-time reply and student reply history.
- Student-only demo reporting and moderator resolution.
- New owner-created residential listings can be approved and discovered in the same browser; shop listings remain in the separate commercial directory.
- Admin dashboard and sign-in routes remain disabled. There is no public admin bypass or browser-local admin role.

## Quality gates

- ESLint: pass.
- TypeScript: pass.
- Production Next.js build: pass.
- Playwright browser acceptance: 46 tests covering route rendering, browse filters, admin lockout, listing submission/moderation/publication, student enquiry and owner reply, shop separation, report resolution, revision approval/rejection, pause/re-review, and narrow mobile layouts.
- GitHub Pages static export: required route files verified.
- CI deployment workflow: Pages deployment is gated on successful CI and uses the exact tested commit.

## Backend verification notes

- `npm run typecheck`: pass.
- `npm run lint`: pass.
- `npm run build`: pass.
- `npm run test:e2e`: all 43 tests reached `ok`; the Windows Playwright webserver teardown did not exit cleanly and was stopped after the passing test output.
- Strict Supabase lint for Room Point's `public` schema passes. The all-schema run reports the provider extension's `extensions.apply_pg_net_grants` missing a helper.
- The hosted migrations and Edge Functions were subsequently deployed and verified in Stage 1.1. The full staging contract and security suite remains a release task.

## Phase 0 backend implementation baseline

- Free Supabase staging project provisioned in Mumbai: `ggoqxphkqmivoikxolgt`.
- Free Supabase production project provisioned in Mumbai: `xlixjbcuvlpkdjdysqaw`.
- Hosted evidence record: `instructions/ROOM_POINT_PHASE_0_HOSTED_STATE_VERIFICATION.md`.
- Repository migration, RLS policies, private Storage bucket rules, policy-test scaffold, Edge Function API, retention SQL, and mock-preserving API/Auth client added.
- Shops are represented as a separate backend listing kind rather than being frontend-only.
- No secret, database password, service key, or OAuth client secret is committed.

## Remaining operational release requirements

The current public site is a static GitHub Pages export. Demo mode records remain browser-local. The following release steps are still required and must not be represented as complete:

- Complete protected staging and separately approved production promotion of the tested full-stack candidate, with fresh verified exports and hosted acceptance.
- Configure custom SMTP and verify actual delivery before opening public onboarding. Google is excluded; it is not a pending integration requirement.
- Provision real staff only through the protected workflow after real confirmed accounts exist; synthetic acceptance identities are not launch staff.
- Maintain the verified encrypted exports and scheduled cleanup. Local portable database/Storage recovery is tested; live off-site recipient custody, destination and daily automation remain the owner's explicit launch gate.
- Complete the production privacy/security review and pilot readiness checklist.

## Required before full-stack completion

1. Record the final passing candidate checks and publish the exact reviewed source through protected CI.
2. Deploy and independently accept staging first, then production only after the required owner approval. Publish the compatible exact Pages artifact through its separate gate.
3. Configure/verify real SMTP delivery, actual operator monitoring notifications, protected staff provisioning, privacy/retention/terms/support and off-site recovery custody before real onboarding.
4. Open frontend/provider login and upload gates only after that launch decision. Current production workflow intentionally forces login false.

The uploaded Room_Point_Prototype_Build_Blueprint.md remains unchanged and is the full-stack source of truth. Completion of this frontend prototype is not production launch approval.

## Phase 1 — Stage 1.1 environment foundation

Stage 1.1 is 100% complete for the approved demo-only scope as of 25 December 2026.

- Local Docker and Supabase are running. All three environments have the versioned schema and verified Auth and application API health.
- Both hosted projects deploy `api` and `retention`. Their separate publishable keys, CORS settings, private media buckets, function secrets, and retention behavior were verified.
- Separate staging and production exports before migration and after deployment passed decryption checks. The hosted staging fixture reset restored two synthetic drafts, and the deployed backups preserved that fixture isolation. Production has zero Auth users, listings, and stored objects.
- Hosted login and signups remain disabled. Google is planned for the final launch. GitHub production requires owner review on `main`. See the [evidence matrix and runbook](../instructions/ROOM_POINT_PHASE_1_STAGE_1_1_ENVIRONMENTS.md).

## Phase 1 Stage 1.2 environment contract

Stage 1.2 is complete for the demo scope. Separate frontend and backend templates document the configuration boundary. The shared Pages build pins mock mode and both workflows check the static export for backend-only names and known credential formats. The local export passed, synthetic leak cases failed as expected, and read-only probes confirmed hosted sign-in remains disabled. [Stage 1.2 handoff](../instructions/ROOM_POINT_PHASE_1_STAGE_1_2_ENVIRONMENT_CONTRACT.md)

## Phase 1 Stage 1.3 repository boundaries

Stage 1.3 is complete for the demo scope. The Pages artifact matched the actual Turbopack browser chunk inventory, the module graph contained no server-only application paths, and the gate rejected a temporary transitive server import. Hosted signup and real login remain disabled. [Stage 1.3 handoff](../instructions/ROOM_POINT_PHASE_1_STAGE_1_3_REPOSITORY_BOUNDARIES.md)

## Phase 1 Stage 1.4 migration verification

Stage 1.4 is complete. The migration CI job verifies append-only history and runs fresh and previous-version rehearsals on disposable Supabase databases. The local rehearsals reached `20261225000000`, passed schema checks, and preserved the synthetic upgrade data. Hosted sign-in remains disabled. [Stage 1.4 handoff](../instructions/ROOM_POINT_PHASE_1_STAGE_1_4_MIGRATIONS.md)

## Phase 1 Stage 1.5 protected CI

Stage 1.5 is complete. All 11 GitHub CI checks passed on the tested main commit. A failed CI run skipped Pages, and the intentional backend failure skipped the backend release. GitHub held both Pages and the production rehearsal for owner approval. Hosted sign-in stays disabled. [Stage 1.5 handoff](../instructions/ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md)

The fresh Phase 1 recheck passed the local API suite, the full fresh and upgrade migration rehearsals, and the live staging and production health probes. [Re-verification evidence](../instructions/ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md#fresh-phase-1-re-verification--25-december-2026)

The original Phase 0 migration is restored. Migration `20261225181556` was deployed through protected CI to staging, verified, and then applied to production after explicit owner approval. Both ledgers and private Storage policies passed independent checks. Auth/API health returned `200` in both environments, and real sign-in and public signup remain disabled. [Protected migration release](../instructions/ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md#protected-storage-migration-release--2526-december-2026-utc)

## Phase 2 Stage 2.1 authentication foundation

Stage 2.1 provider integration is implemented behind the disabled application entry point. The disposable Supabase lifecycle, disabled-state and redirect tests, and all 44 browser tests passed. Hosted probes confirmed real signup and login remain disabled. The subsequent static-site session review is recorded below. [Stage 2.1 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_1_AUTH_FOUNDATION.md)

## Phase 2 Stage 2.2 static-site session model

The model and scoped engineering security review are complete for the disabled-login foundation. Supabase account tokens stay in document memory, with only a ten-minute PKCE verifier/index in tab storage. Hard reloads require signing in again. Global logout clears local credentials even on a provider failure, and API fetches omit cookies and reject redirects. The review records active-XSS exposure, shared Pages origin, independent tabs and delayed token revocation. Eleven Auth unit tests, nine disposable lifecycle cases and all 46 Chromium tests passed. Read-only hosted probes confirmed disabled signup/email/Google, health, CORS and anonymous denial. Lint, TypeScript, normal/Pages builds and the Pages route/module/environment gates passed. [Stage 2.2 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_2_STATIC_SESSION_MODEL.md)

## Phase 2 Stage 2.3 profile and staff records

Implementation and local acceptance are complete for the disabled-login scope. Forward migration `20261226042054` adds profile state/canonical account type, trigger/backfill, protected profile fields and operator-managed staff membership/audit history. The actual local Edge API changed `403 → 200 → 403` on grant/revocation with the same token. All 62 policy assertions, 17 Auth/Data API/Edge cases, 11 Auth unit tests and 3 backend tests passed. Fresh/previous/original-baseline migrations and repeats preserve fixtures, legacy history and missing-profile backfill. Pages and workflow validation passed. The baseline is now published, and the migration/API are deployed and verified in staging; production foundation rollout subsequently passed in run `51967041290`; real hosted staff provisioning remains deferred until final onboarding. Real login stays disabled. [Stage 2.3 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_3_PROFILE_STAFF_RECORDS.md)

## Phase 2 Stage 2.4 authorization predicates

Implementation and local acceptance are complete for the disabled-login foundation. Migration `20261226125804` centralizes live account/role/ownership/staff/state predicates, user-scoped API RLS reads and atomic version guards. Staff no longer receive automatic private enquiry access. Existing reply/close endpoints require a version; feature-specific listing/revision Edge routes remain unavailable until integrated with the guarded Phase 3 domain commands. All 105 policy assertions, 29 Auth/Data API/Edge cases, 6 backend unit tests, 11 Auth/session unit tests and the Pages gates passed. Fresh/previous/original-baseline migration and strict public/private lint checks passed. The migration and matching API are now deployed and verified in staging at b154978; production foundation rollout subsequently passed in run `51967041290`. [Stage 2.4 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_4_AUTHORIZATION_PREDICATES.md)

## Phase 2 Stage 2.5 authorization acceptance

All nine documented requirements and the local Auth/role/ownership/staff/RLS gate are complete for the disabled-login foundation. The required acceptance entry point passed 141 policy assertions, 34 live lifecycle cases (37 tests including parents), 7 backend units and 11 Auth/session units with no integration skips. Positive controls verify actual authority and keep reviewable records unchanged across revocation. All 46 browser regressions and workflow validation passed. No application code or migration changed in Stage 2.5. The tests/CI entry point are now published, and the disabled-login foundation has passed protected staging rollout; production foundation rollout subsequently passed in run `51967041290`. [Stage 2.5 handoff and evidence matrix](../instructions/ROOM_POINT_PHASE_2_STAGE_2_5_AUTHORIZATION_TESTING.md)
