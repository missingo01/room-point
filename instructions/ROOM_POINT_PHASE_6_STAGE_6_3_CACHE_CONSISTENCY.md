# Phase 6 Stage 6.3 — Cache and consistency policy

Stage 6.3 is 100% complete for the approved disabled-login/cache-policy publication scope. Exact owner-approved `4638606` is on `main`; [CI run 52777215015](https://github.com/missingo01/room-point/actions/runs/52777215015) passed all fourteen release-gating jobs on attempt 1, with zero failed/skipped jobs. Real login/signup/providers/uploads remain disabled, Pages stays mock and production is unchanged. No backend or Pages deployment was approved.

Starting source: `25311ebea17974d2f7a8dbb9d26ba02b46244c68`. [Policy and six-requirement mapping](../docs/architecture/public-cache-consistency.md), [sanitized evidence/source hashes](evidence/PHASE_6_STAGE_6_3_CACHE_CONSISTENCY.json), [Decisions](../Decisions.md), [execution flow](../FLOW.md).

## Published CI acceptance — 30 December 2026 UTC

[Sanitized publication evidence](evidence/PHASE_6_STAGE_6_3_PUBLICATION.json) records the exact source, all fourteen successful jobs and selected logs. CI independently passed **28 static/media/cache scenarios across five modes**, including all eight PIMG cases, all eight staging cache cases and the production-preview fail-closed case. The separate **34-case local/live staging** record includes six actual hosted cases; CI does not deploy or use hosted fixtures.

CI also passed **44 backend/client units, 11 Auth/session units, 46 browser regressions, 784 RLS assertions, 162 authorization/integration nodes, five API tests, 15 media units, seven media-client units and 17 real media-security cases (18 test nodes)**. Fresh/upgrade/repeat migrations, lint, typecheck, both builds, advisory/secret scans and Pages boundaries passed. Pages retained ten required routes, six boundary units, 37 chunks, 290 files and 242 private-media-free documents.

Fresh read-only hosted verification matched the accepted Stage 6.3 application/Auth data, schema/functions/ACL/policies/indexes, private Storage, closed upload gates and exact Edge metadata. Both Auth/API health and environment CORS passed; signup/providers remain disabled. The fixture writer was never called. Staging retains seventeen migrations and API v9/retention v4/processor v3; production retains ten Phase 4 migrations and API v4/retention v2/processor v1.

Automatic Pages follow-up [52778232600](https://github.com/missingo01/room-point/actions/runs/52778232600) built successfully and waited at the `github-pages` owner-review gate; no approval was submitted. A later documentation-only run may supersede this checkpoint. The latest backend run remains `52523151012`, the earlier Stage 6.1 release; no new backend workflow was dispatched.

The existing protection boundary is unchanged: `main` has no classic branch protection or active rulesets. Verified release protections are CI dependencies, main-only environment policies and owner review for Pages/production; existing self-review is allowed. No control was changed or bypassed, and branch-level required-check enforcement is not claimed.

## Implemented policy

- HTTP/browser/CDN response cache duration is zero. Public reads remain unconditional; the client rejects missing/cacheable upstream cache policy. No persistent or cross-tab listing cache is introduced. Errors never restore previous data.

- A visible successful snapshot, including empty results, lasts at most 30 seconds from request start while the event loop runs. The view clears before renewal, with a 12-second request deadline. Errors await retry, fresh navigation, focus or reconnect; hidden/offline views do not poll.

- Existing atomic publication and eligibility predicates make the next read observe approved replacements and exclude hide/pause/unavailable/deleted/suspended content. Successful visible pages renew within the lease. Same-document explicit invalidation can be called after a future real writer commits; current demo writers are not represented as backend integrations.

- Hide/blur/pagehide/offline, history popstate and persisted restoration clear or revalidate snapshots. Effect cleanup discards retained React/router state. Logout clears views and media before remote revoke, even on failure; non-initial SDK events use the same payload-free event. Anonymous refresh runs outside the SDK lock. The real Auth gate remains false.

- No ETag/Last-Modified/304 data reuse is introduced. Existing `meta.version: v1` is the API contract identifier; public `updated_at` is informational, not a write authority. Shell/asset/preflight caches contain no listing snapshot and retain their separate hosting rules.

- No intentional stale CDN JSON window is allowed. Already displayed text, in-flight commits, suspended JavaScript and previously downloaded media cannot be recalled instantly. Existing signed media URLs retain their separate 60-second lifetime and exceptional object-takedown policy. No paid cache, dependency, realtime subscription or provider configuration was added.

## Verified acceptance — 30 December 2026 UTC

The full `npm run test:discovery:pages -- --live-staging` run passed **34 scenarios across all five modes**, including all retained static/PIMG checks, eight controlled staging cache cases, a production-preview fail-closed case and three new hosted cache cases. Actual hosted approval appeared on an already open empty page at lease renewal with no navigation/rebuild; hide cleared an already open detail without reload. Live browse/detail/catalog replies were no-store, returned 200 despite a synthetic conditional header, supplied contract/timestamp metadata, and exposed no ETag/Last-Modified. Hidden detail returned no-store 404.

Controlled browser checks covered expiry clearing, replacements and withdrawal responses, persisted page events/focus, offline/reconnect, actual adapter revoke failure before the remote result, obsolete-response fencing, browser Back/Forward, missing/cacheable headers and absence of persistent data/capability caches. Browser Auth/write/credential/conditional-header/unexpected-egress/page-error/capability-log counters were zero. Production-preview traffic was intercepted; production hosted checks were read-only.

Passed **44 backend/client units (ten new), 11 Auth/session units, seven media-client units, 784 pgTAP/RLS assertions, 162 disposable authorization/integration nodes, five local API tests and all 46 demo browser regressions**. Normal/static builds, TypeScript and ESLint passed. Pages verified **ten routes, six boundary units, 37 chunks, 290 exported files and 242 private-media-free documents**; no server-only modules or privileged capabilities entered the export. Default mock output was restored.

Exact staging cleanup restored original data/Auth/SQL/ACL/policy/index/Edge boundaries and retained all pre-existing audits (741 staging / 282 production). Zero owned fixtures remained. No Storage bytes were uploaded and no login/signup/provider/upload gate was opened. Staging retains seventeen migrations and API v9/retention v4/processor v3. Production retains its ten Phase 4 migrations and API v4/retention v2/processor v1; its data/schema/gates/Edge fingerprints, health and CORS matched the read-only baseline.

The retained media check now permits the whole gallery to unmount while requiring all blob images to disappear, then reauthorization on return. Blob cleanup waits for actual blob creation; history checks wait for route settlement and the deferred refresh task. The final matrix passed with all original safety assertions retained. Failed runner records are now written explicitly.

The unchanged-rules gitleaks v8.30.0 source scan passed with zero findings. Source hashes match the frozen code used by the final full run; existing backend migrations/functions and the default mock Pages builder are unchanged.

## Reproduction and remaining boundary

Run `npm run test:discovery:client`, `npm run test:authorization`, normal build plus `npm run test:e2e -- --workers=2`, then the full static/live command and `npm run verify:pages`. The normal Pages CI job already calls the extended runner, and required backend units include the new consistency tests; all fourteen CI job names are unchanged. `--staging-only` is diagnostic and is not the accepted full proof. No unchanged migration rehearsal or hosted deployment is claimed as newly performed by this stage.

The owner explicitly approved publishing `4638606`, running all fourteen CI checks and updating the final records, satisfying the [repository publishing rule](ROOM_POINT_REMAINING_PROJECT_DETAILS.md:1217). The final follow-up changes documentation/evidence only. No backend workflow or Pages/production approval was submitted. Stage 6.4 shop controls and real authenticated/private workflows remain separate.
