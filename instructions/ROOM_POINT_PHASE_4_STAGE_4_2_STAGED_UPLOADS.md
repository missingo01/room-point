# Phase 4, Stage 4.2 — Staged upload implementation

Status: **Stage 4.2 is 100% complete for the approved backend/staging scope**, accepted on 27 December 2026 UTC. Protected staging run [52067096358](https://github.com/missingo01/room-point/actions/runs/52067096358) succeeded at release source `d2fe1c2e56c984eb066b90cc048743c3a3ad2351`. Local and hosted acceptance, source and WASM integrity passed. Real login remains disabled; the temporary synthetic upload gate is closed. Production is unchanged and requires separate approval.

Scope: the ten-step backend staged upload flow in the development plan and frozen `rp-media-v1` policy. Real login stays disabled. Pages stays mock; Stage 4.4 UI integration is separate.

Baseline: `f3552eda659a951937604ca1f0321fa21c08b607` (Stage 4.1). Staging now has ten migrations, including forward additions `20261227070000`, `20261227070100` and `20261227080000`. No published migration was rewritten. All thirteen protected CI checks and deployment passed. ACTIVE functions: API v5, retention v3, processor v2. Later verification-tool/documentation commits do not change the deployed application source.

## Implemented contract

1. `POST /v1/owner/revisions/{revision}/media-uploads` bounds/allowlists JSON and requires an active verified owner, current versions and idempotency header. The database locks ownership/draft/slots/capacity, counts attached/live-reserved photos and atomically reserves worst-case input plus both output caps. Rate-limit, cleanup-readiness and usage failures stop new uploads.
2. A ten-minute generated exact-path reservation with the existing owner JWT permits direct INSERT into private `listing-media-quarantine`. Raw GET/list/update/delete, arbitrary paths, cross-owner writes and normalized browser writes are denied. No reusable two-hour signed-upload token is issued.
3. Owner `.../media-uploads/{id}/finalize` acquires a three-minute lease and invokes the private processor with the server-only `x-media-processor-secret` header backed by the existing environment-specific retention credential. Bearer tokens alone are insufficient. One worker claims it. Actual bytes/type/container/static frame/dimensions are checked before bounded full decoding. Orientation, sRGB conversion, white flattening, metadata removal and two fresh JPEG encodes follow `rp-media-v1`. Output paths come only from the database.
4. Only trusted completion can attach processing provenance after both actual Storage metadata records exist. It checks owner/draft/lease, records variant facts/policy, bumps versions and audits atomically. Ready replay never duplicates attachments. Owner status GET resolves uncertain responses. Successful raw removal is immediate; failures remain cleanup work.
5. Submission and independent moderation require ready provenanced photos. Legacy flags alone do not qualify. Owners/staff can review processed private media; pending photos are not public. Signed-media GET accepts only display/thumbnail, issues sixty-second URLs and returns `private, no-store`; object cache lifetime is zero. Hiding stops new public signed capabilities; previously issued URLs expire naturally.
6. Version-guarded removal revokes access. Cleanup selects raw/abandoned/partial work at 23 hours and expired scrubbed evidence at day 29 or earlier; rechecks references/holds, claims deletion under media locks, physically removes every derivative and acknowledges only confirmed metadata absence. Failures retain retry tombstones. Holds never extend raw retention.
7. Protected successful backend CI prepares/verifies the asset, deploys all three functions and configures Vault-backed fifteen-minute cleanup with the existing per-environment retention credential. Budget: staging 50,000,000 bytes; production 750,000,000. All buckets and outstanding worst-case reservations count. Deployment leaves uploads disabled.

API request/response details: `docs/api/openapi.yaml`. Actual execution and decision reasons/alternatives: root FLOW.md and Decisions.md.

## Verification completed locally

| Check | Result |
| --- | --- |
| `npm run test:media` | 14 passed: real JPEG/PNG/WebP, CMYK, transparency, 16-bit input, EXIF orientation/GPS/profile/comment stripping, spoof/truncate/concat/animation/pixel limits, output caps, protected operator gates/stdin handling and source-verifier mutation regressions. The deployed release's CI ran the original eleven media/operator cases; the three source-verifier cases were subsequently added to the same command. |
| `scripts/verify-migrations.ps1 -BaseRef HEAD` | Passed fresh installation and upgrades from `20261227070000`, locked initial `20261223000000` and deployed Phase 3 `20261227040000`. Repeat runs preserve synthetic PG/shop/owner fixtures. Strict public/private lint clean in every target. Twelve query plans measured on 20,000 rolled-back synthetic listings. |
| `scripts/verify-stage2-authorization.ps1` | Final protected CI passed 224 pgTAP assertions/eight files, staff operator rehearsal, 9 backend and 11 Auth/session units, and 45 Auth/authorization/profile/media integration cases. Earlier local checkpoints at 216/44 are superseded by the final release results. |
| Expanded final `test:media:integration` | Seven passed: all three formats through real Storage/WASM, finalization/replay, raw read/re-upload denial, moderation/signed display/hide, spoof rejection, physical raw cleanup, versioned removal, evidence holds and failed/successful physical deletion retries for both derivative keys. |
| `npm run lint`, `npm run typecheck` | Passed. |
| `npm run build:pages`, `npm run verify:pages` | Passed: ten required routes, 39 browser chunks, 291 exported files; backend/WASM/server-only code excluded. |
| `npm audit --audit-level=high` | Passed with network access: zero vulnerabilities. |
| Operators | PowerShell parsing, fail-closed workflow/environment and stdin-secret tests passed. Protected CI configured/verified Vault, project budget, closed gate and schedule. Manual dispatch request 2 and automatic 06:00 UTC request 3 both returned HTTP 200/no error. |
| Source secrets | Source secret scans passed in the successful protected release and final main CI. Earlier limited local inspection passed; a local container scan was rejected by automatic approval review and not retried. The subsequently approved CI scan completed successfully, so no secret-scan blocker remains. |

Only disposable projects enable synthetic Auth for provider/JWT integration. Repository `realLoginEnabled=false`, Pages mock mode and hosted Auth settings are unchanged by those tests. Staging Vault **names only** were inspected read-only: no existing Vault entries. No credential values were printed.

## Runtime evidence and trade-off

Pinned Apache-2.0 `@imagemagick/magick-wasm@0.0.47`; generated x86 WASM is 15,647,232 bytes, SHA-256 `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157`. Vendor output is ignored and recreated/verified by CI. The standard sRGB target profile is CC0, attributed in `srgb-profile.ts`.

Actual local Edge boundary measurements include initialization plus normalization and four distinct worker IDs:

| Source | Processing wall time | Display / thumbnail bytes |
| --- | ---: | ---: |
| JPEG 4096×1024 | 440.8 ms | 11,621 / 1,442 |
| PNG 2048×2048, 16-bit | 646.6 ms | 29,735 / 3,546 |
| WebP 1024×4096 | 427.1 ms | 12,240 / 1,472 |
| JPEG repeated request | 366.5 ms, new worker | 11,621 / 1,442 |

Latest Node CPU measurements were 235/516/173 ms respectively. Edge heap-total plus external allocation stayed below 84 MB. Edge reports RSS as zero, so these are **not** independent resident/peak-memory measurements. These are local synthetic measurements, not hosted benchmarks or worst-case guarantees. Allocation limits, no disk cache, input/pixel bounds and provider resource enforcement remain mandatory. Output-cap failures stay non-ready.

CPU is cumulative per provider worker. The tested runtime mocks `Deno.exit`; listener shutdown alone left a pooled worker without a listener. After one authorized job, the processor raises a sanitized expected `MEDIA_WORKER_RETIRED` terminal exception 100 ms after response creation. Repeated local requests proved fresh workers and successful response delivery. This costs a cold start and expected runtime error log per invocation; monitoring must distinguish that exact fixed code. Hosted flush/retirement/resource behavior still needs acceptance before enabling uploads. Failure never falls back to browser trust or paid processing.

## Publication and hosted acceptance

The repository's explicit-publication rule was followed: the owner approved publishing and the staging rollout after reviewing local commit `830a022`. Necessary acceptance repairs were published as forward commits and tested through protected staging CI. This approval does not authorize production rollout.

Completed: existing staging retention credential stored directly in GitHub's protected staging environment; two encrypted/decryption-verified pre-release exports; successful protected deployment; ten ledger entries; three ACTIVE functions; private buckets/RPC/RLS boundaries; disabled Auth/closed upload gate; budget and working Vault/cron. Hosted boundary benchmarks passed before temporary synthetic uploads. All three image formats completed direct Storage upload → trusted normalization → finalization → independent moderation → signed display → hiding/revoked issuance. Invalid raw content failed closed and was physically removed. Fixtures were removed and Auth/gate/baseline counts reverified. Production requires separate approval.

`scripts/verify-stage4-hosted.ps1 -Environment staging -RunPolicyTests` passed all 224 hosted policies and rollback/boundary checks; the subsequent full source check passed with the supported Docker processor exporter. Eleven deployed executable syntax trees and exact WASM bytes match the checkout. The fixed-staging live rehearsal passed four cases including its parent. Listing creation/submission/moderation were exercised through existing guarded domain RPCs; this does not claim owner/dashboard browser integration. Stage 4.3 retains the full security/expiry/concurrency matrix and Stage 4.4 browser integration. Real onboarding and full Phase 4 completion are not claimed.

## Rollout history (superseded by final acceptance)

The owner approved publication and staging on 27 December 2026. `830a022a51ceae412df6497cc99fc863539c0ff3` is on main. Existing staging retention credential was stored directly in GitHub's staging environment; it was not regenerated or printed. Protected run `52064003842` passed its resolver and all thirteen CI checks, including the full source secret scan, 216 database assertions and 45 provider/authorization/media cases. Thus the earlier rejected local container scan is not an outstanding CI blocker.

Pre-release encrypted staging backup: `%LOCALAPPDATA%/RoomPoint/backups/staging/ggoqxphkqmivoikxolgt/20261227T053920128Z`; roles/schema/data decryption verified. This is export/decryption evidence, not a fresh full restore rehearsal.

The first run applied nine migrations through `20261227070100` and deployed all three functions, including the 15 MB processor. It then failed parsing multi-document CLI JSON after Vault, budget, closed upload gate and fifteen-minute cron had already committed. Read-only checks confirmed those settings. Hosted benchmark correctly remained closed with 404 under the nonportable exact-Bearer check; no upload gate was opened, and fixture/Auth counts were restored.

The corrective candidate separates operator mutation/evidence parsing, authenticates the worker with a private server-only header, and adds forward migration `20261227080000` plus eight account-retention assertions. Fresh disposable media acceptance passed all 224 assertions/eight files and seven real media cases, including service-bearer-alone denial. All eleven codec/operator tests and lint passed. Fresh strict-lint migration rehearsal passed, with upgrade/repeat runs continuing before final acceptance. Protected promotion is still pending. The fixed-staging rehearsal refuses to open uploads unless all hosted format/worker benchmarks pass. No production change has been requested or made.

Follow-up source `153c818` was published for protected staging run `52065396694`. Its Auth job passed the 224 policies and actual upload paths, then failed because the immediate next benchmark correctly received `MEDIA_BUSY` during the previous worker's retirement window. The gate blocked deployment. The harness now performs bounded retries for only that documented transient response; successful resource/format assertions remain strict. Visibility assertion logs were also scrubbed of signed URL payloads. Final local migration rehearsals passed through `20261227080000`, including previous-release/initial upgrades and repeat preservation. Refreshed encrypted/decryption-verified staging backup: `20261227T055342953Z` under the same protected backup directory. Manual scheduler dispatch request 2 returned HTTP 200 with no error. Production was checked read-only: still seven migrations through `20261227040000`, no Phase 4 schema and zero users/listings/objects.

Source `03d80a9`/run `52065987542` passed all thirteen checks, deployed ten migrations and the matching three functions, then exposed CLI auto-detection returning bare JSON arrays in CI instead of the local agent `rows` envelope. Safe read-only probes reproduced both formats. Operators now explicitly select `--agent yes`, with a regression assertion for the flag. Scheduled cron fired successfully at 06:00 UTC and its HTTP request 3 returned 200/no error. Hosted format benchmarks and all three real upload/moderation/display/revocation paths have passed with the new private-header worker; final fixture cleanup and the fully successful protected operator run are still being recorded before completion.

## Final hosted evidence

- Release `d2fe1c2` / protected run `52067096358`: resolver, all thirteen checks and deploy succeeded; operator evidence at **06:15:41Z** confirmed project `ggoqxphkqmivoikxolgt`, 50,000,000-byte budget, present Vault credential, active `*/15 * * * *` schedule and `uploads_enabled=false`.
- Hosted pgTAP: **224 assertions/eight files**, passed and rolled back. Public/base/private-route denials, Auth/API health, CORS `http://localhost:3001`, private buckets and service-only RPCs passed.
- Live operator `verify-stage4-staging-media.ps1 -RunSyntheticRehearsal`: **four cases passed**, no skips, about 95 seconds. Public signup/email/Google stayed off throughout. Final counts returned to **one reserved owner, two draft listings, zero Storage objects** and closed upload gate. Minimal generated-ID audit/deletion records are retained; no real-user data was introduced.
- Hosted cold normalization: JPEG 4096×1024 **388.7 ms**; 16-bit PNG 2048×2048 **646.9 ms**; WebP 1024×4096 **407.7 ms**; repeated JPEG **395.4 ms** in a fourth distinct worker. Accounted heap/external allocation stayed below **85 MB**; RSS is unavailable/zero, so no independent peak-RSS claim is made. Successful hosted requests exercised provider-enforced limits and worker retirement.
- Source exporter: server-side unbundling returned HTTP 500 for the large worker. Supported Docker unbundling succeeded. It emits JavaScript in `.ts` files, so executable syntax comparison normalizes only type erasure, comments/formatting and redundant parentheses while retaining control-flow-sensitive syntax. All **eleven source files match**; extracted WASM is **15,647,232 bytes**, SHA-256 **`c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157`**. Three source-checker regression cases pass.
- ACTIVE compiled bundle hashes: API v5 `9aa795e506512c1189264bf21f5df4dc3d9b88f97b1c5860e6ff001b557fb2d6`; retention v3 `761276e2a0bba4c08eefe5d10b5fc5199fc50195704e61bedee238237807554c`; processor v2 `addb8d964f79e947c21ba2c981e5d413f19c196a385525f4b8c96b8fc003c6fc`.
- Production read-only evidence: ledger still **`20261227040000`**, Phase 4 schema absent, zero users/listings/objects. No production deployment or configuration write was performed.
- Pages: static/mock, `realLoginEnabled=false`; ten required routes, 39 browser chunks, 291 exported files. Additional artifact inspection found no WASM file or processor/private-header markers.

Reproduce operator checks with `pwsh -NoProfile -File scripts/verify-stage4-hosted.ps1 -Environment staging -RunPolicyTests` and, after explicitly approving synthetic mutations, `pwsh -NoProfile -File scripts/verify-stage4-staging-media.ps1 -RunSyntheticRehearsal`. Source verification needs Docker plus installed Node/TypeScript dependencies. Both operators fix their intended target and keep credentials out of output/files. The CLI's `production` branch label within the **staging project** does not select the separate production project; project-ref guards remain authoritative.

Final repository verification baseline: **`111899bfde304a78ccc5bca7cad76f78e1e69529`**, published to main. Main CI [52095958947](https://github.com/missingo01/room-point/actions/runs/52095958947) passed **all thirteen checks**, including the expanded fourteen-case media/source/operator suite, 224 policies, 45 provider/authorization/media cases and migration rehearsals. No `supabase/functions`, `supabase/migrations`, `src` or `app` files differ between that verification baseline and deployed release `d2fe1c2`. The final follow-up commit only freezes these documentation results and uses `[skip ci]` to avoid repeating unchanged code checks.

Last read-only staging baseline: ledger `20261227080000`; one reserved owner, two drafts, zero Storage objects, zero media-upload/variant records, zero staff memberships and uploads disabled. Cleanup heartbeat advanced to **10:30:02Z**. Working source/temp exports were cleaned after integrity verification; encrypted backups remain in protected operator storage.
