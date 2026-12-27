# Phase 4 Stage 4.3 — Media security acceptance

Status: **100% complete for Stage 4.3 media security testing in the approved disabled-login backend/staging scope**, verified on 27 December 2026 UTC. Source `846019ba7874b97b877699a70b0e9fdaaca15d71` is on main and [CI run 52100259234](https://github.com/missingo01/room-point/actions/runs/52100259234) passed all fourteen checks. No Stage 4.3 acceptance item remains open. Stage 4.4 and production media promotion remain separate.

Baseline: `5f9d8c9`, with Stage 4.2 staging deployed at `d2fe1c2`. Deployed source is unchanged and was independently compared again after testing. Production remains Phase 3. Real login remains disabled and Pages remains mock. The authority is backend-plan Stage 4.3 plus policy `rp-media-v1`.

## Acceptance matrix

One shared suite runs against real Auth, API, private Storage, the database and the trusted processor. No test is silently skipped when its environment is unavailable. Each case uses a fresh synthetic owner so real rate limits remain active.

| Case | Plan/policy requirement and actual check |
| --- | --- |
| MSEC-01 | Five invalid MIME declarations return 400 before creating reservations. |
| MSEC-02 | Mismatched/path-like extensions return 400; actual PNG declared as JPEG fails finalization without canonical media. |
| MSEC-03 | Declared and actual files over 5 MiB fail; a smaller declared/actual size mismatch cannot finalize. |
| MSEC-04 | Truncated, concatenated and non-image bytes fail processing and never become ready. |
| MSEC-05 | Synthetic SVG/script bytes are inaccessible from raw Storage and fail reconstruction. |
| MSEC-06 | Anonymous, another owner, student and ordinary staff cannot reserve/upload for the owner; raw reads/listing, overwrite and normalized writes fail. |
| MSEC-07 | Pending, rejected, published and archived revisions cannot accept new uploads; a consumed capability cannot overwrite bytes. |
| MSEC-08 | Actual aged raw/partial derivative orphan objects are physically removed; a recent object survives; repeated cleanup succeeds. |
| MSEC-09 | Both signed variants return bytes, carry 60-second claims and bounded expiry, then those exact URLs fail after a real 67-second wait while the original objects remain. |
| MSEC-10 | Pause, unavailable, hide and owner suspension stop new anonymous signed access; an authorized owner retains appropriate private access. |
| MSEC-11 | Pending variants deny anonymous/other-owner/student reads but allow their active owner and moderator; direct unsigned Storage reads fail. |
| MSEC-12 | Concurrent and repeated finalization yields one canonical record, exactly two variants and one processing audit event; another owner and raw reupload are denied. |
| MSEC-13 | APNG, two-frame WebP and pixel-bomb input fail; progressive still JPEG succeeds. |
| MSEC-14 | Actual downloaded variants match server checksums/dimensions/size and contain no metadata canary/profiles/alpha; transforms, client approval/provenance and bearer-only worker calls fail. |
| MSEC-15 | Same-key reservation replay returns the same ticket; slot races admit one writer; reservations count toward five photos; expired tickets cannot upload/finalize. |
| MSEC-16 | Current published references and holds survive cleanup; a simulated Storage deletion failure preserves bytes and queues both variants; retry physically deletes only eligible variants. |
| MSEC-17 | Thirty owner requests exhaust the real limiter, then return 429; closing the upload gate returns 503 without creating a reservation. |

The first twelve rows map directly to every Stage 4.3 plan bullet. The final five cover additional frozen `rp-media-v1` controls. The deletion fault is the only mocked service response; the subsequent retry uses real Storage. Retention timestamps are backdated only on owned synthetic fixtures; expiry tests do not alter clocks, claims or keys.

## Reproduce

```powershell
npm run test:media:security
pwsh -NoProfile -File scripts/verify-stage4-staging-media.ps1 -RunSyntheticRehearsal -SecuritySuite
npm run test:media
npm run lint
npm run typecheck
npm run test:backend
npm run test:auth
npm run build:pages
npm run verify:pages
pwsh -NoProfile -File scripts/verify-stage4-hosted.ps1 -Environment staging -RunPolicyTests
```

Local acceptance creates its own temporary project/ports, applies all ten migrations, runs 224 pgTAP assertions and the existing protected staff-operator rehearsal, then runs the security matrix. Its temporary Auth is enabled only inside that disposable stack. The staging wrapper is fixed to `ggoqxphkqmivoikxolgt`; it uses the existing CLI login and DPAPI credential without writing keys/tokens to the repository, command arguments or logs. Public hosted signup/email/Google stay disabled; privileged admin-generated sessions are synthetic test infrastructure only.

Each case removes its own Storage bytes before deleting its listings and identity. The finalizer closes uploads first, retries cleanup of tracked identities, compares original user/listing/object/upload/variant/staff counts and rechecks disabled hosted Auth. Synthetic audit events and transient rate/idempotency records follow normal retention rather than erasing the audit trail. This is fixture cleanup, not a staging reset and never a production operation.

## Findings and verification boundaries

- The first local attempt stopped at MSEC-09 because it expected `Cache-Control` on the signed Storage response. Supabase's [signed handler](https://github.com/supabase/storage/blob/master/src/http/routes/object/getSignedObject.ts) passes token expiry to the [renderer](https://github.com/supabase/storage/blob/master/src/storage/renderer/renderer.ts), which sets `Expires` for this path instead. The corrected test separately requires stored `cacheControl=max-age=0`, actual `Expires` equal to token expiry and `private, no-store` on the API signing response. Any provided cache header must prohibit caching or have zero lifetime. Actual expiry still has to pass; no backend policy was weakened or changed.
- Fixtures are generated from synthetic pixels, not fetched protected images. A unit positive control decodes APNG's default PNG frame, verifies its two-frame controls, decodes both WebP frames and confirms a progressive JPEG still processes successfully. The deployed decoder does not need external animation delegates because animation is rejected before decoding.
- The new dedicated `Media security acceptance` reusable-CI job must succeed for the protected release's `needs.ci` gate to pass; its successful publication/run evidence is recorded below. No application runtime, migration, Supabase Auth/CORS provider setting, secret or deployed function changed in this stage. Synthetic records and temporary upload-gate changes were restored as described above.
- Stage 4.4 frontend signed-image integration, production Phase 4 promotion and launch approval remain separate. Passing these tests is not a malware-free guarantee or a claim that previously downloaded bytes can be revoked.

## Executed evidence

- Disposable local run passed MSEC-01 through MSEC-17: 18 test nodes, zero failures/skips, 118,994.5171 ms. The original baseline was restored and the disposable stack was stopped/removed. Both exact signed URLs failed after the real 67-second observation, while authorized original-byte downloads still succeeded.
- All 224 pgTAP assertions across eight files passed after fresh application of all ten migrations. Existing staff grant/revoke/repeat/quoting/audit-context rehearsal passed.
- Media/source/operator unit suite: 15 nodes passed. Backend units: 9 passed. Auth/session units: 11 passed; disabled facade makes no network request. Lint and TypeScript passed.
- Pages build/export and five boundary unit tests passed: ten required routes, 39 browser chunks and 291 exported files. No deployed/browser entry imports the new Node-only test infrastructure.
- Hosted staging passed MSEC-01 through MSEC-17: 18 nodes, zero failures/skips, 674,065.4397 ms. Both signed variants genuinely expired and the positive-control object downloads still succeeded. Private pending media, hidden/inactive listing revocation, immutable uploads, actual Storage cleanup, replay/races, holds/retries and real limiter/gate controls all passed.
- Initial published source `fd70418`, CI run `52099789329`: the security and existing Auth/upload jobs failed on HTTP 503 between rapid sequential worker calls; strict gates remained failed. The other evidence is not relabeled a full pass. Both fixture helpers now wait 200 ms after a response to allow the documented 100 ms worker retirement. Concurrent requests remain simultaneous, all expected statuses/counts remain strict and no 503 retry/acceptance was added. Corrected source `846019b` passed its own complete run below.
- Owner-approved publication put both Stage 4.3 commits on main. [Corrected run 52100259234](https://github.com/missingo01/room-point/actions/runs/52100259234) completed successfully: **14/14 checks**, including the new 18-node security matrix (90,713.42213 ms, zero failures/skips), the existing 45-node Auth/profile/authorization/upload integration suite, fresh/upgrade migration rehearsals, database policies, backend/Auth/media units, browser acceptance, builds/Pages and dependency/source scans. All security assertions are the same as the manual runs, which started before the pacing-only correction. The test correction did not require backend redeployment.
- Independent post-test hosted command `verify-stage4-hosted.ps1 -Environment staging -RunPolicyTests` passed **all 224 assertions in eight files**, rollback/count preservation, ten-migration ledger through `20261227080000`, validated links, private buckets and media RLS/protected RPCs, closed uploads, fifteen-minute cleanup schedule/Vault-presence checks, disabled signup/email/Google, Auth/API health, staging CORS `http://localhost:3001`, invalid typed-query and anonymous private-access denials. All **eleven deployed application/media source files** matched executable syntax; exported processor WASM matched SHA-256 `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157` exactly.
- A separate read-only staging count query confirmed **users 1, listings 2, objects 0, uploads 0, variants 0, staff 0, uploads_enabled false**. The original synthetic owner and PG/shop drafts remain. Audit and transient limiter/idempotency evidence follow normal retention; no audit history was erased. No manual emergency reset or cleanup was needed.
- Read-only production evidence confirmed **seven migrations through `20261227040000`, no Phase 4 schema, zero users/listings/objects**. Auth and API health returned 200, production CORS remains `https://missingo01.github.io`, signup is disabled and email/Google are off. No production deployment, schema/configuration mutation, staff provisioning or real onboarding occurred.

The committed [sanitized evidence record](evidence/PHASE_4_STAGE_4_3_MEDIA_SECURITY.json) preserves per-case durations, exact source/run identities and environment boundaries without keys, tokens, signed URLs, input bytes or personal data. `Decisions.md`, `FLOW.md`, media policy, the backend plan and implementation status describe this accepted behavior. Application/Pages behavior is unchanged; public login and uploads remain closed. Production Phase 4 rollout requires a separate explicit decision.
