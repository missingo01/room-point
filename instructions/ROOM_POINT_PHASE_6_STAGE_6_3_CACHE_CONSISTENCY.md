# Phase 6 Stage 6.3 — Cache and consistency policy

Implementation, policy and local/live staging acceptance are 100% complete. Publication and the fourteen-job GitHub CI run require a separate owner decision. Real login/signup/providers/uploads remain disabled, the default Pages builder remains mock and production is unchanged.

Starting source: `25311ebea17974d2f7a8dbb9d26ba02b46244c68`. [Policy and six-requirement mapping](../docs/architecture/public-cache-consistency.md), [sanitized evidence/source hashes](evidence/PHASE_6_STAGE_6_3_CACHE_CONSISTENCY.json), [Decisions](../Decisions.md), [execution flow](../FLOW.md).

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

No commit was pushed and no backend/Pages/production workflow was dispatched or approved. Publishing requires an explicit decision under [repository rule](ROOM_POINT_REMAINING_PROJECT_DETAILS.md:1217): “Do not push, merge, rebase, reset, or overwrite project history without an explicit decision.” A complete verified local change set is prepared for that decision. Stage 6.4 shop controls and real authenticated/private workflows remain separate.
