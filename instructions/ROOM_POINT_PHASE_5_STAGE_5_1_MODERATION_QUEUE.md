# Phase 5 Stage 5.1 — Staff moderation queue

Status: **Stage 5.1 implementation and local acceptance 100% complete**, verified 27 December 2026 UTC. This is a disabled-login backend foundation. The owner authorized publishing and staging rollout. All fourteen protected checks pass at `5487dac`, but the staging credential save awaits GitHub administrative confirmation; no hosted Stage 5.1 deployment is claimed. Both projects remain on the accepted Phase 4 release. Real frontend login, signup/email/Google and uploads remain disabled; default Pages stays mock.

Baseline: `b478034`. Authority: backend-plan Stage 5.1, existing authorization predicates and media policy `rp-media-v1`.

## Implemented contract

`GET /v1/moderation/listings` returns only submitted, canonical schema-1 revisions still in `pending_review`, attached to a non-deleted/non-archived listing with an active owner. This includes a pending candidate while an older approved revision stays published. The queue reads the candidate's title/category/location/rent from its immutable snapshot, plus the parent's current lifecycle and both optimistic versions.

| Plan requirement | Implemented field/control |
| --- | --- |
| Listing ID | `listing_id` |
| Revision ID | `revision_id` |
| Owner-safe display | Fixed `owner_label: "Property owner"`; `is_own_listing` lets future staff UI identify self-review context without returning owner identity |
| Submitted time | Original `submitted_at`, retaining database microseconds in cursors |
| Category | `pg`, `private_room`, `whole_apartment`, separate `shop` domain |
| Locality | Candidate locality/city names, not an older published location |
| Rent | Candidate monthly `rent`, positive integer rupees |
| Photo processing | Counts `total/ready/pending/failed` and derived `missing/pending/ready/failed`; ready requires actual Phase 4 provenance and both variant records |
| Current lifecycle | `listing_status`, independent of pending candidate state |
| Queue priority if approved | No special priority was approved. FIFO `(submitted_at ASC, revision_id ASC)`; report/rent/owner-priority overrides rejected |
| Private reports / unnecessary PII | No report count/body, reporter, profile/display name, owner ID, email, phone, exact address, enquiry, review note, raw snapshot, storage path or signed URL |

`listing_version` and `revision_version` support later guarded decisions; this stage opens no decision or publication mutation endpoint. `is_own_listing` is informational and grants no approval authority. Legacy schema-0 records cannot supply the canonical safe snapshot and must enter the existing canonical resubmission workflow; they are not silently promoted.

## Query, authorization and privacy

- Default page 20; HTTP accepts 1–50, database caps the page plus lookahead at 51. Optional exact `category` and UUID `locality_id` filter candidate facts. Unknown/duplicate/empty-invalid arguments fail with `400 INVALID_MODERATION_QUERY`.
- Opaque URL-safe cursor contains a version, original timestamp, revision UUID and exact filter scope. It is not an authorization capability. Invalid/cross-filter cursors fail closed. Responses use existing `{data,meta}` with `limit`, `has_more`, `next_cursor`, request ID and API version. Queue pages are live reads; refresh for changed membership/submissions/decisions, not a frozen multi-page snapshot.
- Edge verifies the provider JWT and live active profile/provider/staff context. Missing/invalid sessions get 401; ordinary, suspended or revoked accounts get 403. No browser role, metadata role or caller-supplied actor ID is accepted.
- `public.moderation_queue(...)` independently checks `private.active_staff_role(auth.uid())`, including provider deletion/ban and profile state. Only `authenticated` has EXECUTE; anonymous and service-role EXECUTE are revoked. Its definer-owned, fixed-search-path query exposes an explicit safe column set and never joins profile contact/report bodies. The API invokes it with the caller JWT, not a service bypass, and validates/projects the result again.
- Edge reads are limited to 60 per staff actor per minute, with 429/Retry-After. Unavailable rate/queue storage returns generic 503. The direct staff-only Data API RPC remains bounded and independently authorized; the HTTP rate bucket applies at Edge.
- All moderation responses, including auth/query denials, failures and preflights, set `Cache-Control: private, no-store`. No sensitive queue payload is logged or persisted in browser storage/HTML. Existing CORS rules are preserved.
- Partial pending-revision index supports FIFO traversal; candidate page limit is applied before correlated photo/provenance aggregation. No paid service or new library is introduced.

## Verification and commands

| Check | Result |
| --- | --- |
| `npm run test:backend` | Passed 13 tests, including four queue validation/projection tests |
| `npm run lint` / `npm run typecheck` | Passed |
| Initial `npm run test:moderation` | Passed all 253 then-current pgTAP assertions and eight real queue integration nodes, zero skipped |
| Final `npm run test:authorization` | Passed: 13 backend units, 11 Auth/session units, all 256 pgTAP assertions in nine files, staff operator rehearsal and 53 integration nodes; zero skipped |
| Full `scripts/verify-migrations.ps1` | Passed fresh, upgrade from Phase 4 `20261227080000` and original `20261223000000`, repeated apply, fixture preservation and strict public/private lint; all twelve existing public/operations query-plan checks passed |
| Executable-source comparator regression | All three source-verifier tests passed; comparison manifest now includes the queue helper (twelve deployed files after rollout) |
| `npm run build:pages` / `npm run verify:pages` | Passed; ten routes, 39 browser chunks, 292 exported files, 242 static documents free of private media; all six boundary tests passed |

Acceptance covers real disposable Auth sessions, actual Data API/Edge calls, owner/student/forged-metadata denials, active moderator/admin controls, direct RPC denial for nonstaff/service/anon, same-JWT suspension/revocation, microsecond tie pagination, filter scope/validation, report/contact/location/review canaries, bounded photo provenance, 429 and fail-closed rate-store loss. Reads leave the upload kill switch false and the old approved public rent/title unchanged. The full gate also runs earlier Auth/provider/profile/authorization/media tests serially.

Fixtures, test-only SQL provenance and any temporarily enabled synthetic Auth provider are confined to a fresh loopback `room-point-auth-*` workspace; the harness removes its own stack/workspace. They are not a real-user login or production-media processing claim. Existing local/hosted configuration is not altered. Historical migrations are unchanged; new migration is `20261227180000_moderation_queue.sql`.

The initial focused run passed 253 assertions before three extra own-listing/inactive-owner/deleted-photo assertions were added. The first full regression then exposed a test-isolation issue: an earlier media suite intentionally left this disposable stack's uploads enabled. Queue acceptance now explicitly starts with uploads closed before any queue read; the unchanged final closed-gate assertion and complete rerun passed. No runtime gate was relaxed or hosted setting changed.

Independent read-only hosted checks also passed: staging and production API health 200; both ledgers remain `20261227080000`, new queue RPC absent, signup disabled, email/Google false and uploads false. Staging retained one synthetic owner/two drafts/zero objects; production users/listings/objects remain zero. These are preserved Phase 4 boundary checks, not hosted Stage 5.1 acceptance.

## Handoff and rollout boundary

The owner approved publishing and staging rollout after local acceptance at `b76f3c9`. Initial protected staging
run `52144128611` stopped at the secret gate before deployment: the generic-key rule matched a committed source
hash beside an auth-named filename key. Independent comparison confirmed the value was the file's normalized
SHA-256; evidence now uses explicit path/sha256 records. No scanner exception or backend/migration edit was made.
Automatic approval review rejected a proposed local scanner container mount for private-source exposure; it did
not run. The pinned public rule was inspected as data with local candidate values suppressed instead.

The [sanitized acceptance record](evidence/PHASE_5_STAGE_5_1_MODERATION_QUEUE.json) contains verified counts, migration paths, preserved hosted gates and normalized executable-file hashes. The Git commit containing this record freezes the local accepted source; it is not a hosted deployment record.

The shared contract is `src/shared/contracts/moderation.ts`; OpenAPI documents the external queue. The prototype moderation screens continue their existing mock workflows; authenticated staff-screen integration belongs to the later frontend phase. This stage does not claim completion of Phase 5 Stages 5.2–5.5, real staff onboarding or real-user launch.

Before hosted use, publish the reviewed source after an explicit publishing decision, verify the protected CI gates, back up staging and deploy the matching migration/API through protected staging CI. Verify hosted schema/permissions/Auth/upload/CORS/source and synthetic rollback, then seek separate production approval. Existing Phase 4 production evidence remains authoritative until that rollout. No credentials, fixture payloads or signed capabilities belong in the committed evidence.

The existing `scripts/verify-stage4-hosted.ps1` is retained as the shared verifier and advanced with this checkout:
it now expects Stage 5.1 ledger `20261227180000`, guarded queue grants/index, 256 assertions in nine files,
both test helpers inlined, private/no-store queue denials and all twelve executable files. After authorized staging
deployment, run `pwsh -NoProfile -File scripts/verify-stage4-hosted.ps1 -Environment staging -RunPolicyTests`.
Its hosted Stage 5.1 path has not been run before deployment; the old Phase 4 checkout retains the previous verifier.
Synthetic hosted policies remain forbidden for production.


## Current protected staging checkpoint

- Approved implementation `b76f3c9` and documentation-only scanner correction `5487dac` are published on main. Backend/migration executable bytes are unchanged by the correction.
- [Protected staging run 52144696042](https://github.com/missingo01/room-point/actions/runs/52144696042) passed its resolver and all fourteen CI checks, including the unchanged secret scanner. Deployment job `161243672863` stopped before migration apply with the CLI IPv6/pooler diagnostic. Independent readback still shows `20261227080000`.
- Supabase independently shows the old staging CI token expired. The owner approved creation/storage of a replacement: `Room Point staging Stage 5.1 CI`, 24 hours, staging ref only; Database/Edge Functions read-write and project/pooler metadata read-only. Production, Auth config and secret-management scopes are excluded. The token was created and retained only in the browser session memory; it is not committed or printed.
- The attempted protected GitHub secret update is paused at the site's **Confirm access** administrative authentication dialog. Metadata still shows the old `SUPABASE_ACCESS_TOKEN` update time (`2026-12-26T15:03:10Z`), so the save is not claimed. Complete that confirmation, verify metadata changed, then rerun only the failed protected deployment at the same tested `5487dac` and perform hosted acceptance. Do not substitute the broad local CLI credential, bypass the workflow, enable real login/uploads or deploy production.
- Predeployment roles/schema/data exports at `%LOCALAPPDATA%/RoomPoint/backups/staging/ggoqxphkqmivoikxolgt/20261227T172024141Z` passed original-byte decryption comparison and independent SQL-structure readback. Encrypted bytes: 518 / 154,518 / 62,902; hashes are in the sanitized evidence. Restricted-shell DPAPI access could not decrypt them; normal approved execution in the same Windows user context verified all three in memory. No plaintext SQL was written. These account-bound database exports exclude Storage bytes and are not a full recovery/off-site portability claim; the circular listing/revision FK dump warning remains documented.

Remaining Stage 5.1 staging work: complete the GitHub administrative confirmation/save, retry protected apply, verify the new ledger/RPC/private/no-store/Auth/upload/source boundaries and all 256 rollback policy assertions, confirm original synthetic counts and update this record. Production remains excluded and unchanged.
