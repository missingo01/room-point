# Phase 4 Stage 4.4 — GitHub Pages image integration

Status: **100% complete for Stage 4.4 in the approved disabled-login static-image/backend-staging scope**, accepted on 27 December 2026 UTC. Source `e50f65bda858e4d3e434ddac8495b402f1989d27` is on main and [CI 52115051604](https://github.com/missingo01/room-point/actions/runs/52115051604) passed all fourteen checks. No Stage 4.4 implementation/acceptance item remains open within that scope.

Baseline: `12f5188`. Authority: backend-plan Stage 4.4 and media policy `rp-media-v1`. At this acceptance checkpoint, real login stayed disabled, normal Pages builds remained mock and production was still the Phase 3 backend. No migration, paid service, backend deployment or provider/Auth configuration change was needed for Stage 4.4 acceptance.

**Subsequent production promotion, 27 December 2026:** exact `e50f65b` was deployed through owner-reviewed protected run `52116998321`. The [production release handoff](ROOM_POINT_PHASE_4_PRODUCTION_RELEASE.md) records verified backups, all production checks and the working scheduled cleanup. Real login and uploads remain disabled; default Pages remains mock. The historical staging/browser evidence below is unchanged.

## Implemented path

Approved backend media IDs feed residential thumbnails, commercial cards and display/thumbnail galleries through a shared client component. Runtime signing is followed by strict same-project/private-variant URL validation, bounded no-store JPEG download and ephemeral blob rendering. A generated local placeholder respects the Pages base path. The browser never derives a public/raw Storage URL or stores a capability in markup or Web Storage.

The lifecycle removes old pixels before scheduled reauthorization, tab departure or unmount, aborts obsolete requests, ignores late results and times out failures. All image failures use a safe placeholder. Demo assets and allowlisted local data-URL previews remain available, while arbitrary remote URLs are rejected. Public query-based details use backend slugs rather than requiring a server-generated route for each new listing.

Repository-owned SVG fallback/icons are static UI assets, not accepted upload formats. The server still produces only the two normalized JPEG variants. Real owner/student/staff workflow integration and production API-mode activation remain outside this image stage; default Pages is still mock and public login stays disabled.

## Plan acceptance mapping

| Stage 4.4 requirement | Verification |
| --- | --- |
| Request image URLs from backend | PIMG-01/02 read approved IDs, request fixed thumbnail/display capabilities after hydration and decode real JPEGs. PIMG-09 supplies actual hosted uploads/publication. |
| Preserve the Pages base path | PIMG-06/08 verify real fallback/local assets below `/room-point/images/`; query detail works for backend slugs longer than 160 characters. |
| Do not assume objects are public | Delivery accepts only same-project signed private variants. PIMG-07 rejects foreign/raw paths before downloading; PIMG-09 denies direct unsigned reads of real raw and normalized objects. |
| Safe unavailable placeholder | PIMG-04–07 cover revocation, denied renewal, Storage errors, wrong MIME, actual oversize, decoding errors and invalid paths. All failed gallery variants must resolve to the placeholder. |
| No private URLs in static HTML | `check-pages-media.mjs` scans HTML/RSC/text/JSON, including encoded/escaped capabilities and object paths; private module/decoder and credential checks remain required. |
| No capability logs/analytics | PIMG-03 checks markup/Web Storage/log counters, zero Storage credentials/referrers and zero browser Auth calls. No analytics or capability-bearing browser recordings are added. |
| Staging upload→validate→finalize→display→revoke | PIMG-09 creates schema-valid residential/shop fixtures through existing guarded APIs/RPCs; PIMG-01/02 displays them in a static browser; PIMG-04 hides the shop and denies new access on tab return. |
| No unauthorized public private-object access | Real pending media returns 404; even the owner cannot read raw quarantine; anonymous direct public raw/variant URLs fail. Approved published media is accessible only through its authorized short-lived capability. |

## Reproduce safely

```powershell
npm run test:media:client
npm run test:pages-boundary
npm run test:media:pages
pwsh -NoProfile -File scripts/verify-stage4-staging-media.ps1 -RunSyntheticRehearsal -PagesImages
npm run verify:pages
pwsh -NoProfile -File scripts/verify-stage4-hosted.ps1 -Environment staging
```

Install Chromium with `npx playwright install chromium` if unavailable. Run builds serially in this workspace: each Pages rehearsal builds a staging-configured static export, serves it only at the approved `http://localhost:3001` origin, closes its own server/browser and rebuilds/verifies the normal mock artifact in `finally`. It never stops another server. A port conflict fails instead. CI uses a synthetic public key and intercepted API/Storage responses; the explicit Windows staging wrapper uses existing protected CLI/DPAPI credentials and admin-created synthetic sessions. It does not enable public Auth. All operator secrets/tokens are removed from the frontend build environment; only browser-safe public configuration reaches the builder.

The live finalizer closes uploads first, physically removes each fixture's Storage bytes, deletes only tracked synthetic listings/identities/memberships, compares original counts and rechecks disabled Auth. Synthetic audit/idempotency/rate records follow normal retention. No audit trail is erased and no production mutation is authorized. Browser proof contains only case names, pass/fail and aggregate counters; no capability URLs, private paths, image bytes, trace/video/screenshots or secrets are saved.

`Decisions.md` and `FLOW.md` record reasons, alternatives, trade-offs and actual execution. The accepted results and exact source/run evidence are recorded below and in the [sanitized evidence file](evidence/PHASE_4_STAGE_4_4_PAGES_IMAGES.json).

## Review findings and corrections

- Seven delivery/lifecycle/export-scanner unit tests passed; six Pages boundary regression tests passed, including rejection of the server WASM decoder in browser output. Existing nine backend and eleven Auth/session units passed. Lint and the static-export TypeScript build passed.
- All eight intercepted static-browser cases passed: residential thumbnails/query details, gallery selection, shop thumbnails/details, no capability persistence/log/referrer exposure, tab/lease reauthorization and denial, Storage/MIME/size/decode failures, rejection of foreign/quarantine URLs and mock gallery/base-path/login compatibility. Browser counters: zero Auth requests, page errors, capability log leaks, credential/referrer forwarding. Normal mock Pages was rebuilt and verified after the rehearsal.
- Initial browser wait correction: PIMG-01–05 passed, then an unrelated generic network-idle wait timed out; replace it with direct assertions that all failed variants reach their placeholders. The full rerun passed; no assertion accepts failed media as successful.
- Initial live fixture correction: database validation correctly rejected an incomplete synthetic shop snapshot. The fixture now supplies its required shop category and business hours; no schema/policy changed. Automatic cleanup restored the original baseline on failure. The corrected final-source live run passed all six checkpoints below.
- Corrected live rehearsal passed six checkpoints: PIMG-09 upload/normalization/private controls/publication; PIMG-01–04 actual static browser images, shops, privacy and revocation; PIMG-08 restored mock export. Browser counters were zero Auth requests/page errors/capability-log leaks/Storage referrer or credential forwarding. Original staging counts were restored: users 1, listings 2, objects/uploads/variants/staff 0 and uploads closed. No production write occurred.
- Final source includes SDK identity-event invalidation without enabling login. The complete browser/CI and hosted checks passed. Capability-bearing traces, video and screenshots are never recorded by the standalone rehearsal.
- Privacy review: removed the rehearsal server's referrer-policy header so it cannot mask a client omission. Both final-source fixture modes passed with zero Storage referrers using client controls alone. The application did not need a server/header configuration change.
- Contract review: removed the helper's arbitrary 160-character slug limit, which was absent from the deployed API/database contract. Both final-source fixture modes passed with valid long slugs through the encoded query route. No migration or per-listing static route generation is needed.

## Final executed evidence

- **Source/release:** Owner-approved publication put `8c29339`, privacy-harness correction `1c1be64` and final contract correction `e50f65b` on main. [Final CI 52115051604](https://github.com/missingo01/room-point/actions/runs/52115051604) completed successfully with **14/14 checks**. Intermediate checkpoints above are superseded by this exact source; no backend redeployment was necessary.
- **Controlled static browser:** PIMG-01–08 all passed in CI at `e50f65b`, including long slugs, fixed variants, selection, denial, invalid content and source rejection, refresh and normal mock compatibility. Counters: Auth requests 0, capability-log leaks 0, page errors 0, Storage referrers 0, forwarded credentials 0. Controlled browser clock advancement verifies the client renewal deadline; the unchanged backend's actual 67-second signed-URL expiry was also rerun successfully by the required 18-node media-security CI job.
- **Actual hosted/static browser:** Final source passed all **six** live checkpoints: PIMG-09 plus PIMG-01–04/08. Two synthetic residential/shop listings were uploaded, normalized, privately checked, independently approved, displayed anonymously through the actual staging API and revoked by a real guarded hide operation. Both long slugs displayed correctly. Browser counters remained Auth 0, capability-log/page errors 0 and Storage referrers/credentials 0; six actual Storage downloads and eight signing requests were observed without logging URLs. Final live proof timestamp: `2026-12-27T13:25:39.245Z`.
- **Compatibility/security checks:** All **46 existing browser regressions** passed. Seven delivery/lifecycle/scanner units, six boundary units, fifteen media/source/operator units, nine backend and eleven Auth/session units passed. Existing 45-node Auth/profile/authorization/upload integration, 224 pgTAP assertions, fresh/upgrade/idempotency migration rehearsals, backend media security, lint, TypeScript, normal/Pages builds and source/dependency scans passed through CI. The final static export was restored to mock mode and checked locally and in CI: **10 required routes, 39 browser chunks, 292 files, 242 static documents free of private media**. The server-only decoder regression test and complete graph check passed.
- **Independent hosted boundary/source:** `verify-stage4-hosted.ps1 -Environment staging` passed validated links, protected private rows/RPCs/media tables, private buckets, closed uploads, cleanup schedule/Vault-presence, disabled Auth, Auth/API health, CORS, typed-query rejection and anonymous private-route denial. All eleven deployed source files matched executable syntax; the exported WASM digest remained `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157`. Backend source/migrations are unchanged. No fresh full hosted pgTAP execution is claimed here; the previous Stage 4.3 hosted 224-assertion acceptance remains recorded, and current CI reran the disposable 224 assertions.
- **Restoration:** A separate final read-only staging query confirmed latest migration `20261227080000`, users 1, listings 2, objects 0, uploads 0, variants 0, staff 0, private buckets true and `uploads_enabled=false`. Public signup/email/Google remained disabled. Only original synthetic staging fixtures remain; audits follow normal retention.
- **Production separation:** Read-only production evidence confirmed seven migrations through `20261227040000`, no Phase 4 schema and zero users/listings/objects. Auth/API health returned 200; signup is disabled and email/Google remain off. No production backend/schema/provider/secret write was performed.

At this Stage 4.4 checkpoint, automatic [Pages release 52115549827](https://github.com/missingo01/room-point/actions/runs/52115549827) was waiting for its separate review; no approval was submitted for that Pages release. Its normal build remains mock. This stage accepts static-export compatibility and live staging API integration, not activation of a production API-mode site, production Phase 4 promotion, real login or full authenticated owner/student/staff workflows. Previously downloaded image copies cannot be recalled. Those boundaries do not leave a Stage 4.4 test or implementation item pending.
