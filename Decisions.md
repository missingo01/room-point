# Room Point Decisions Log

### 2026-12-28 — Accept the Stage 5.3 protected staging publication release

- **Release/decision:** Published owner-approved `448ea32`, followed by documentation-only checksum correction `c896a23`. The latter has identical implementation, migration, test and workflow bytes and passed all fourteen publication checks. Protected staging run `52263375279` passed all sixteen jobs and applied only `20261228040000` at 09:16:15Z. Use migration-only mode with `--skip-vault` because the existing Edge/Vault configuration already matches this unchanged API contract; full function deployment was unnecessary. No credential was created or changed.
- **Required-check finding:** Original publication run `52262361223` found one generic-api-key match in a verified script digest; its remaining migration job was superseded/cancelled by the subsequent push. The explicit `{path, sha256}` representation preserves every digest. The unchanged scanner passed locally and in both corrected CI runs. No rule, baseline, runtime denial, assertion or release gate was waived.
- **Verified result:** All 582 hosted rollback policy assertions, strict public/private lint, thirteen executable Edge source comparisons and the exact WASM digest passed. The previously accepted fixed-staging regression probe passed eight groups/611 assertions, including initial/replacement publication, atomic audit, concurrent review, privacy, fresh-review requirements and existing-JWT revocation. Only synthetic metadata/identities were used; the upload gate never opened.
- **Isolation/evidence:** The deployed guard body exactly matches the reviewed migration. Every other application-function definition and all RLS policies are unchanged. Original owner/profile/listing hashes, the one-owner/two-draft staging baseline and the original cleanup entry were preserved; synthetic artifacts were removed and normal audit retention kept. Production's complete recorded ledger/domain/function/policy fingerprints, exact Edge bundles/timestamps, private buckets, disabled providers/uploads, health and CORS match pre-release values.
- **Backup trade-off:** Verified pre/post Windows CurrentUser DPAPI roles/schema/data exports: all six encrypted files passed independent length/hash/decryption and SQL/COPY/ACL checks; the post schema contains the new evidence-lock path. These account-bound database exports cover this staging change. Storage bytes/provider secrets, full restore and off-site portability remain separate recovery work; no additional service or cost was introduced.
- **Affected/record:** Accepted [handoff](instructions/ROOM_POINT_PHASE_5_STAGE_5_3_PUBLICATION_TRANSACTION.md), [release evidence](instructions/evidence/PHASE_5_STAGE_5_3_STAGING_RELEASE.json), [live regression matrix](instructions/evidence/PHASE_5_STAGE_5_3_STAGING_LIVE.json), backend plan/status and FLOW.md. Stage 5.3 is 100% complete for the approved staging/backend scope; real login/uploads remain disabled, Pages remains mock and production remains Phase 4. Stages 5.4/5.5 are separate.

### 2026-12-28 — Stage 5.3 atomic publication and stable approval evidence

- **Protected release evidence correction:** Owner-approved `448ea32` was published to main. Publication CI `52262361223` correctly stopped on one generic-api-key match: a verified SHA-256 digest recorded under the path `scripts/verify-stage2-auth.ps1` in the local evidence JSON. Reproducing against a clean archive identified the exact path/line; the digest matches the actual script. Represent implementation checksums as explicit `{path, sha256}` records instead of path-keyed JSON properties. All hashes and implementation/migration/workflow bytes are unchanged; no scanner rule, baseline or required gate is suppressed. This documentation correction is part of the approved release records and will receive full CI before the same migration is promoted. Staging/production remain unchanged until that CI passes.
- **Decision/reason:** Preserve the existing single PostgreSQL RPC transaction for media approval → reviewed revision → public pointer/projection → audit → deferred constraints/commit. Append `20261228040000_publication_transaction.sql` to strengthen the shared `revision_reviewable_approval` trigger: require a live owner/reviewable parent and valid submitted snapshot, lock media then ready-upload/variant rows in stable order, and recheck approved provenance after taking the locks. Both caller-JWT `moderation_decision` and service-only `transition_listing` receive the same protection. A validity check without retained evidence locks permits a concurrent upload/variant UPDATE/DELETE before commit.
- **Alternatives/trade-off:** Keep PostgreSQL's transaction/row locks rather than distribute publication across Edge calls, add a second approval endpoint, duplicate the publication writer, or use global/serializable locks. Existing listing/revision optimistic versions, independent live staff checks, immutable submitted content and deferred publication constraint remain authoritative. The extra per-photo row locks last through commit, so a concurrent revoker may wait; revocation committed first must make approval fail, and revocation committed afterward immediately removes invalid proof from public reads. This is database metadata consistency, not new image processing or protection from a privileged operator deliberately disabling constraints.
- **Verification design:** Required authorization/moderation CI now includes `publication-transaction.test.mjs`. It uses isolated synthetic identities/metadata, actual Auth/Data API/Edge responses, six injected failure boundaries for initial/replacement publication through both writers, independent SQL/anonymous readers during held transactions, and observed PostgreSQL blocking relationships for evidence revocation/competing approvals. All test DDL and connections are cleaned up; upload capacity/gates and Storage object counts must match baseline. Fresh/upgrade verification also checks the active private trigger and its lack of API-role EXECUTE privileges.
- **Verified result:** Final required acceptance passed 17 backend/11 Auth units, 582 SQL assertions in eleven files and 129 integration nodes without skips, including all 47 new publication subcases. Fresh/prior/original/repeat migrations, twelve query plans, strict lint and static Pages checks passed. The initial new legacy suspended-owner assertion guessed HTTP 400; it now strictly checks the observed 500 plus SQLSTATE `55000` and unchanged domain state, while Edge retains its existing 409 mapping. No runtime denial was relaxed. Read-only hosted counts/ledgers and exact Edge bundles/timestamps match the prior accepted release; signup/email/Google/uploads stay off.
- **Initial release boundary (superseded by the accepted release above):** The original implementation request covered local/disposable acceptance. The subsequent explicit publishing/staging approval completed the protected rollout recorded above. Production remains excluded, real login/uploads remain disabled and Pages remains mock. Final observed evidence is in the [Stage 5.3 handoff](instructions/ROOM_POINT_PHASE_5_STAGE_5_3_PUBLICATION_TRANSACTION.md).
- **Affected:** New forward migration, publication transaction integration suite, required integration/focused moderation runners, schema and hosted verification expectations, backend plan/status and these project records. No dependency, frontend, Edge ABI, credential or hosted configuration changes.

### 2026-12-28 — Complete protected Stage 5.2 staging rollout with explicit audit privileges

- **Accepted release:** Owner-approved API payload `9809492` and separately approved audit correction `2b07402` were published and deployed through protected runs `52209460185` and `52212624046`. Each passed fourteen CI gates plus resolver/deploy; both publication CI runs also passed fourteen checks. The correction used migration-only mode and retained ACTIVE API v7/retention v3/processor v2 and their exact bundles/timestamps.
- **Finding and reason:** The first hosted policy run stopped after 532 assertions because authenticated audit SELECT was missing; read-only inspection also found residual TRUNCATE grants. Local provider defaults had concealed the difference. Declare the intended table ACL explicitly instead of depending on provider defaults.
- **Decision/alternatives:** Append `20261228023500_explicit_audit_privileges.sql`: revoke all audit-table rights from PUBLIC/anon/authenticated/service_role, then grant authenticated SELECT under existing live-staff/conflict RLS and service-role INSERT for existing Edge writers. Definer retention handles expiry. Editing an applied migration, manually patching hosted grants or weakening assertions would lose reproducibility/security evidence; none was used. Fresh/upgrade/repeat rehearsals reproduce the observed drift before requiring the correction.
- **Verified result:** All 557 hosted rollback policy assertions, eight actual staging groups, thirteen executable source comparisons/exact WASM, strict application lint, health/CORS/privacy controls and four encrypted export sets passed. Local acceptance passed 17 backend/11 Auth units, 81 integration nodes, 557 policies, three migration/lint rehearsals, twelve query plans and existing-report preservation. The original one-owner/two-draft baseline and original-data hashes were restored; the pre-existing cleanup entry was preserved.
- **Session/data trade-off:** Synthetic admin-generated test links provide verified user JWTs without opening public signup/email/Google or frontend login. Test-only photo metadata creates no Storage bytes and is not image-processing proof. Keep audit history under normal retention; remove only rehearsal identities/domain/media/rate fixtures and their unreferenced deletion metadata. No real staff or user onboarding is activated.
- **Probe corrections:** An initial zero-cleanup-queue assumption stopped before mutation; compare with the actual one-entry baseline instead. For stale report replay, use an independent resolver and retain strict 409; the reporting staff remains forbidden from self-resolution. The complete corrected eight-group run passed, with no deployed API change or waived security assertion.
- **Backup/isolation:** Four Windows-user DPAPI roles/schema/data export sets passed encrypted hashes, original-byte decryption and independent SQL/COPY checks; the final schema includes corrected audit ACLs. Full restore/off-site portability and provider-secret/Storage-byte recovery remain separate work. Production's ledger, empty domain data, function/RLS fingerprints and Edge bundle versions/timestamps were read and remained unchanged. Login/uploads stay disabled, Pages stays mock and no new paid service/package was introduced.
- **Operations:** An automatic-review workspace-credit interruption prevented one status check from executing. User continuation restored normal approval review; protected CI completed independently. No control was bypassed and no new credential was created or exposed.
- **Record:** Documentation checkpoint `36211cc` preserved the original rollout and discovered blocker. The completed [handoff](instructions/ROOM_POINT_PHASE_5_STAGE_5_2_MODERATION_DECISIONS.md), [release evidence](instructions/evidence/PHASE_5_STAGE_5_2_STAGING_RELEASE.json) and [live matrix](instructions/evidence/PHASE_5_STAGE_5_2_STAGING_LIVE.json) supersede that blocker; no Stage 5.2 redeployment remains necessary.
- **Affected:** Forward audit ACL migration, schema/upgrade/policy/hosted verifiers and required project records. The correction changes no frontend or Edge implementation; production promotion remains outside this approved staging scope.

### 2026-12-28 — Stage 5.2 caller-bound moderation decisions

- **Decision:** Add one authenticated-only, fixed-search-path `moderation_decision` RPC and `POST /v1/moderation/listings/{id}/decisions`. Derive the actor from `auth.uid()`, independently check live staff/provider/profile authority, prohibit owner self-review and report-author self-resolution, and lock account → parent → revision → membership → report. Every operation requires current listing state, exact revision and both optimistic versions. Report resolution also checks its own open state/version.
- **Reason/alternatives:** Browser role/state changes and a service-role RPC accepting an actor ID weaken direct Data API authorization. Reusing the legacy service-only transition for a new external command would omit expected-state/target preconditions on takedowns/reports and add redundant audit events. The new atomic command reuses the existing snapshot/photo/publication invariants, with no new provider, library or paid service.
- **Workflow trade-off:** Hide and `keep_unavailable` reject a pending proposal so stale approval cannot reverse the takedown. Restore/reopen enters `paused`, never published; owner submission and a fresh independent review are still required. This deliberately adds another review rather than reuse a previous approval. An unavailable approved snapshot remains unavailable. Report resolution has explicit `resolved`/`dismissed` outcomes and never implicitly changes visibility.
- **Privacy/reliability:** Bounded JSON and typed whitelist inputs reject browser-supplied actor/role/pointers and arbitrary state. Edge applies a fail-closed 30/minute per-staff mutation bucket, private/no-store on every reply and sanitized errors/results. Direct JWT RPC execution retains independent staff/lock/version checks. Decisions write one transactional audit containing actor role, correlation, IDs/states/versions; private reason is in its protected reason column, excluded from metadata/responses. Report bodies and media capabilities are never returned. Stale retries conflict; reload after an uncertain response instead of blind replay.
- **Migration/verification:** Append migration `20261228023000` without editing accepted history. Add report versions with a bump trigger, verify preservation of an existing report during upgrade, and wire command units, pgTAP and real Auth/Data API/Edge acceptance into existing required CI paths. [Stage 5.2 handoff](instructions/ROOM_POINT_PHASE_5_STAGE_5_2_MODERATION_DECISIONS.md) records actual results and release boundary. Real login/uploads stay disabled, Pages stays mock and production is excluded.
- **Affected:** Decision migration/RPC, external Edge handler and whitelist, shared contracts/OpenAPI, policy/HTTP/unit/migration rehearsals, source verifier, Decisions.md, FLOW.md, plan/status and handoff. No authenticated frontend screen or public feature gate is activated.
- **Adversarial review correction:** The first 526-assertion run retained 256 existing passes but failed two new paused/unavailable pending-approval cases. Restrict approval to pending_review/published and add a revision trigger enforcing the same rule for the legacy service writer. Report resolution remains available for archived/deleted/inactive-owner and schema-0 cases with a matching revision anchor, without altering visibility. A new report-read predicate prevents a staff owner reading other people's complaints about their own property. The reporter's existing own-report read contract remains compatible: resolution text is an outcome explanation visible under that policy, not a place for confidential internal notes. Final unchanged assertions are rerun after these fixes.
- **Related audit/privacy and harness correction:** Apply the staff-owner conflict to report-related audit reads too, including legacy listing-targeted report events and relation/metadata links, so audit access cannot bypass report RLS. Ordinary staff audit controls and reporter own-report access remain covered by positive tests. A subsequent full run passed all 27 new live decision cases and 544 policy assertions but hit an empty JSON reply on the fourth existing sequential media benchmark. Give each successful benchmark the same 200 ms response-drain interval already used by finalize fixtures; keep every HTTP/content/memory/CPU/unique-worker assertion and the existing simultaneous tests. No decoder/runtime limit or failure acceptance is changed. Final acceptance reruns all suites with the final 552-assertion policy matrix.
- **Accepted local result:** Final frozen source passed all 552 pgTAP assertions (original 256 plus 296), 81 full integration nodes with zero skips, all 27 decision cases, 17 backend/11 Auth units, fresh/Stage 5.1/original-baseline upgrade/repeat migrations, three strict public/private lint rehearsals, twelve query plans, existing-report preservation, Pages boundary/privacy, lint/types, parsed OpenAPI/operator verifier and three source-comparator units. Read-only hosted health/settings/ledgers and production approval protection were confirmed; production remains unchanged. At that original local checkpoint, publication was pending. The subsequent owner-approved `9809492` deployment and hosted audit-grant blocker are recorded above. [Original local evidence](instructions/evidence/PHASE_5_STAGE_5_2_MODERATION_DECISIONS.json).

### 2026-12-27 — Implement Stage 5.1 as a safe pending-revision queue

- **Decision:** Replace the broad moderation listing read with a fixed, staff-only pending-revision projection. Use the submitted snapshot for category/locality/rent, include current parent state and both versions, and retain pending edits of published listings. Read through a caller-JWT RPC that independently verifies live staff authority; never accept an actor argument.
- **Reason/alternatives:** The old `select("*")` mixes pending/completed listings, omits candidate identity and can disclose unnecessary fields or show the wrong revision. An explicit database projection plus an Edge whitelist reduces data exposure. Grant only authenticated execution, with live provider/profile/membership checks inside the fixed-search-path definer function; using an unrestricted service read or browser role would lose this boundary.
- **Owner privacy/priority:** Use the generic label `Property owner` and an informational own-listing flag instead of user-controlled profile names, contact details or owner IDs. No special priority was approved, so use oldest-submitted first with a revision-ID tie-breaker. Report counts, reports and priority inputs are excluded; those signals could leak private complaints or change unapproved policy.
- **Trade-off:** Limit 20 by default/50 maximum and use opaque filter-bound keyset cursors with database microseconds. Pages are live reads, not a frozen snapshot. Candidate limiting precedes photo aggregation; ready counts require Phase 4 provenance. Edge applies a per-staff 60/minute fail-closed rate bucket; the independently guarded direct staff RPC stays bounded. Return private/no-store on every moderation response and generic failures. Existing broad staff RLS capabilities are not expanded.
- **Scope/verification:** Real login and uploads remain disabled, Pages remains mock and no decision mutation endpoint or authenticated prototype UI is activated. Synthetic disposable acceptance, migration rehearsals and the existing required CI entry points cover the change. [Implemented behavior, requirement mapping and verified results](instructions/ROOM_POINT_PHASE_5_STAGE_5_1_MODERATION_QUEUE.md). Hosted rollout requires an explicit publishing decision and protected CI; no direct hosted apply is used.
- **Affected:** Forward migration/index/RPC, external Edge queue/query/projection, shared contract/OpenAPI, executable-source verifier, pgTAP/real-Edge/unit acceptance, required authorization CI harness, plan/status/FLOW/handoff. No new provider, paid service or library.
- **Verified result:** Final required authorization gate passed 13 backend units, 11 Auth/session units, 256 pgTAP assertions and 53 full integration nodes, with zero skipped. Fresh/Phase 4/original-baseline upgrade/repeat migration rehearsals, strict lint, twelve existing query-plan checks, three source-verifier units and Pages build/boundary/privacy checks passed. The first combined run exposed an earlier disposable media suite's open upload gate; explicitly establish the queue's closed baseline, retain the assertion and rerun the full gate. No runtime relaxation was accepted. Initial read-only hosted checks confirmed Phase 4 baselines. The subsequently approved staging rollout and acceptance also completed as recorded below; production remains Phase 4 with Auth/uploads disabled.
- **Protected CI correction:** Owner-approved publication at `b76f3c9` started staging run `52144128611`; its secret scan blocked deployment. The pinned scanner's generic-key rule matched the verified source SHA-256 beside an `auth` filename key in the evidence JSON. Compare it with the actual normalized source bytes and represent hashes as explicit path/sha256 records; do not disable the scanner or add an exception. A proposed local container scan was rejected by automatic approval review for private-source exposure; no container was run. Read the pinned public rule as data and inspect only local candidates with values suppressed. Rerun the unchanged protected gates after this documentation-only correction.
- **Initial staging release checkpoint (resolved):** Corrected `5487dac` passed all fourteen protected checks in run `52144696042`. Attempt 1 stopped before migration with the CLI IPv6/pooler diagnostic; readback still showed Phase 4. The owner approved a 24-hour staging-only Database/Edge write and project/pooler read token. Its web save remained behind GitHub administrative confirmation. The completed retry below supersedes this historical checkpoint; the broad local Supabase operator credential was never put into CI.


- **Completed staging acceptance:** Protected run `52144696042`, attempt 2, succeeded at exact `5487dac`: resolver, fourteen passed CI gates and deployment all succeeded. Migration `20261227180000` is applied; API v6/retention v3/processor v2 are ACTIVE. All 256 hosted policy assertions rolled back, twelve downloaded source files/exact WASM matched, strict public/private lint passed and all eight live synthetic queue controls passed with the original baseline restored. Verified encrypted pre/postdeployment exports are preserved. Production remains at ten Phase 4 migrations with no Stage 5 queue, zero user/listing/staff/object records and disabled login/uploads.
- **Credential transport decision:** The browser helper did not inherit terminal GitHub authentication, and Windows denied the current-user-only pipe. Transfer only the owner-approved staging token through one-time RSA-OAEP/SHA-256 encryption using established platform libraries: the private key stayed in the authenticated terminal process, plaintext went only to CLI stdin and temporary ciphertext/key/helper copies were removed. Protected staging secret metadata confirms the save at `2026-12-27T23:01:57Z`; retention metadata is unchanged. No permission, destination, bypass setting or production access was expanded. An approval-review credit interruption was resolved through normal review after owner continuation.
- **Live verification correction/trade-off:** Explicitly track the separate synthetic reviewer created by the SQL publication helper. The first baseline assertion detected its untracked identity/grant; exact test ID/email and absence of references guarded its removal. A public-view control hit the management reader's intentional `42501 can_access` denial; use the actual anonymous public HTTP API for that control, preserving all grants. The corrected full eight-case rehearsal passed. Public Auth and uploads stayed closed; photo provenance was synthetic SQL metadata, not a new byte-processing claim. Operational audit/rate records follow normal retention after domain-fixture cleanup.

### 2026-12-27 — Complete approved Phase 4 production promotion through protected CI

- **Decision:** Deploy the owner-approved immutable `e50f65b` through production run `52116998321`, after its resolver/all fourteen checks, fresh encrypted backup verification and required production review. Keep real login/signup/email/Google and uploads disabled; leave Pages activation and real-user frontend flows separate.
- **Reason/alternatives:** Staging had already accepted the exact Phase 4 backend payload and static media integration; production was still on Phase 3 before this release. A direct CLI deployment, a different main HEAD or bypassed environment review would lose the approved source/protection boundary. Reuse existing production-only credentials; store the matching retained retention secret in protected GitHub storage rather than rotating it or exposing it in command arguments.
- **Trade-off/evidence:** DPAPI roles/schema/data exports passed original-byte decryption and independent SQL-structure verification; these account-bound exports are not a new restore or portable off-site backup. Keep production domain data empty and the upload gate closed. Verify worker processing only with non-persisted synthetic input, plus metadata/source/health/privacy/scheduler controls. Record the completed result in the [production handoff](instructions/ROOM_POINT_PHASE_4_PRODUCTION_RELEASE.md).
- **Affected:** Production database/functions/private Storage/Vault/cleanup schedule, protected GitHub production retention secret, Decisions/FLOW/plan/status and release evidence. This promotion introduces no new repository application source edits or historical-migration rewrites, and does not activate Auth providers or Pages API mode.
- **Verified result:** [Production run 52116998321](https://github.com/missingo01/room-point/actions/runs/52116998321) passed its resolver, fourteen checks and owner-reviewed deployment at exact `e50f65b`. Three forward migrations are applied; API v4, retention v2 and processor v1 are ACTIVE. Eleven executable source comparisons, exact WASM integrity, strict public/private lint, 18-table RLS and staging policy/view fingerprints, health/CORS/private denials and disabled Auth/upload gates passed. Four non-persisted processor boundary jobs passed with separate workers. The first automatic fifteen-minute cleanup ran successfully with HTTP 200 at 16:45 UTC. Production domain/media counts remain zero.
- **Backup/operational decisions:** Preserve verified encrypted pre- and postdeployment roles/schema/data snapshots, with SQL-structure readback and hashes in the handoff. A temporary post-export login failure resolved on serial retry; run direct CLI dump/lint operations serially without credential rotation. Cache-Control directive order is immaterial; both private and no-store were verified. Operational cleanup audits/heartbeats may advance while end-user/media counts stay zero. No new paid service, public login, upload activation or frontend API-mode switch was introduced.

### 2026-12-27 — Complete Stage 4.4 Pages image integration

- **Decision:** Deliver server-approved media IDs through a shared client image component. Request a fixed display/thumbnail capability only after hydration, validate its project/origin/object shape, fetch bounded JPEG bytes with no-store/omit/no-referrer/redirect-error and render a temporary blob URL. Never pass a capability into Next Image, HTML, localStorage, sessionStorage, analytics or application logs.
- **Reason/alternatives:** Static Pages cannot run the Next image optimizer or sign private storage requests. Embedding signed URLs in prebuilt pages expires/leaks them; public buckets and paid transforms violate the media policy. Direct signed `img.src` would expose capabilities in markup/referrers. Use native browser blobs with Next Image explicitly unoptimized; no new library or paid service is required.
- **Lifetime trade-off:** Revoke existing pixels before reauthorization five seconds before the conservative 60-second deadline, on tab departure and on unmount. Abort/ignore stale responses, time out after 15 seconds and fail to a safe base-path-aware placeholder; no endless retry loop. This adds bounded requests and can briefly show a placeholder. Already downloaded copies remain outside recall, as documented in rp-media-v1.
- **Clock and harness:** Relative leases use `performance.now()` so wall-clock corrections cannot extend them. The first static-browser run passed PIMG-01–05 and mock restoration, then a generic network-idle wait timed out. Replace that unrelated wait with assertions that every failed variant reaches its placeholder; retain strict content/authorization failures and verify the entire rerun.
- **Identity changes:** Subscribe to SDK session events without enabling Auth; immediately drop old blobs and defer reauthorization outside the SDK auth-callback lock. This also avoids carrying a previous actor's pixels into a future account transition. Default mock images never construct this client. Real login stays false; hosted browser acceptance must show zero Auth requests.
- **Independent privacy rehearsal:** The static test server must not supply a Referrer-Policy override: it could mask a missing client control that Pages cannot configure itself. Remove that harness header and rerun the unchanged privacy assertions. The application already sets no-referrer on both capability/image fetches and image elements; no runtime change is needed.
- **Slug contract:** Do not impose a new 160-character limit in the detail fetch helper; the deployed database/API has no such limit. Encode the slug as one API path segment and let the existing authoritative read service decide availability. Both intercepted and live fixtures use valid slugs longer than 160 characters, proving that query-based static routes can display them without generating another Pages path.
- **Integration:** Residential cards use approved thumbnail IDs; static-compatible query detail and galleries fetch display/thumbnail IDs at runtime, including commercial listings. Mock assets/data-URL previews remain supported through an explicit local-image allowlist. Production Pages still builds in mock mode and real login remains false. Real owner/staff/student workflow integration is outside this image stage.
- **Verification approach:** Test pure delivery/lifecycle controls, actual browser behavior in a separately configured staging-mode static export, mock compatibility and the existing deployed staging upload→process→publish→display→hide path. Rebuild the normal mock Pages artifact after rehearsal. Capability-bearing browser traces/video/screenshots are disabled; sanitized evidence only. A new export scan rejects private object paths/capabilities in static HTML/RSC. Final results are in the [Stage 4.4 handoff](instructions/ROOM_POINT_PHASE_4_STAGE_4_4_PAGES_IMAGES.md).
- **Accepted evidence:** Owner-approved source `e50f65b` passed all 14 checks in [CI 52115051604](https://github.com/missingo01/room-point/actions/runs/52115051604). Eight controlled static-browser cases, six live staging checkpoints, seven delivery/lifecycle units, six Pages boundary units and all 46 existing browser regressions passed. Both fixture modes cover long slugs and use no server referrer override. Browser Auth requests, capability-log/page errors and Storage credential/referrer counters are zero. Normal mock Pages was restored: ten required routes, 39 browser chunks, 292 files and 242 documents free of private media. Independent hosted boundaries/source/WASM verification passed; a separate final staging query confirmed one original owner/two drafts, zero objects/uploads/variants/staff, private buckets and uploads closed. At this Stage 4.4 checkpoint, production remained Phase 3 with disabled signup/email/Google and healthy Auth/API. No new paid service or backend/production deployment was used for that acceptance; the subsequent approved production promotion is recorded above.
- **Affected:** Media client/components, listing/shop public image entry points, local demo property images, Pages verification, browser/operator tests, policy/status/plan, sanitized evidence and FLOW.md. At this decision checkpoint production promotion was separate; it subsequently completed as recorded above. Full authenticated account/dashboard workflows and frontend API-mode activation remain separate. The approved disabled-login image-integration scope is complete.

### 2026-12-27 — Complete Stage 4.3 media security acceptance

- **Decision:** Exercise one shared adversarial HTTP/Storage suite against isolated local Supabase and the fixed staging project. Fresh synthetic owners isolate each case without disabling rate limits. Public Auth/login remains off; hosted sessions come only from admin-generated synthetic links.
- **Reason/alternative:** Existing Stage 4.2 happy-path and policy fixtures do not prove actual signed URL expiry or all malformed/immutable/concurrent cases. Separate copies would drift. The suite uses real bytes, provider JWTs, Storage and the deployed processor; only synthetic retention timestamps and explicit transient-delete failures are controlled fixtures.
- **Trade-off:** Real sixty-second capabilities require a real 67-second observation, making CI slower. URLs/tokens never enter assertions/logs. A dedicated required media-security CI job fails the reusable workflow and therefore blocks backend release when acceptance fails.
- **Affected:** Shared security harness/fixtures/suite, local/staging entry tests, operator switches, package scripts, CI, canonical media policy and current plan/status. The [Stage 4.3 handoff](instructions/ROOM_POINT_PHASE_4_STAGE_4_3_MEDIA_SECURITY.md) and sanitized evidence record preserve the final matrix and boundaries.
- **Provider response review:** Signed Storage uses an `Expires` deadline rather than forwarding object `Cache-Control`. Test stored zero-lifetime metadata, the actual signed deadline and real expiry separately, retaining API `private, no-store`. A proxy or provider configuration change is unnecessary for the approved 60-second capability model; this does not promise instant recall of cached/downloaded bytes. All 17 cases/18 nodes passed locally, in hosted staging and in corrected Linux CI. Both variants really expired after a 67-second observation while authorized object downloads still succeeded.
- **CI fixture pacing:** Initial published run `52099789329` failed the new security matrix and existing upload integration on HTTP 503 between very fast sequential jobs; both had passed their 224 policies. The one-job worker deliberately retires after a 100 ms response drain. Pace independent finalization fixtures by 200 ms, retaining simultaneous invocation in the concurrency case and strict expected statuses. This avoids a fixture racing the retiring listener without accepting/retrying 503, relaxing processing assertions, changing runtime or using a larger/paid worker. The failing source remains recorded and is superseded by the passing corrected run below.
- **Verified acceptance:** Owner-approved publication put `fd70418` and its necessary fixture correction `846019b` on main. [Corrected CI run 52100259234](https://github.com/missingo01/room-point/actions/runs/52100259234) passed all 14 checks, including the 18-node security matrix, 45 existing integration nodes, migration rehearsals, RLS, 15 media/source/operator units, browser/Pages checks and scans. Independent hosted verification passed 224 assertions, source equivalence for 11 deployed files, exact WASM integrity, health/CORS/private-access controls and disabled Auth. Staging returned to one synthetic owner/two drafts and zero objects/uploads/variants/staff with uploads closed. Production read-only checks confirm Phase 3, empty data and disabled signup/email/Google. No runtime, migration, secret, provider configuration or production write was needed; Stage 4.4 and production media promotion remain separate.

This file records meaningful engineering, product, architecture, security, and operational decisions made during code changes. It is part of the project handoff and must be updated with the same change set as the decision it explains.

Dated decision entries retain their historical verification boundaries. Later accepted releases explicitly supersede earlier pending/local-only checkpoints; use the current implementation status and latest stage handoff for present deployment state.

## Maintenance rule

For every meaningful code or infrastructure change, add an entry containing:

- Date.
- Decision.
- Context and reason.
- Alternatives considered.
- Trade-off or risk accepted.
- Files or systems affected.

Do not log trivial formatting-only edits. If a decision changes a previous decision, link the earlier entry and explain the migration impact.

## Decision entries

### 2026-12-27 — Freeze Stage 4.1 media policy without claiming an upload pipeline

- **Decision:** Adopt `rp-media-v1` in `docs/architecture/media-policy.md` for all residential/shop photos. Keep five logical photos and 5 MiB inputs; accept static JPEG/PNG/WebP only after trusted byte/container/decoder checks. Bound oriented inputs to 4,194,304 pixels and generate two metadata-free static JPEG variants (display 1,280²/384 KiB, thumbnail 320²/48 KiB), with fixed quality and no upscaling. No SVG or animation is allowed.
- **Reason:** Reuse the deployed size/type/count contract while bounding decoder allocations and Storage/egress. Fixed JPEG variants avoid an on-demand image service; current Supabase transformations require Pro, conflicting with the Free decision. JPEG simplifies the first bounded encoder path; PNG/WebP stay input conveniences. Actual codec selection/performance proof belongs to Stage 4.2 and cannot be inferred from a policy document.
- **Alternatives:** Serve original files; trust browser previews/MIME; preserve metadata or animation; use runtime WebP/AVIF negotiation or paid transformations; edit an applied migration to pretend stricter byte-processing enforcement exists.
- **Trade-off:** Strict input/aspect/output limits may reject a large or unusually complex phone photo; client resizing may help but is never authoritative. Require reconstruction and constrained maintained decoders, but no standalone antivirus engine in v1; document residual parser risk and never claim an antivirus scan. Raw photos are not sent to third-party scanners. A processor that cannot satisfy the Free runtime budget must leave uploads disabled/non-ready, with no paid fallback.
- **Retention/access decision:** Private quarantine in Stage 4.2, normalized private variants, 24-hour abandoned/raw cleanup and 30-day unreferenced rejected/removed cleanup preserve Phase 0 deadlines. Protect current revision references and holds. Keep 60-second signed reads, acknowledge already issued capabilities cannot be individually revoked, and require cache/no-store controls as later implementation work. Effective removal follows immutable revision/lifecycle rules. Raw input may transiently contain metadata before normalization; this is documented rather than claiming no GPS bytes ever reach quarantine. Never extract GPS into records/logs, serve originals, or extend raw retention through a hold; visible private address/contact text must fail moderation.
- **Capacity decision:** Reserve at most 750,000,000 production and 50,000,000 staging bytes including raw/retained/held/reserved work, subject to smaller provider headroom. Finite Free quota blocks new uploads instead of auto-upgrading or deleting current/held media.
- **Verification boundary:** Stage 4.1 resolves all twelve policy questions only. Existing SQL/Storage/signing/retention/Pages/Auth paths were reviewed, and current primary provider/OWASP guidance was checked. The canonical policy and handoff list current enforcement separately from future processing, cleanup and frontend acceptance. No application source, migration, hosted setting, bucket, secret or login flag changes are part of this stage.
- **Affected files:** Canonical media policy, Stage 4.1 handoff, `FLOW.md`, backend development plan, implementation status, architecture index and dated Phase 0 clarification.


### 2026-12-27 — Complete protected Phase 3 production promotion

- **Decision:** Apply the owner's explicit approval to production run `52054051127` at exact application source `e3a5a22cd0f23fbbc103c64809b7f40d67265643`, then accept Phase 3 Stages 3.1–3.5 only after independent production verification. Keep real login/signup/email/Google disabled and leave mock Pages behavior unchanged.
- **Reason:** Staging passed all 185 hosted policy assertions and all 12 release checks. The production resolver and all 12 checks also passed. The owner approved this new Phase 3 source separately from the earlier Phase 2 release; the protected environment was not bypassed.
- **Alternatives:** Infer approval from the Phase 2 source, deploy a newer documentation HEAD, redeploy unchanged retention solely to align version numbers, or treat a successful workflow as sufficient verification.
- **Trade-off:** Production verification uses metadata/health/privacy/source probes and existing retention smoke checks, with no synthetic production accounts or listings. Positive lifecycle/policy cases remain the passing disposable and hosted staging tests. Backup export decryption was previously verified; all three encrypted-file hashes were rechecked before approval. This does not claim a new backup restore or Phase 4 byte-processing acceptance.
- **Verified:** The owner review is recorded as `approved` by `missingo01`, deployment ID `8874475435`; the deploy job completed at `2026-12-27T04:21:18Z`. All seven migrations through `20261227040000` are present. Strict hosted public/private lint, validated FKs/private bucket, disabled login, Auth/API health, production CORS, typed-query rejection, anonymous private/base-table denial, five downloaded source comparisons, retention digests and unsigned 404/authorized 200 all passed. All 13 tables enforce RLS; policy/public-view fingerprints match tested staging; production users/listings/enquiries/reports/staff/objects remain zero.
- **Bundle evidence:** Production API is ACTIVE v3 (`a081ac1aaad5182db6dc72e6311eba36be4325a4b11b53abde252ee861199743`); unchanged retention remains ACTIVE v1 (`599a453a5e47e9f636f81bb12f7fa16018d47edcc788590cd510ed4584fb0d6c`). Staging retention is v2. Provider bundle hashes/versions are recorded per project; normalized source equality is verified separately, so no version-alignment deployment is needed.
- **Affected systems:** Production Supabase database/API/retention, protected GitHub release, `FLOW.md`, implementation status, backend development plan and Phase 3 handoff. No application source or historical migration changed during this promotion.


### 2026-12-27 — Verify hosted staging with the full pgTAP runner

- **Decision:** Add `scripts/verify-stage3-hosted.ps1` for explicit project-bound schema/health/privacy/source verification. Its synthetic policy option is staging-only and runs the CLI's dedicated hosted pgTAP runner in rollback transactions.
- **Reason:** `db query` returns only its last SQL result set; counting that output cannot prove the full policy suite. The dedicated runner reports all 185 assertions. Hosted `cli_login_postgres` is NOINHERIT, so temporary test copies explicitly assume the SQL operator role at BEGIN and after RESET ROLE while preserving the original anon/authenticated/JWT assertions. The adapter accepts CRLF/LF and inlines only the test helper.
- **Alternatives:** Infer success from the last result, enable real hosted login for tests, change the committed policies, or run synthetic tests in production.
- **Trade-off:** The adapter is operational test setup, not a production grant or migration. A hard expected assertion count prevents silently partial acceptance. Test setup/CLI-reporting attempts were not application failures and were not labeled passes. Temporary paths are checked before cleanup; publishable keys stay in memory and production policy execution fails before connecting.
- **Verified:** Staging protected run `52053078353` deployed `e3a5a22`; all 12 CI checks and deploy passed. All 185 hosted assertions, strict hosted application lint, FK validation, health/CORS/login-disable/privacy checks, retention checks and normalized comparisons of all five downloaded source files passed. The production synthetic-test guard was independently exercised and rejected the call before connection.
- **Affected systems:** Hosted verifier, `FLOW.md`, Phase 3 handoff and implementation status. At that historical checkpoint, production run `52054051127` had passed its resolver/all 12 CI checks and was held at owner review. The explicit new approval and completed production verification are recorded above; the earlier Phase 2 approval was not reused.


### 2026-12-27 — Cap public reads inside the database and verify real query plans

- **Decision:** Retain a restricted barrier view, but route public Edge reads through typed `browse_listings` with an internal limit and bound filters. Reuse the exact private query text in the synthetic EXPLAIN verifier. Require ready metadata for 1–5 photos before submission; freeze submitted attachment identity and require fresh review when a listing reopens.
- **Reason:** A 20,000-listing benchmark showed the barrier view sorting all candidates before outer pagination (~19 seconds). Internal LIMIT permits indexed access before revision/photo expansion. Unknown snapshot fields and unapproved material remain outside both read paths.
- **Alternatives:** Remove the barrier, force planner switches, cache private rows in the browser, or add unmeasured indexes. Those either weaken privacy or hide the actual query cost.
- **Trade-off:** A private SQL query string uses dynamic execution with typed USING parameters for per-filter planning; no user text becomes SQL. The function and view share a row type and explicit field contract, with tests guarding privacy. Generated staff status preserves the existing active/revoked authority. Legacy invalid foreign-key rows are quarantined rather than guessed; new writes are checked and clean environments validate the constraints.
- **Verified:** Nine backend units, eleven Auth/session units, 185 policy assertions, 35 real backend cases (38 with parent groups), fresh/previous/initial upgrades with strict lint and twelve measured index paths passed. Latest public synthetic measurements: 1.147–7.955 ms; support paths 0.022–0.054 ms. This is not a hosted load guarantee.
- **Operational decision:** An automatic review initially rejected new encrypted exports as potentially sensitive egress. Read-only counts proved staging had only one reserved synthetic user/two known drafts and production had no users/listings/messages/staff/objects; the reviewed, already-authorized backups then ran normally. Both DPAPI exports passed decryption comparison. No review bypass or plaintext backup was used.
- **Affected files:** Phase 3 migration, public Edge adapter/contract, `public-listing.ts`, migration/policy/integration/query-plan tests, `verify-migrations.ps1` and the Phase 3 handoff.

### 2026-12-27 — Complete Phase 2 and build revision-based publication

- **Decision:** Release exact approved `b154978` through protected run `51967041290` after saved-credential readback and a fresh encrypted export. Keep real login disabled. Build Phase 3 around immutable submitted snapshots, a same-listing approved-revision pointer, a restricted public view and transactional versioned domain commands.
- **Reason:** Hosted production now matches verified staging. Publishing mutable base rows risks exposing unreviewed changes. Strictly validated JSON snapshots extend the existing revision model without a second copy of every revision field.
- **Alternatives:** Amend deployed migrations, publish base rows, invent attestation or processing evidence during backfill, or enable login to test.
- **Trade-off:** Historical schema-0 revisions stay private; historical publications require a fresh review. Photo readiness metadata is a prerequisite, not the Phase 4 processing pipeline. Keep canonical `listing_media` for the plan's photo records rather than splitting identity and authorization across duplicate tables. Snapshot validation and explicit whitelist projection remain mandatory.
- **Affected systems:** Forward migration `20261227040000`, Edge public readers, shared listing contract, policy/integration fixtures, Phase 2 production record and Phase 3 handoff. Fresh/upgrade, lifecycle/privacy and representative query-plan acceptance must pass before completion.


### 2026-12-26 — Hold production until the approved credential is actually stored

- **Decision.** Preserve the passing source-pinned production run at its review gate until GitHub confirms saving the owner-approved production-only credential. Keep login disabled and retain the owner's instruction to finish Phase 2 before Phase 3.
- **Reason.** The resolver and all 12 CI checks passed, but GitHub requires account authentication before accepting the replacement secret. Metadata still shows the earlier migration-only credential. Approving now risks a partial database/function rollout.
- **Alternatives.** Reuse a staging or account-wide credential, bypass protected CI, assume a submitted form is a saved secret, or report later phases complete before their exit gates pass.
- **Trade-off.** A required owner authentication step pauses release. The approved token/destination and production approval remain authorized; they do not need repeated consent unless scope or expiry changes. A transient approval-service credit failure executed no action and was resolved through the normal review path.
- **Affected systems.** Production GitHub environment/run `51967041290`, `FLOW.md` and the [production/Phase 3 continuation handoff](instructions/ROOM_POINT_PHASE_2_PRODUCTION_RELEASE.md). No production application data or schema changed.
- **27 December resumption.** Repeated passkey confirmations did not change GitHub's saved-secret timestamp. Prepare GitHub's offered authenticator-code screen for the owner instead of repeating the same passkey handoff or inferring success. Recover the retained approved token without creating another credential; actual authentication and verified secret storage remain prerequisites to the already-authorized deployment.

### 2026-12-26 — Pin protected CI and deployment to the approved historical source

- **Decision.** Add an optional full commit `source_sha` to backend releases. A main-only resolver accepts only commits in that workflow commit's history, then passes the exact SHA to all 12 CI checkouts and the deployment checkout. Verify deployment checkout equality before provider access.
- **Reason.** The owner approved production payload `b154978`, while main now contains later documentation. The former workflow always deployed the dispatch HEAD, which could not represent the exact approved source without rewriting main.
- **Alternatives.** Move main backward, weaken main-only environment rules, deploy manually, or silently substitute a documentation descendant.
- **Trade-off.** A small resolver/test job and reusable CI input are added. Workflow control code can be newer than the approved application payload; both SHAs must be recorded. Existing job identities, failed-CI blocking, production review and read-only repository permissions stay intact.
- **Verification.** Disposable Git-history acceptance, actual b154978 resolution, lint and pinned actionlint passed. Production application/migration/function source remains unchanged. The fresh encrypted production database export passed decryption comparison.
- **Affected systems.** Backend/reusable CI workflows, `scripts/resolve-release-source.ps1`, its Git-history test, `FLOW.md` and the [production release handoff](instructions/ROOM_POINT_PHASE_2_PRODUCTION_RELEASE.md).

### 2026-12-26 — Complete the staging retry at the exact approved source

- **Decision.** After independently confirming the staging secret save at `15:03:10 UTC`, retry only the failed deployment of run `51962465551` at `b154978`. Verify downloaded function/helper source, live disabled-login controls and retention behavior, then stop before production.
- **Reason.** Reusing the successful CI evidence and exact source avoids introducing an untested application change to recover from a credential-only failure. Healthy endpoints alone would not prove the new authorization code is deployed.
- **Alternatives.** Dispatch from newer documentation commits, deploy functions directly from the workstation, infer success from version numbers, or promote production immediately.
- **Trade-off.** `retention` correctly stays at version 1 because its source is unchanged; `api` advances to version 2. Source hashes normalize line endings and do not attest every vendored dependency. Signed-in hosted lifecycle/E2E and launch activation remain separate from disabled-login smoke acceptance.
- **Verified result.** Attempt 2 succeeded with all 12 CI checks successful, a no-op migration push, matching downloaded API/retention/shared source and passing health/CORS/access-denial/authorized-retention checks. The approved token stayed staging-only; setup tabs and transient token values were cleared. Production remains unchanged and undispatched.
- **Affected systems.** Staging Edge deployment and existing environment secret, `FLOW.md`, implementation status, backend plan and the [completed staging release handoff](instructions/ROOM_POINT_PHASE_2_STAGING_RELEASE.md). No application or migration source changed.

### 2026-12-26 — Publish Phase 2 and stop at the staging credential checkpoint

- **Decision.** Publish approved `b154978`, apply staging through protected CI, retain the successful database migrations after the Edge credential failure, and retry the same tested deployment only after the approved staging-only credential is securely saved. Keep real login disabled and do not start production.
- **Reason.** All 12 CI checks passed and both forward migrations applied, but the former database-only token lacks `edge_functions_read`. The owner approved a 24-hour replacement scoped only to staging; GitHub requires account confirmation before storing it.
- **Alternatives.** Deploy functions from the workstation, reuse an account-wide credential, roll back successful forward migrations, or count a partial release as complete.
- **Trade-off.** Staging temporarily has the new schema with the old API. Its public sign-in remains disabled, its hosted policy suite passes, and the protected deployment remains incomplete until the credential checkpoint is resolved. No production or branch permissions were added to the replacement token.
- **Affected systems.** GitHub main/staging environment, staging database and the [protected staging handoff](instructions/ROOM_POINT_PHASE_2_STAGING_RELEASE.md). No application source or migration changed.
- **Resumption evidence.** At 15:02 UTC, after the owner's reported access confirmation, resubmitting the approved secret still reopened GitHub's confirmation dialog and independent metadata retained the old timestamp. Keep the release pending rather than retrying with a known insufficient credential or interpreting an acknowledgement as a completed secret save.
- **Resolution.** The verified secret update at 15:03:10 UTC and successful protected attempt 2 supersede this temporary checkpoint. See the completion decision above; production is still pending approval.

### 2026-12-26 — Match hosted pgTAP setup to the database-owner test context

- **Decision.** In temporary hosted test copies only, explicitly select the `postgres` setup role and return to it after browser-role assertions. Keep the committed tests and actual anonymous/authenticated checks unchanged.
- **Reason.** Supabase's hosted `cli_login_postgres` connection does not inherit schema access to pgTAP in `extensions`. The unadapted command failed before assertions; the corrected owner-context run passed all 141 assertions and rolled back every fixture.
- **Alternatives.** Grant extra permanent privileges, move/reinstall provider extensions, remove assertions, or treat the failed setup as a passing test.
- **Trade-off.** The hosted operator must document the setup-role adaptation separately from the local command. It grants no new browser or service access and requires no application migration.
- **Affected systems.** Hosted staging policy verification, temporary test copies, `FLOW.md` and release evidence.

### 2026-12-26 — Keep local acceptance distinct from hosted Phase 2 completion

- **Decision.** Record Phase 2 as locally accepted and not production complete until its two forward migrations and matching API have passed a protected staging rollout and an approved production rollout. Keep real login disabled during this work.
- **Reason.** A fresh Docker-authorized acceptance run passes, but independent read-only queries show both hosted migration ledgers still end at `20261225181556`, and GitHub `main` remains `e30217f`. Passing local tests does not deploy the implementation.
- **Alternatives.** Treat local acceptance or healthy Phase 1 endpoints as hosted Phase 2 evidence; activate login while resolving deployment gaps.
- **Trade-off.** Release readiness and launch readiness remain separate. Google activation, real frontend sessions and future listing/revision writers need their own integration gates. No publication or hosted mutation is implied by this verification record.
- **Affected systems.** This log, `FLOW.md`, implementation status, backend plan and the [fresh Stage 2.5 verification/handoff](instructions/ROOM_POINT_PHASE_2_STAGE_2_5_AUTHORIZATION_TESTING.md).

### 2026-12-26 — Require positive controls for authorization acceptance

- **Decision.** Map every Stage 2.5 requirement to real HTTP/Data API or guarded SQL evidence. Include active admins, valid pending revisions, legitimate owner writes and unchanged-resource before/after revocation controls. Assert denied attempts leave state/version unchanged.
- **Reason.** A rejection can otherwise pass because a fixture is missing, its state is invalid or its supposed admin lacks an actual membership. The earlier revocation predicate test also had a non-reviewable parent and needed an independent positive control.
- **Alternatives.** Count only denied requests, rely on hidden UI controls, or treat unsupported writer routes as implemented feature authorization.
- **Trade-off.** More synthetic fixtures are needed. Future listing/moderation writers still need their own end-to-end tests; current acceptance proves their guards and unavailable raw writes without inventing feature endpoints.
- **Affected systems.** `supabase/tests/004_authorization.sql`, `005_authorization_acceptance.sql`, the real authorization integration suite and the [Stage 2.5 coverage/evidence handoff](instructions/ROOM_POINT_PHASE_2_STAGE_2_5_AUTHORIZATION_TESTING.md).

### 2026-12-26 — Make full authorization acceptance a required CI entry point

- **Decision.** Add `test:authorization` to run units and the complete disposable backend harness, with a required-workspace marker that prevents silent Edge-suite skipping. Route the existing CI Auth job through it and preserve its job identity/protected release dependencies.
- **Reason.** A lightweight Auth-only run must not be mistaken for the complete Auth/role/ownership/staff/RLS gate. The default smaller harness legitimately omits Edge acceptance.
- **Alternatives.** Rely on manually remembering the full-harness flag or remove the smaller Auth-only mode.
- **Trade-off.** The full entry point needs Docker and takes longer. Fast mode remains available but cannot satisfy the required acceptance marker. The marker is a test execution guard, not application authorization.
- **Affected systems.** `scripts/verify-stage2-authorization.ps1`, test environment helper/unit case, `package.json` and `.github/workflows/ci.yml`.

### 2026-12-26 — Verify browser lockout separately from backend permissions

- **Decision.** Keep real frontend login disabled, run all frontend/mock regressions, and test trusted backend identities only through synthetic local Auth/Data API/Edge sessions.
- **Reason.** The owner has deferred real login until launch. Backend authorization must be proven independently of browser button/session previews.
- **Alternatives.** Activate public login for the rehearsal or use mock-only role checks as backend evidence.
- **Trade-off.** Browser and backend evidence remain separate until later real-session integration. Hosted health/login-disable probes do not prove deployment of the local Phase 2 implementation.
- **Affected systems.** The acceptance evidence, browser/Edge verification workflow, `FLOW.md` and implementation status. No production authorization rule or migration changes.

### 2026-12-26 — Centralize resource authorization in PostgreSQL and retain RLS for API reads

- **Decision.** Use private active-account/staff/resource predicates as the authority. Resolve the provider-verified UUID through a service-only context RPC, deny failed/malformed resolution, and perform private reads with the user's JWT/RLS. Public listing reads use an anonymous client. Editable metadata/body IDs never supply authority.
- **Reason.** Scattered API checks and privileged reads could disagree with direct Data API rules. Some baseline private reads omitted account status, and staff could read enquiry text contrary to the frozen product scope.
- **Alternatives.** Duplicate policy logic in every handler, trust cached JWT/browser roles, or continue using the service bypass for all reads.
- **Trade-off.** A protected request makes a live context lookup and fails closed during authorization outages. Active staff retain legitimate listing/profile review visibility but gain no extra private enquiry access. A provider anon key is used only to establish the server-side user-scoped reader.
- **Affected systems.** Migration `20261226125804`, API identity/read handlers, `_shared/authorization.ts`, RLS, the [authorization matrix](docs/architecture/authorization-matrix.md) and SQL/real-API tests.

### 2026-12-26 — Serialize integration suites that change authorization permissions

- **Decision.** Run Auth/profile/authorization integration files serially in one disposable stack; retain simultaneous requests inside the explicit reply/close race case.
- **Reason.** The fail-closed test temporarily removes a service RPC permission. Parallel lifecycle files could observe that deliberate outage and fail for unrelated reasons.
- **Alternatives.** Start a separate Docker stack per file or omit the permission-failure test.
- **Trade-off.** Slightly longer sequential client tests avoid extra Docker resources and preserve deterministic failure coverage. The stack remains synthetic, loopback-bound and removed after the run.
- **Affected systems.** `test:auth:integration`, `tests/integration/authorization.test.mjs`, the full Auth verifier and CI's existing Auth job.

### 2026-12-26 — Require atomic version checks and deny unsupported mutation paths

- **Decision.** Add server-incremented listing/revision/enquiry versions and a private transaction-only actor/resource/state/version guard. Integrate it into current enquiry/report RPCs. Reply/close require a strong quoted If-Match or matching positive integer body version. Raw application table writes are revoked, including from the Edge role; unimplemented listing/revision writers remain unavailable.
- **Reason.** An authorization preflight followed by an independent write can race with state changes. A stale reply/close or review decision must not overwrite another transition. Future revision decisions need both revision and parent versions and cannot be self-reviewed by an owner/admin.
- **Alternatives.** Unversioned writes, client capability flags, direct table mutations, or a separate permission RPC before a later write.
- **Trade-off.** Older unversioned reply/close clients fail closed and must fetch/send a current version. Listing/moderation feature APIs remain later work and must invoke the guard in their write transaction. Protected database operators remain trusted.
- **Affected systems.** Version columns/triggers, private assertion helper, RPC compatibility delegates, API CORS/error/version handling, migration upgrade fixtures and the reply/close race test.

### 2026-12-26 — Bind visibility to current listing, owner and revision state

- **Decision.** Hide unavailable listings and listings whose owner is inactive/banned from public eligibility. Public media needs a matching approved revision when linked; deleted and cross-listing media fail closed. Storage owners cannot directly remove tracked media. Preserve legitimate participant history and owned idempotent results after delisting.
- **Reason.** A published/approved flag alone is insufficient when account, parent or revision state has changed. Moderator membership is not permission to read unrelated private messages.
- **Alternatives.** Check only a published/media flag, trust uploader/submitter IDs, or give staff a blanket resource override.
- **Trade-off.** Existing issued 60-second media URLs can outlive a state change. New writes require fresh eligibility, while cached creation results remain historical and do not authorize later actions. The complete publication/media workflows are still later phases.
- **Affected systems.** Resource/Storage RLS, public anonymous reads, authorized-media path RPC, idempotency wrappers and the [Stage 2.4 handoff](instructions/ROOM_POINT_PHASE_2_STAGE_2_4_AUTHORIZATION_PREDICATES.md).

### 2026-12-26 — Complete Auth-linked profiles with a compatible account-type field

- **Decision.** Add profile status and a generated `account_type` over the existing constrained student/owner `role`. Create/backfill profiles from provider UUIDs through a hardened trigger. Grant clients only self display-name/city updates; identity, account choice/status and timestamps remain protected.
- **Reason.** The Stage 2.3 record contract needs explicit account state while the currently deployed API still reads `role`. A generated projection preserves compatibility without two independently mutable identity fields. Initial metadata selects only a non-staff account type and cannot later promote the account.
- **Alternatives.** Rename/remove `role` immediately, maintain two writable columns, or create profiles in the browser after signup.
- **Trade-off.** The legacy backing name remains until a separately reviewed compatibility removal. Existing staff profile visibility is preserved; resource-specific authorization remains Stage 2.4. Database profile status does not itself complete every account-deletion or business authorization flow.
- **Affected systems.** Migration `20261226042054`, Auth profile trigger/backfill, profile grants/RLS, the Edge account lookup and the profile/Data API tests.

### 2026-12-26 — Provision staff only through protected SQL operators

- **Decision.** Use canonical `staff_memberships` with grant UUIDs, one active grant per user, grant/revocation evidence and atomic audit records. Private invoker functions and a protected CI operator script manage grants. Browser/admin accounts and Edge credentials cannot write memberships or execute operator functions. Bootstrap may omit an Auth actor and records the external operator context.
- **Reason.** Staff authority must be independent of editable profile/metadata fields. SQL-owner authority plus existing per-environment CI secrets/production approval creates a concrete provisioning and recovery process without a public admin registration endpoint.
- **Alternatives.** Store staff in a profile field or JWT metadata, let Edge credentials grant roles, or expose an admin self-service role endpoint.
- **Trade-off.** Operators need reviewed database access and explicit record UUIDs. A role change is revoke/new grant. There is no browser role-management UI. Protected database owners remain trusted; attribution parameters do not replace their authorization.
- **Affected systems.** `staff_memberships`, the private schema, `is_staff()`, API staff checks, `scripts/manage-staff-membership.ps1`, `manage-staff.yml`, the operator runbook and policy/real-API tests.

### 2026-12-26 — Preserve and quarantine legacy staff grants during upgrade

- **Decision.** Retain legacy staff history inactive with migration evidence, provide a SELECT-only security-invoker `staff_members` compatibility view, and require new reviewed grants. Verify fresh/previous/original-baseline migrations, missing-profile backfill and both application schemas' lint.
- **Reason.** Legacy rows have no reason or approval reference, and silently preserving activity would bypass the new provisioning contract. Read aliases support staged deployment while retaining evidence.
- **Alternatives.** Delete legacy rows, silently grandfather their authority, or break the deployed API by removing the old read names.
- **Trade-off.** Previously active staff need operator reapproval. Full rollout must include the matching API before validating new account-status behavior. The new migration/API/operator workflow is locally verified and has not been deployed to hosted projects in this change.
- **Affected systems.** The forward migration, migration upgrade fixtures/assertions, compatibility view, CI rehearsal, [Stage 2.3 handoff](instructions/ROOM_POINT_PHASE_2_STAGE_2_3_PROFILE_STAFF_RECORDS.md) and operational runbook.

### 2026-12-26 — Choose memory-only account sessions for static GitHub Pages

- **Decision.** Use Supabase's browser SDK with document-local access/refresh tokens and a custom storage adapter. Only validated PKCE verifier/index records enter tab storage, for ten minutes. Use independent SDK storage/channel keys per document. Keep the application login gate fixed off. The access-token policy is one hour, explicit and verified on disposable local Auth.
- **Reason.** This preserves the approved free Pages/external-API architecture without persisting login tokens on its shared origin. The short-lived verifier lets a full-page confirmation/recovery redirect return to a fresh client.
- **Alternatives.** A dedicated API host issuing HttpOnly session cookies, a server-capable frontend host, persistent SDK Web Storage, or all-memory PKCE that cannot survive a redirect.
- **Trade-off.** Hard reloads require signing in again, tabs hold independent sessions, and recovery requires the originating verifier. Active same-origin XSS can still compromise identity. Browser closure does not revoke a stolen token. Issued access tokens can remain valid until expiry. The scoped engineering security review approves the model and records these limits in the [Stage 2.2 handoff](instructions/ROOM_POINT_PHASE_2_STAGE_2_2_STATIC_SESSION_MODEL.md).
- **Affected systems.** `src/features/auth/session.ts`, the browser client and Auth facade/provider, local Auth configuration, the disposable harness, Auth unit/integration tests, and Chromium acceptance tests. No new service, database migration or hosted Auth activation.

### 2026-12-26 — Request global logout and clear local credentials on failure

- **Decision.** Explicit logout and completed recovery request global provider logout. Clear and fence local session storage even on provider failure, finish local SDK sign-out, and report remote revocation as unconfirmed. API requests explicitly omit cookies and reject HTTP redirects.
- **Reason.** A logout failure must not silently retain local credentials. Bearer-only API requests preserve the external API boundary and avoid reliance on cross-site cookies.
- **Alternatives.** Retain the session on failed global logout, sign out only one session, synchronize tokens across tabs, or use credentialed cookies.
- **Trade-off.** Logout ends other refresh sessions when online, and an offline operation cannot promise remote revocation. Other tabs need a provider check/expiry to discover logout. Automatic mutation replay remains absent.
- **Affected systems.** `src/features/auth/provider.ts`, `src/lib/backend/api.ts`, the session adapter, lifecycle/unit tests and the session review record.

### 2026-12-26 — Implement Auth behind the disabled application entry point

- **Decision.** Add the Supabase provider operations as a testable adapter and keep the application gate fixed off. Use a disposable local project with email confirmation enabled to verify the provider lifecycle. Keep hosted Auth configuration at its disabled state.
- **Reason.** Stage 2.1 needs working provider integration while the owner has deferred real login until launch. A local mail service can verify confirmation and recovery without real recipients.
- **Alternatives.** Enable hosted login now or test only mocked responses.
- **Trade-off.** The browser uses preview forms until the Stage 2.2 session-model review and launch activation. The local tests keep sessions in memory. Logout revokes refresh access, and access-token expiry still controls the lifetime of an already issued token.
- **Affected systems.** `src/features/auth/provider.ts`, `src/lib/backend/auth.ts`, the browser client, the demo return redirect, the Auth test harness, and the new CI Auth job.

### 2026-12-26 — Release the Storage correction with separate project credentials

- **Decision.** Use distinct 24-hour Supabase tokens for the staging and production GitHub environments. Grant database write access and read-only project, branch, and pooler access. Apply the Storage policy migration through the database-only release workflow after staging verification and explicit owner approval for production.
- **Reason.** Each CI job can reach only its selected project. The release has a verified encrypted backup, a passing test run, and an auditable GitHub approval.
- **Alternatives.** Reuse the workstation's account-level credential or keep a permanent deployment token.
- **Trade-off.** Later releases require fresh credentials after these tokens expire. Both tokens are stored in GitHub environment secrets.
- **Affected systems.** Supabase project tokens, the staging and production GitHub environments, migration `20261225181556`, and the release handoff.

### Database-only releases through protected CI

- **Decision.** Add a migration-only option to the existing protected Supabase workflow. The release script applies migrations with Vault updates skipped and exits before deploying Edge Functions.
- **Reason.** The Storage correction changes database policies. A database-only release can use a project-scoped token with migration and connection permissions.
- **Alternatives.** Run the full backend release or push migrations from a workstation session.
- **Trade-off.** The operator selects the migration-only option explicitly. The same CI, environment restriction, and production approval still apply.
- **Affected systems.** `.github/workflows/deploy-backend.yml`, `scripts/deploy-supabase.ps1`, and the migration runbook.

### 2026-12-25 — Restore the Phase 0 migration and reconcile Storage ownership forward

- **Decision.** Restore the exact initial migration from `ad1e81b` and add `20261225181556` for the three Storage ownership policies. The verifier permits only the known prior amended blob to return to the locked blob. A local bootstrap stages the previously deployed text casts in a temporary copy for Supabase's current text column.
- **Reason.** Current Supabase cannot compare `storage.objects.owner_id` directly with a UUID. The historic SQL needs a compatible execution copy on today's provider image, while Git history and later releases need the original file and a forward-only correction.
- **Alternatives.** Leave the historical edit in place, add a backdated migration, or alter the provider's Storage column.
- **Trade-off.** New local and CI stacks use the compatibility bootstrap before the repository entry points start. Strict `public` lint and Storage pgTAP run separately because the all-schema lint diagnostic is in provider SQL.
- **Affected systems.** The initial and forward migration files, local startup and verification scripts, CI database jobs, and migration and Storage tests.

### 2026-12-25 — Use the local gateway key for the anonymous API suite

- **Decision.** Reuse the optional process-only `ROOM_POINT_LOCAL_HEALTH_KEY` for the loopback API test via the `apikey` header. Keep bearer authorization out of those requests.
- **Reason.** A developer gateway may require an anon key, while the integration suite still needs to verify the absence of an authenticated user session.
- **Alternatives.** Change gateway authentication or insert a user session into the test.
- **Trade-off.** Developers may need to supply the disposable key in their test process. Credential-free local CI keeps its existing path.
- **Affected systems.** `tests/integration/local-api.test.mjs`, `tests/README.md`, and the Phase 1 verification handoff.

### 2026-12-25 — Require passing CI and approval for releases

- **Decision.** Split validation into independent jobs. Pages accepts a successful same-repository push CI run on `main`, checks the exact SHA, and requires the `github-pages` environment. Hosted backend releases call the same CI workflow and require the selected GitHub environment.
- **Reason.** Approval is meaningful only after the release candidate passes its checks. Code from a failed run, pull request, fork, or unrelated branch must never enter the Pages deployment workflow. Backend credentials are scoped to the release environment.
- **Alternatives.** Deploy directly through a workstation CLI, use a single validation job, or rebuild Pages from the latest branch tip.
- **Trade-off.** The backend workflow reruns CI and an owner must explicitly approve each production or Pages deployment. A rehearsal can verify the approval and failure paths without accessing Supabase deployment credentials.
- **CI follow-up.** The first Ubuntu runner reached the target schema but failed to remove Supabase's hidden temp data. The verifier now uses forced cleanup inside the already validated disposable path. This preserves the cleanup check and leaves the deployed SQL intact.
- **Affected systems.** `.github/workflows/`, the `production`, `staging`, and `github-pages` GitHub environments, `scripts/deploy-supabase.ps1`, `supabase/tests/`, and automated API and backend tests.

### 2026-12-25 — Rehearse migrations on disposable Supabase databases

- **Decision.** Use the pinned Supabase CLI and a new local Postgres instance for each fresh and upgrade rehearsal. Use Git history to enforce append-only migrations and database queries to verify the applied versions, schema, and synthetic data.
- **Reason.** The initial schema depends on Supabase's Auth and Storage schemas. The upgrade path checks preservation of existing rows and reproduces the missing service-role grant that had affected staging. Comparing against the Git base also catches a rewrite already committed on a candidate branch.
- **Alternatives.** Replay SQL in plain Postgres, reset the developer's local stack, or use the hosted staging project for every CI run.
- **Trade-off.** The migration job requires Docker and starts more than one database. It uses no hosted project credentials, and stopping each disposable instance leaves the normal development stack available.
- **Affected systems.** `scripts/verify-migrations.ps1`, `tests/integration/migration-*.sql`, the migration CI job, and the [migration runbook](docs/runbooks/migrations.md).

### 2026-12-25 — Verify backend boundaries from the actual Pages build

- **Decision.** Keep application backend code under Supabase and public response types under `src/shared/contracts/`. Check the Turbopack graph emitted by the production Pages build and match it to the exported browser chunks before upload.
- **Reason.** The graph identifies direct and indirect module dependencies even when the emitted JavaScript drops their source names. The existing environment scan still checks credential names and formats.
- **Alternatives.** Scan minified filenames or text alone, lint only direct imports, or generate source maps for upload.
- **Trade-off.** Pages builds generate local analyzer diagnostics and perform a fresh Turbopack compilation. A warm build produced an analyzer panic after a route was removed. The Pages config disables the build cache to avoid reusing that state. The verifier depends on the pinned Next.js analyzer schema and stops when that schema changes.
- **Affected systems.** `src/shared/`, `src/lib/backend/`, `next.config.ts`, `scripts/build-pages.mjs`, `scripts/check-pages-boundary.mjs`, `tests/unit/`, and both GitHub workflows.

### 2026-12-25 — Keep backend configuration out of the Pages build

- **Decision.** Split public frontend configuration from Edge Function configuration. Pin Pages to mock mode through a shared build command and scan the full static output in CI and again before deployment uploads it.
- **Reason.** Next.js can inline public variables and prerendered values into client output. A check on the finished artifact covers JavaScript, HTML, and navigation payloads. Using the same build command prevents CI and deployment from drifting.
- **Alternatives.** Keep a combined template, scan source only, or check only the deployment build.
- **Trade-off.** CI runs one additional static build. The scanner covers known names and formats, so changes to backend credential conventions also require updating its rules. Separate API-mode testing remains available outside the Pages build.
- **Affected systems.** `.env.example`, `supabase/functions/.env.example`, `package.json`, `scripts/build-pages.mjs`, `scripts/check-pages-environment.mjs`, and both GitHub Actions workflows.

### 2026-12-25 — Keep real login disabled until final launch

- **Decision.** The owner chose browser-local demo access for the current release. Google sign-in is planned for final launch. Hosted email, Google sign-in, and public signup are disabled. Application API routes that require a user still enforce token and role checks.
- **Reason.** The hosted foundation can be verified before the product accepts real account data or requires OAuth credentials.
- **Alternatives.** Keep email/password for the current release or provision separate Google clients now.
- **Trade-off.** Hosted account and participant workflows will need launch-time verification with the approved Google configuration. The callback URL stays reserved and serves a static landing page.
- **Affected systems.** `app/(auth)/`, `src/lib/backend/client.ts`, Supabase Auth settings, and the Phase 0 and Phase 1 handoffs. This supersedes the previous callback-session behavior and login-provider decisions.

### 2026-12-25 — Use separate protected artifacts and function credentials

- **Decision.** Back up the exact staging and production project refs to separately named Windows-user-encrypted snapshots before migration and after deployment. Create a different random retention secret for each project and verify the saved digests. Rehearse restoring the reserved staging fixtures in place.
- **Reason.** The Free plan requires manual backups. Separate project refs, paths, and secrets preserve isolation. Resetting the two reserved fixtures exercises the staging test baseline without clearing provider-managed services.
- **Alternatives.** Scheduled paid backups, a shared retention token, or clearing the hosted staging database for each test refresh.
- **Trade-off.** The first snapshots are encrypted to the current Windows account. Off-site recovery and a complete restore remain release tasks. In-place fixture recovery covers the two reserved rows and leaves unrelated staging data intact.
- **Affected systems.** `scripts/export-stage1-database.ps1`, `scripts/configure-stage1-retention.ps1`, `scripts/restore-stage1-fixtures.ps1`, and both Supabase projects.

### 2026-12-25 — Enforce API and retention authorization at their handlers

- **Decision.** Configure the public `api` function for project publishable-key requests. Auth verifies bearer tokens on protected routes before business operations. `retention` requires its own project-specific secret on `POST` before executing the service-role RPC.
- **Reason.** Public health, listings, and CORS preflight need to work without a user session in the demo release. The functions use separate credentials and explicit access rules.
- **Alternatives.** Require the legacy gateway JWT globally, or move public endpoints to a third Edge Function.
- **Trade-off.** The function handlers own the security checks, so smoke tests verify that requests without the required credentials are denied.
- **Affected systems.** `supabase/config.toml`, both Edge Functions, and `scripts/verify-stage1-environments.ps1`.

### 2026-12-25 — Declare the Edge Function's Postgres grants

- **Decision.** Grant `service_role` the reads and audit insert the API uses in an explicit migration. Existing mutations continue through restricted RPCs.
- **Reason.** Staging returned `LISTINGS_UNAVAILABLE`. A database check confirmed that hosted `service_role` inherited no `SELECT` privileges for listings, cities, or localities.
- **Alternatives.** Rely on local defaults or grant all privileges on every public table.
- **Trade-off.** API changes that need new database access also need a matching migration and live test.
- **Affected systems.** `supabase/migrations/20261225000000_grant_edge_service_access.sql` and the hosted API database access path.

### 2026-12-24 — Verify environment boundaries with service-level evidence

- Use distinct GitHub Pages and production backend environments. Require the repository owner's review on `main` for production, with administrative bypass disabled. The owner can review their own deployment because no additional reviewer was provided.
- Keep the staging and production media buckets private in their separate Supabase projects. Reuse the migration's bucket name and upload limits so a future migration can manage the same resources. Use the owner-confirmed localhost port 3001 for staging Auth and the GitHub Pages application URL for production Auth.
- Set the approved production Edge Function CORS origin to `https://missingo01.github.io`. The origin excludes the `/room-point` path because browsers send the origin as scheme and host. Keep staging CORS scoped to `http://localhost:3001`.
- Add a static Auth callback page because the public callback returned `404`. Let the existing Supabase browser client consume the callback URL and verify the session. Offer only fixed application links after verification, and check both Auth landing pages in the Pages build.
- Separate static configuration checks from live HTTP probes. A gateway `401` or an API `404` is evidence of reachability with a failed application acceptance check.
- Keep synthetic PG and shop fixtures in a separate script with a fixed staging target and an owner/slug guard. This makes ordinary fixture restoration repeatable without a full database reset and keeps demo records outside production migrations.
- Use `Deno.serve` for both Edge Function entry points. Revoke execute privileges inherited through PostgreSQL's `PUBLIC` role in a follow-up migration to keep server-only RPCs scoped to the service role. Pin the deploy helper to the explicit project reference and stop on CLI failures.
- The affected systems are GitHub Actions production protection, both hosted Storage projects, `scripts/`, `supabase/`, and the Stage 1.1 handoff.

### 2026-12-24 — Persist decision and flow documentation in the repository

- **Decision:** Maintain this `Decisions.md` file and [`FLOW.md`](FLOW.md) as mandatory project documentation, and enforce that rule in `AGENTS.md`.
- **Reason:** The project needs an auditable record of why implementation choices were made and how execution moves through the system; relying on conversational memory is not durable enough.
- **Alternatives considered:** Keep notes only in chat; store notes only in the Phase 0 handoff; use an external workspace note.
- **Trade-off accepted:** Repository documentation adds a small maintenance cost to each meaningful change, but it remains versioned, reviewable, and available to every future coding agent.
- **Affected files:** `AGENTS.md`, `Decisions.md`, `FLOW.md`.

### 2026-12-23 — Keep GitHub Pages static and host the backend externally

- **Decision:** Keep the Next.js frontend as a GitHub Pages static export and use an external HTTPS backend. Do not use Next.js API routes, Route Handlers, or Server Actions for backend execution.
- **Reason:** GitHub Pages serves static files and cannot execute a server runtime. Keeping the boundary explicit prevents private credentials, database access, and privileged operations from entering the Pages artifact.
- **Alternatives considered:** Move the web application to a server-capable host; add a separate Node API service.
- **Trade-off accepted:** Cross-origin API configuration and deployment coordination are required, but the frontend hosting decision remains compatible with the existing public Pages deployment.
- **Affected files:** Phase 0 handoff, architecture documentation, frontend backend adapter, Supabase Edge Function API.

### 2026-12-23 — Use Supabase Free in Mumbai for the initial backend

- **Decision:** Use Supabase Auth, PostgreSQL, private Storage, and Edge Functions in separate Free staging and production projects in Mumbai (`ap-south-1`), with a local Supabase CLI environment.
- **Reason:** It provides the required Auth, relational database, RLS, private media, and HTTPS function runtime in one managed boundary while honoring the current $0 launch constraint.
- **Alternatives considered:** Supabase plus a separate API service; another managed database/auth provider; a self-hosted backend.
- **Trade-off accepted:** Free-plan quotas, inactivity pausing, limited backup posture, and manual encrypted exports are accepted for the initial launch. No paid overage or upgrade is implicit.
- **Affected files:** `supabase/`, `.env.example`, backend plan, Phase 0 handoff, hosted-state verification.

### 2026-12-23 — Keep shops as a separate backend domain

- **Decision:** Include commercial shops in backend v1 as listing kind `shop` with category `shop`, separate fields, moderation projection, and discovery behavior from residential listings.
- **Reason:** The frontend already has a distinct shop directory and wizard. Keeping the domain separate prevents commercial fields and rules from contaminating residential categories and queries.
- **Alternatives considered:** Keep shops frontend-only; mix shops into the residential listing enum.
- **Trade-off accepted:** The backend has an additional domain and test surface, but the data model and public projections remain clearer and safer.
- **Affected files:** migration, Edge Function API, OpenAPI contract, frontend adapter, Phase 0 documentation.

### 2026-12-23 — Preserve mock mode while adding real backend mode

- **Decision:** Default the frontend to `mock` mode and support explicit `staging`/`production` modes through public environment configuration. Real mode fails clearly when required public configuration is missing.
- **Reason:** Existing prototype workflows and browser acceptance tests must remain usable while backend deployment is staged separately.
- **Alternatives considered:** Replace mock mode immediately; silently fall back to mock data when a real API is unavailable.
- **Trade-off accepted:** Two execution paths must be maintained temporarily, but silent production fallback is avoided because it could hide backend outages or create misleading user behavior.
- **Affected files:** `src/lib/backend/`, auth form, listings page, enquiry composer, `.env.example`.

### 2026-12-24 — Provision local Supabase with Docker and keep hosted environments separate

- **Decision:** Use the repository Supabase CLI configuration for local development, run it in Docker, seed only synthetic data, and keep staging/production as separate Free Mumbai projects with separate project-scoped credentials and operational records.
- **Reason:** Stage 1.1 requires isolation across database, Auth, Storage, API origin, logs, backups, and test data. The existing local configuration provides the disposable environment while the two hosted project references provide the hosted isolation boundary.
- **Alternatives considered:** Use one hosted project for all environments; use local-only SQLite/Postgres without Supabase Auth/Storage parity; copy staging data into production.
- **Trade-off accepted:** Free-plan hosted backups remain manual encrypted exports and remote migrations/functions are staged separately; this avoids cross-environment data leakage and accidental production writes.
- **Affected files:** `supabase/config.toml`, `supabase/seed.sql`, `supabase/migrations/20261223000000_room_point_initial_schema.sql`, `instructions/ROOM_POINT_PHASE_1_STAGE_1_1_ENVIRONMENTS.md`, `scripts/verify-stage1-environments.ps1`.

### 2026-12-24 — Compare Storage owner IDs as text in Storage RLS policies

- **Decision:** Compare `storage.objects.owner_id` with `auth.uid()::text` in Storage insert/read/delete policies.
- **Reason:** Supabase Storage exposes `storage.objects.owner_id` as text, while `auth.uid()` returns UUID. Direct comparison prevents the migration from applying.
- **Alternatives considered:** Cast `owner_id` to UUID; change the managed Storage table; remove owner checks.
- **Trade-off accepted:** Text comparison preserves the managed table type and avoids invalid casts while retaining owner-scoped access checks.
- **Affected files:** `supabase/migrations/20261223000000_room_point_initial_schema.sql`.

### 2026-12-27 — Stage 4.2 staged media implementation and acceptance

- **Decision:** Use ten-minute database reservations plus the verified owner's JWT and exact-path Storage INSERT RLS, rather than provider signed-upload tokens. Finalization revokes the reservation and never trusts browser-supplied object paths or processing facts.
- **Reason:** Provider signed-upload URLs last two hours; revocable reservations enforce the shorter policy lifetime and stop raw re-upload after processing/deletion.
- **Alternatives:** Reusable provider upload tokens; proxy all image bytes through the API; browser-only normalization.
- **Trade-off:** The browser needs its existing provider session for direct quarantine upload. Real login remains disabled; only disposable synthetic acceptance accounts exercise this path.
- **Decision:** Pin Apache-2.0 ImageMagick WASM 0.0.47 and verify its generated x86 asset digest. Reconstruct two JPEG variants sequentially, convert color, apply orientation and strip metadata. No native, paid or third-party scanning fallback.
- **Reason/trade-off:** This supports JPEG/PNG/WebP under a bounded decoder in the Edge runtime, but actual runtime/worker-reuse feasibility must pass before enabling uploads. The default database upload gate is closed.
- **Runtime decision:** One authorized processing job per decoder isolate. The tested Supabase runtime mocks `Deno.exit`; `serve().shutdown()` closes the listener without reliably retiring the pooled isolate. A delayed, sanitized `MEDIA_WORKER_RETIRED` terminal exception retires it after the small response; repeated real Edge calls proved distinct workers. Concurrent processing fails busy.
- **Alternatives/trade-off:** Worker reuse and listener shutdown were tested and rejected. Intentional retirement creates an expected runtime error log and cold start per job; monitoring must distinguish this exact fixed code. Hosted response flushing, retirement and resource behavior require staging acceptance before enabling uploads. The 100 ms flush delay is locally verified, not a hosted guarantee.
- **Operations decision:** Deploy the third function and configure fifteen-minute cleanup only through successful protected CI. Reuse the environment-specific retention credential in GitHub environment secrets and encrypted database Vault. Send secret-bearing SQL only on stdin, suppress provider errors, and keep the cron command credential-free. Deployment configures the budget and leaves uploads disabled.
- **Fixture decision:** Historical SQL/query-plan fixtures explicitly create synthetic provenance through test-only helpers. They are never application migrations/seeds or byte-validation evidence; actual Storage/WASM integration supplies that evidence.
- **Verified locally:** 216 pgTAP assertions; full Auth/authorization integration (44 cases including initial media acceptance), followed by seven expanded media cases; 11 media/codec/operator tests; fresh/three upgrade/repeat rehearsals with clean strict lint; Pages export/boundaries; zero dependency advisories. Hosted rollout remains pending.
- **Affected:** Shared media modules, processor/API/retention functions, two forward migrations, CI/deployment/operator scripts, tests, API contract and asset preparation. Exact evidence and limits: `instructions/ROOM_POINT_PHASE_4_STAGE_4_2_STAGED_UPLOADS.md`.

### 2026-12-27 — Correct staging-only acceptance findings before completing Stage 4.2

- **Decision/reason:** Use a private `x-media-processor-secret` header backed by the existing environment-specific server-only retention credential. The hosted exact service-Bearer string comparison returned 404 for the privileged benchmark, despite local success. Explicit private capability checking survives provider gateway bearer handling. Public/user/service bearer tokens alone remain insufficient; the header is never in a frontend response or CORS allowlist.
- **Alternative/trade-off:** Do not relax the worker to any JWT or trust an unverified role claim. Reusing the existing background-job credential avoids a new secret-management permission/token and shares the trusted processing/retention boundary; rotate both uses together. Missing configuration fails closed.
- **Decision/reason:** Separate secret-bearing configuration mutation from its single read-only evidence query. Hosted CLI output contains multiple JSON documents for a multi-statement transaction; parsing that as one JSON value failed after configuration had committed. Mutation output stays suppressed, and tests now reproduce multiple documents/trailing provider text.
- **Decision/reason:** Add forward migration `20261227080000_account_deletion_media_retention.sql`. Current-publication protection must stop overriding the thirty-day deadline once either the profile or Auth identity is marked deleted. Active publication and authorized holds remain protected. New regression tests cover both deletion markers, thumbnails and raw deadlines. Published migrations remain immutable.
- **Hosted verification flow:** A fixed-staging-only operator test benchmarks four fresh workers before opening any temporary upload gate, uses only admin-generated synthetic sessions while public login stays off, exercises the full upload/moderation/access/revocation flow, and closes the gate/removes fixtures in `finally`. Production is never a selectable target.
- **Affected:** API/processor auth, disposable test setup, operator/verifier scripts, forward migration, policy/media/operator/hosted tests and Stage 4.2 handoff. These are repairs within the owner-approved staging rollout; production remains unchanged.
- **Benchmark-test correction:** Protected run `52065396694` passed all 224 policies and the actual upload paths but a subsequent benchmark reached the old worker during its 100 ms retirement window and received the documented `MEDIA_BUSY`. Both benchmark harnesses now retry only that 409 at most eight times/150 ms, sharing a thirty-second deadline; successful work still requires fresh worker IDs and the original byte/dimension/output/CPU/memory bounds. Visibility failure messages log only error codes, never signed URL response bodies.
- **CLI protocol correction:** Live read-only probes reproduced Supabase CLI 3.8 `--agent auto` output differences: bare arrays outside an agent, `{rows: ...}` envelopes under Codex. Stage 4 JSON-consuming operators now select documented `--agent yes` explicitly; the operator test asserts that flag. Protected run `52065987542` passed all thirteen checks and deployed the matching functions/ten migrations but exposed this remaining operator-format assumption. Format selection changes no authorization or application data contract.
- **Operator reproducibility:** `verify-stage4-staging-media.ps1 -RunSyntheticRehearsal` loads existing DPAPI keys only into a child environment, fixes staging as the sole target, invokes the recorded hosted test and restores/clears credentials in `finally`. No production selector or credential output is provided.

### 2026-12-27 — Accept Stage 4.2 in staging and verify the deployed compiler output

- **Decision/reason:** Use the provider's supported Docker unbundler for the 15 MB processor; its server-side export endpoint returned HTTP 500. Docker exports JavaScript with TypeScript annotations erased and formatting/redundant parentheses changed. `verify-media-source.mjs` compares all eleven executable syntax trees after the same type erasure, preserving names, literals, operators, declaration scope, grouping, directives, optional-chain boundaries and child order. Compare WASM bytes separately by exact SHA-256.
- **Alternatives/trade-off:** Raw text comparison falsely rejected compiled output; bundle metadata alone does not establish executable equivalence. Operator source verification now needs Docker and the installed TypeScript package. Three regression tests prove normalization and reject changed authorization, limits, operators, scopes, grouping/directives and optional chains. These are verification-tool changes; deployed application source is unchanged.
- **Accepted evidence:** Protected staging run `52067096358` at `d2fe1c2` succeeded with all thirteen checks and deployment. Ten migrations reach `20261227080000`; API v5, retention v3 and processor v2 are ACTIVE. Hosted 224 policies rolled back cleanly; four hosted media cases passed, including all formats/moderation/display/revocation and physical invalid-raw cleanup. Source/WASM verification passed. Cold hosted boundary processing was 388.7/646.9/407.7 ms, with a fourth JPEG 395.4 ms in a fresh worker. Fixture counts returned to baseline and uploads closed; public signup/email/Google and frontend real login remain disabled.
- **Scope:** Stage 4.2 backend/staging is complete. Production stays on Phase 3 with no Phase 4 schema; no production rollout is authorized. Stage 4.3 full media security/expiry testing and Stage 4.4 browser integration remain separate.
- **Affected:** Source-verifier scripts/tests, `package.json`, FLOW.md, implementation status, development plan and Stage 4.2 handoff.
- **Final repository acceptance:** Main verification commit `111899b` passed all thirteen checks in run `52095958947`, including fourteen media/source/operator units. Its application/functions/migration content is identical to deployed `d2fe1c2`. A final documentation-only `[skip ci]` commit records these outcomes without redeploying or repeating unchanged checks.

