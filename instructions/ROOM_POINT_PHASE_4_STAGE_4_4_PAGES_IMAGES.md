# Phase 4 Stage 4.4 — GitHub Pages image integration

Status: implementation and verification in progress. No completion claim yet.

Baseline: `12f5188`. Authority: backend-plan Stage 4.4 and media policy `rp-media-v1`. Real login stays disabled, normal Pages builds remain mock and production remains the Phase 3 backend. No migration, paid service or provider/Auth configuration change is part of this work.

## Implemented path

Approved backend media IDs feed residential thumbnails, commercial cards and display/thumbnail galleries through a shared client component. Runtime signing is followed by strict same-project/private-variant URL validation, bounded no-store JPEG download and ephemeral blob rendering. A generated local placeholder respects the Pages base path. The browser never derives a public/raw Storage URL or stores a capability in markup or Web Storage.

The lifecycle removes old pixels before scheduled reauthorization, tab departure or unmount, aborts obsolete requests, ignores late results and times out failures. All image failures use a safe placeholder. Demo assets and allowlisted local data-URL previews remain available, while arbitrary remote URLs are rejected. Public query-based details use backend slugs rather than requiring a server-generated route for each new listing.

`Decisions.md` and `FLOW.md` record reasons, alternatives, trade-offs and actual execution. Unit/browser/export/staging results, exact CI/source evidence and remaining scope will be recorded here after execution.

## Verification checkpoints

- Seven delivery/lifecycle/export-scanner unit tests passed; six Pages boundary regression tests passed, including rejection of the server WASM decoder in browser output. Existing nine backend and eleven Auth/session units passed. Lint and the static-export TypeScript build passed.
- All eight intercepted static-browser cases passed: residential thumbnails/query details, gallery selection, shop thumbnails/details, no capability persistence/log/referrer exposure, tab/lease reauthorization and denial, Storage/MIME/size/decode failures, rejection of foreign/quarantine URLs and mock gallery/base-path/login compatibility. Browser counters: zero Auth requests, page errors, capability log leaks, credential/referrer forwarding. Normal mock Pages was rebuilt and verified after the rehearsal.
- Initial browser wait correction: PIMG-01–05 passed, then an unrelated generic network-idle wait timed out; replace it with direct assertions that all failed variants reach their placeholders. The full rerun passed; no assertion accepts failed media as successful.
- Initial live fixture correction: database validation correctly rejected an incomplete synthetic shop snapshot. Add its required shop category and business hours; no schema/policy was changed. Automatic cleanup restored the original one-owner/two-draft/zero-object baseline with uploads closed and Auth disabled. A complete corrected live run remains required.
- Corrected live rehearsal passed six checkpoints: PIMG-09 upload/normalization/private controls/publication; PIMG-01–04 actual static browser images, shops, privacy and revocation; PIMG-08 restored mock export. Browser counters were zero Auth requests/page errors/capability-log leaks/Storage referrer or credential forwarding. Original staging counts were restored: users 1, listings 2, objects/uploads/variants/staff 0 and uploads closed. No production write occurred.
- Final source adds SDK identity-event invalidation without enabling login. Its complete browser/CI and final hosted-source checks will be recorded before completion. Capability-bearing traces, video and screenshots are never recorded by the standalone rehearsal.
- Review hardening: remove the rehearsal server's referrer-policy header so it cannot mask a client omission. The application already sets its own fetch/image no-referrer controls. Corrected tests must still record zero Storage referrers without any server override; this is a harness-only correction, not a production/runtime change.
- Contract review: remove the new helper's arbitrary 160-character slug limit, which was absent from the deployed API/database contract. Both fixture modes now exercise valid long slugs through the encoded static query route. The final source and results below supersede these intermediate checkpoints.
