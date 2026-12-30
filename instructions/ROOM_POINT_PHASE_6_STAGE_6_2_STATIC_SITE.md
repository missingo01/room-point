# Phase 6 Stage 6.2 — Static-site behavior

**Implementation and local/live staging acceptance: 100% complete. Publication and the required GitHub CI run await a separate owner decision.** No migration, Edge deployment, production/Pages deployment or real-user activation is included. Staging remains on seventeen migrations through `20261229043000`, ACTIVE API v9/retention v4/media-processor v3; production retains ten Phase 4 migrations and its original deployed functions. Real login/signup/providers/uploads stay disabled and the normal Pages export remains mock.

Starting source: `03f080b6cfa3743ccd4de0cf2f9e86868313b45a`. [Sanitized acceptance evidence](evidence/PHASE_6_STAGE_6_2_STATIC_SITE.json), [mobile screenshot](evidence/PHASE_6_STAGE_6_2_MOBILE.png), [client architecture](../docs/architecture/static-discovery-client.md), [Decisions](../Decisions.md) and [execution flow](../FLOW.md).

## Chosen integration

- Keep static route shells and load current approved data in browser effects. Public data is never fetched during a Pages build. The default Pages builder still forces explicitly labelled mock mode.
- Canonical current detail links use `/room-point/listings/view/?id=<encoded slug>`. This existing exported query shell accepts listings created after the export without a Pages rebuild. Existing generated pretty routes remain compatible; ungenerated pretty paths remain real 404 responses. No rewrites, ISR, server actions or Next API routes are introduced. Search indexing/social previews use generic static metadata until a later reviewed choice.
- Public reads use a separate anonymous fetch client, independent of session lookup. Requests omit credentials/referrers, reject redirects, retain no-store and have a twelve-second timeout. The client rebuilds validated public DTOs and pagination/location envelopes, excluding unknown private fields. No provider error text or fallback fixtures enter real-mode results.
- The homepage, residential browser, generic details and existing shop shell expose loading, empty, unavailable/retry and canonical not-found behavior. Residential filters/cursors are sent to the API rather than applied to its first page. URL state supports refresh, direct links, Back/Forward and documented legacy aliases. Shops retain their separate domain; full commercial filter integration remains Stage 6.4.
- Request activation tokens and cancellation prevent late or previously visited requests from replacing a newer result. Retrying starts a clean loading state. Stage 6.3 cache duration/ETag/focus/sign-out revalidation policy remains separate; this stage adds no persistent listing cache.
- Unknown/empty explicit backend modes fail closed instead of silently selecting fixtures. Only mock/default local demo uses fictional listings, browser-local owner records or local admin branding. Real login/signup/uploads are not enabled by selecting an API preview.
- Generated `test-results` exports/source archives are excluded from TypeScript/ESLint inputs; actual application/tests remain checked. No dependency was added.

## Verified acceptance — 30 December 2026 UTC

The final static runner passed **22 scenarios** across staging, production-preview, invalid, missing-configuration and mock exports, including all retained **PIMG-01–08** and three actual hosted staging cases. Four API/error-preview builds made zero backend reads during export. New post-build rows appeared through the homepage/query detail and direct refresh, then disappeared after hiding without a rebuild. Healthy/slow/empty/unavailable/offline/malformed responses, strict public fields, cursor/filter/history behavior, suggestion pages, cancellation/late-response races, twelve-second timeout and mobile text wrapping passed. Production-preview HTTP traffic was intercepted; only the explicit live staging test made discovery calls.

Passed **34 backend/client units (nine new), 11 Auth/session units, seven media-client units, all 46 existing demo browser tests, six Pages-boundary units, ESLint and TypeScript**. Normal and Pages builds passed. Final Pages checks verified **ten required routes, 37 browser chunks, 290 exported files and 242 private-media-free static documents**, with no server-only modules, privileged keys or private Storage capabilities. The default mock artifact was restored after every run.

The guarded staging fixture used a new SQL-only synthetic identity and metadata-only photo proof, with no signup/provider/upload activation or actual Storage bytes. Exact cleanup restored the original one owner/two drafts, zero staff/media/objects, all location/domain data hashes, function bodies/ACLs/policies/indexes and deployed Edge metadata. Every pre-existing audit record (**718 staging / 261 production**) was preserved; normal audit appends remain. Both projects' Auth/API health and environment CORS passed. Production schema/data/ACLs/Edge configurations match its read-only baseline; no production write occurred.

The mobile review strengthened the geometry assertion to catch text clipped inside a card. The first live wait was shorter than the client timeout; its corrected bounded wait passed. The ordinary Playwright output root also collided with longer-lived scratch evidence; its isolated output is now `test-results/playwright`. The stalled initial attempt was stopped, all current-stage results were regenerated, and the six prior encrypted backup sections were independently checked against their committed sizes/hashes. Earlier committed handoffs remain intact; earlier ignored scratch logs were not restored.

The final source review reconciled the handoff and architecture links, retained the explicit Playwright output directory, and reran all five modes/live staging on the delivered source. Evidence includes normalized source hashes and local log hashes. The unchanged-rules gitleaks v8.30.0 candidate-source scan found zero secrets.

## Reproduce and publication boundary

- `npm run test:discovery:client` exercises the pure public reader, URL model and invalid-mode handling.
- `npm run test:discovery:pages` runs all five local static modes and PIMG checks; the existing required Pages CI job now calls it and then `verify:pages`. All fourteen required job names/gates are retained.
- `npm run test:discovery:pages -- --live-staging` additionally uses the existing authenticated CLI for strictly guarded synthetic staging fixtures and read-only production snapshots. It refuses unexpected staging baselines or open gates, retains ordinary audit history and cleans only marked records/exact metadata paths. It never enables real login/uploads.
- `--staging-only` is a diagnostic subset; only the full run above is the accepted final record.

No backend migration/RLS/function/configuration changed. Stage 6.3 caching/consistency, Stage 6.4 complete shop controls, real Auth/private frontend workflows and production API-mode activation remain separate. Client shells require JavaScript and use generic static metadata; no SEO prerendering or unbuilt pretty-route fallback is claimed.

Publishing requires an explicit owner decision under [repository rule](ROOM_POINT_REMAINING_PROJECT_DETAILS.md:1217): “Do not push, merge, rebase, reset, or overwrite project history without an explicit decision.” The implementation and evidence are prepared locally before that final publishing decision. No production or Pages approval is requested.
