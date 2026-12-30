# Static public discovery client — Stage 6.2

GitHub Pages serves exported HTML, JavaScript and CSS. The public homepage, residential browse and listing detail are runtime client shells. They use the external HTTPS API after mounting; there are no Next.js request-time routes, server actions, rewrites or ISR. The normal Pages builder continues to force explicitly labelled mock mode. Real login, signup/providers and uploads remain disabled.

## Entry points and routes

`app/page.tsx` and `app/(public)/listings/page.tsx` select demo or API components using `src/lib/backend/config.ts`. Browse consumes `useSearchParams` under Suspense. `search.ts` normalizes documented legacy parameters, validates residential filters and builds canonical URL state. Filters go to the API, including the server-issued cursor; Back/Forward and refresh preserve them. Changing filters removes the cursor. Location suggestions page independently and allow typed searches if unavailable.

Residential card links use `/listings/view/?id=<encoded slug>` and shop cards use the separate `/shops/view/?id=<encoded slug>` shell, with Next Link adding the Pages base path. This existing exported shell can fetch listings created after the export. Existing generated pretty routes remain compatible; unknown pretty routes return a real 404. Duplicate query IDs are invalid. JavaScript is required for current public data; SEO and social previews use generic static metadata. Periodic data builds were rejected because publication and takedowns would wait for the next release.

## Anonymous data and failure handling

`usePublicResource` calls `src/lib/backend/listings.ts`, which supplies public configuration to `createPublicDiscoveryClient` in `public-discovery.ts`. Only native anonymous GET requests are made: public `apikey`, omitted credentials/referrer, no-store, rejected redirects and a twelve-second deadline. Public reads never resolve an Auth session. HTTPS is required except exact HTTP loopback hosts for development. Explicit empty/unknown backend modes and missing public configuration fail closed.

The pure reader rebuilds an allowlist of public listing fields. It validates domain/category, publication marker, photo UUIDs, bounds, pagination, cursor progression, detail slug and location envelopes; unknown private fields are dropped. Only the canonical listing-not-found response becomes unavailable detail. Other failures use fixed public errors and retry; no raw provider message or fictional fallback appears in API mode.

Each URL/retry activation has a fresh token and AbortController. Obsolete requests are cancelled; late results cannot replace newer data, including A→B→A navigation. Retry hides old results while loading. Loading, empty, unavailable/retry, invalid links and canonical not-found are distinct UI states. Stage 6.3 now defines zero reusable response caching, bounded 30-second mounted snapshots and lifecycle/history/offline/session invalidation; see the [cache policy](public-cache-consistency.md). No persistent listing cache is introduced.

Approved photo IDs use the existing `ListingImage` signed-media lifecycle. No private Storage path or signed capability is placed in exported markup. Demo owner records and browser-local branding apply only in mock mode. Stage 6.4 completes the separate commercial directory, supported server filters/catalogs/keysets and shop-only exported detail shell while sharing cancellation/retry/media/cache controls; see the [shop contract](public-shops.md) and its local/live handoff. Owner-approved shop source `36900e5` is published and all fourteen CI jobs passed in [run 52786312611](https://github.com/missingo01/room-point/actions/runs/52786312611); no deployment or real-user activation is included.

## Verification paths

`test:discovery:client` checks pure transport, DTO/envelope validation, URL handling and fail-closed modes. The required `test:backend` includes all 26 current discovery-client groups covering transport, cache and shops; these overlap the backend total. `test:discovery:pages` builds staging, production-preview, invalid, missing-config and mock exports, rejects backend fetches during build and serves actual exported files without a Next runtime. It exercises runtime data/failures, filters/cursors/history, responsive geometry and real 404s while retaining all PIMG-01–08. Production-preview requests are intercepted. Mock output is restored in the finalizer.

The explicit `--live-staging` mode adds guarded SQL-only synthetic identities and metadata-only photo fixtures after export, then checks residential/home and commercial publication/detail/direct refresh, real shop filters/cursors/catalogs, pending exclusion and pause/hide-to-404 without rebuilding. It keeps login/uploads closed, cleans only its marked records/exact metadata paths, preserves original audits and compares original data/schema/ACL/function/Edge boundaries. Production snapshots are read-only. `--staging-only` is diagnostic, not full acceptance. Ordinary Playwright regression artifacts use `test-results/playwright` so cleanup preserves stage evidence.

The [Stage 6.2 handoff](../../instructions/ROOM_POINT_PHASE_6_STAGE_6_2_STATIC_SITE.md) records exact checks and publication status. No backend deployment or production/API-mode activation is part of this change.
