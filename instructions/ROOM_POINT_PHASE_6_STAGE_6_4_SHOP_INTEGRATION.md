# Phase 6 Stage 6.4 — Shop integration

Stage 6.4 implementation and local/live staging acceptance are 100% complete for the approved disabled-login/upload scope. Publishing and the fourteen protected GitHub CI jobs await an explicit owner decision. Default Pages remains mock and production is unchanged.

Starting source: `1162693ca0f5508bdd03e1ee6b675758b4722918`. The [sanitized acceptance record](evidence/PHASE_6_STAGE_6_4_SHOP_INTEGRATION.json) includes all cases, hosted before/after fingerprints, source hashes and raw-log hashes. This checkpoint is local; no new remote CI or deployment is claimed.

## Implemented contract

- Separate `kind=shop, category=shop` browse/catalog requests, commercial cards and canonical exported `/shops/view/?id=<encoded slug>` details. Legacy generic detail links remain compatible. Residential category enums never include shops, and shop-only detail links reject residential DTOs.
- Shared server-side city/locality names or IDs, rent bounds, recent/rent sorting, keyset pagination, paged/retryable location suggestions, refresh and Back/Forward. Shop links reject residential/meals/private/unsupported filters. Category/hours are approved display facts; the deployed API does not offer business-category/hours filtering.
- Required nonblank commercial category/hours with raw 120/500-codepoint bounds. Rebuilt approved DTOs discard private and opposite-domain fields; React renders business text escaped. Healthy, slow, empty, unavailable, offline, malformed, invalid and missing states never fall back to demo data in API mode.
- Unchanged private signed-media lifecycle, no-store transport, 30-second visible lease, withdrawal/session cleanup and account-gated report authority. Mock remains explicitly fictional and makes no remote shop/Auth call. Login/signup/providers/uploads remain disabled.

## Plan requirements and verified evidence

| Requirement | Verification |
| --- | --- |
| Separate commercial domain and residential enum | Seven new shop unit groups; SHOP-02/03/05; SHOP-LIVE-02; existing database domain/RLS suite |
| Dedicated approved category and hours | Strict reader bounds/opposite-field stripping; SHOP-01/05/08; SHOP-LIVE-02/03 |
| Same publication/private-media/report boundary | Retained PIMG-01–08, shop withdrawal/session tests, hosted pending/paused/hidden 404 checks, disposable report role/idempotency/privacy test |
| Approved-only browse/detail and hidden/pending privacy | Controlled invalid/substituted payloads, hosted live publication/withdrawal, 784 RLS assertions and 163 integration nodes |
| Static healthy/slow/empty/unavailable behavior | Full five-mode static matrix, direct refresh and post-build encoded slug, true unknown-route 404, 390px long-text layout |

The full `npm run test:discovery:pages -- --live-staging` passed **51 scenarios** across staging, production-preview, invalid, missing and mock exports. This includes **13 controlled shop cases**, **four actual hosted shop cases**, all retained discovery/cache checks and **PIMG-01–08**. Controlled production-preview traffic was intercepted; actual production checks were read-only. Four API/error-preview builds made zero backend reads during export.

Hosted shop publication appeared in an already open empty shell without navigation/rebuild. Real server filters, tied-rent cursors, location/category metadata, pending exclusion, canonical detail/direct refresh and pause/hide removal passed. The SQL-only synthetic fixtures contain metadata-only photo attestations; no Storage bytes or real uploads were created. Controlled PIMG/shop cases prove decoded pixels and revocation separately. Browser Auth/write/credential/capability-log/unexpected-egress/page-error counters were zero.

Passed **51 backend units, 26 discovery-client units (overlapping the backend set), 11 Auth/session units, seven media-client units, 784 pgTAP/RLS assertions, 163 disposable integration nodes, five API tests and 46 demo browser tests**. TypeScript, ESLint and normal/static builds passed. Final Pages checks verified **12 routes, six boundary units, 41 browser chunks, 298 exported files and 246 private-media-free static documents**, including both shop shells. No server-only module or privileged capability entered Pages. The final artifact is mock. The complete source/handoff snapshot passed Gitleaks v8.30.0 with zero findings, unchanged rules and networking disabled.

Exact cleanup restored original staging data/Auth/schema/SQL/ACL/policies/indexes/Edge/gates and left zero owned fixtures. All original audit records were preserved (**754 staging / 286 production** at the final rehearsal baseline); expected operational/audit appends are allowed. Staging remains seventeen migrations/API v9/retention v4/processor v3. Production remains ten Phase 4 migrations/API v4/retention v2/processor v1 with identical original data/schema/Edge/gates, healthy Auth/API and the approved CORS origin.

## Verification corrections

- The new report assertion initially expected HTTP 200 on replay; the established idempotency contract preserves the original HTTP 201. Corrected to exactly 201, identical response and one persisted report; the full disposable suite then passed.
- The initial live shop rehearsal expected draft commercial facts, but the existing test-only publish_fixture deliberately creates a fresh canonical snapshot with Synthetic shop/Daytime. The first test-only correction omitted the draft-required fields and was rejected by SQL validation. Both fields are now explicitly present and exact live expectations match the approved fixture; controlled browser cases separately assert Stationery/09:00–18:00. Both failed rehearsal cleanups passed and their proofs/logs are retained locally. No application behavior or safety assertion was weakened.

## Reproduction and publication boundary

Run `npm run test:discovery:client`, `npm run test:authorization`, normal build plus `npm run test:e2e -- --workers=2`, the full static/live command above, then `npm run verify:pages`. The existing required backend/Pages CI jobs include the new tests without changing the fourteen job names. No migration or Edge/provider configuration changed; no backend deployment is needed. An unchanged migration rehearsal is not claimed as newly performed.

No push, backend/Pages workflow dispatch or production approval was performed. Publishing requires an explicit decision under the [repository rule](ROOM_POINT_REMAINING_PROJECT_DETAILS.md:1217): “Do not push, merge, rebase, reset, or overwrite project history without an explicit decision.” A complete verified local commit will identify the exact source for that decision. Real-account/private owner/student/staff workflows, production API-mode activation and launch approval remain separate work.
