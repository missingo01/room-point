# Phase 5 Stage 5.1 - Staff moderation queue

Status: **100% complete for the approved backend/staging, disabled-login and closed-upload scope**, verified 27 December 2026 UTC. Protected [run 52144696042](https://github.com/missingo01/room-point/actions/runs/52144696042), attempt 2, succeeded at exact `5487dac1b58aa37234f63d6271a7a464a16ee3c1`. All fourteen CI gates, hosted policy/source/privacy checks and eight live synthetic queue controls passed. There is no remaining implementation or staging-acceptance item for Stage 5.1.

Real frontend login, public signup/email/Google and uploads remain disabled. Default Pages stays mock. Production is unchanged at the accepted Phase 4 release; Stage 5 production promotion, authenticated frontend workflows and real-user launch are not claimed.

Baseline: `b478034`. Implementation: `b76f3c9`; documentation-only evidence-format correction/tested release: `5487dac`. Authority: backend-plan Stage 5.1, existing authorization predicates and media policy `rp-media-v1`. No application source or migration changed during the hosted retry.

## Implemented contract and requirement mapping

`GET /v1/moderation/listings` returns canonical schema-1 revisions still pending review, attached to a non-deleted/non-archived listing with an active owner. Pending edits remain queued while the older approved snapshot stays published. Candidate title/category/location/rent come from the submitted immutable revision; lifecycle and optimistic versions reflect the current records.

| Plan requirement | Implemented field/control |
| --- | --- |
| Listing ID | `listing_id` |
| Revision ID | `revision_id` |
| Owner-safe display | Fixed `owner_label: "Property owner"` and informational `is_own_listing`; no owner ID/contact/name |
| Submitted time | `submitted_at`; database microseconds retained in cursors |
| Category | `pg`, `private_room`, `whole_apartment`, separate `shop` domain |
| Locality | Candidate city/locality names, including edits differing from the public snapshot |
| Rent | Candidate positive integer monthly `rent` |
| Photo processing | `total/ready/pending/failed` counts and derived `missing/pending/ready/failed`; readiness requires Phase 4 provenance and both variants |
| Current lifecycle | `listing_status`, plus `listing_version` and `revision_version` |
| Queue priority if approved | No special priority approved; FIFO `(submitted_at ASC, revision_id ASC)`, no report/rent/owner override |
| Privacy | No report count/body/reporter, profile/contact, exact address, enquiry, review note, raw snapshot, media path or signed URL |

The shared contract is `src/shared/contracts/moderation.ts`; OpenAPI documents the external endpoint. The own-listing flag grants no decision authority. This stage opens no approval/rejection/publication mutation endpoint. Schema-0 legacy records must use the existing canonical resubmission flow rather than silently gaining a canonical snapshot.

## Execution, query and authorization

- Edge verifies the provider JWT and live profile/provider/staff context, validates `moderationQuery()`, applies the staff rate bucket, then calls `public.moderation_queue()` with the caller JWT. The RPC independently checks `private.active_staff_role(auth.uid())`; it accepts no actor argument. Only `authenticated` has EXECUTE; anonymous and service-role execution are revoked. The fixed-search-path definer query has an explicit safe projection; Edge validates/whitelists it again with `moderationQueueItem()`.
- Default page 20, HTTP maximum 50, database lookahead maximum 51. Exact `category` and UUID `locality_id` filter candidate facts. Unknown/duplicate/invalid parameters and invalid/cross-filter cursors return 400. Versioned URL-safe cursors retain the original timestamp/revision UUID and filter scope; they are not authorization capabilities. Pages are live reads, not a frozen multi-page snapshot.
- A partial pending-revision index supports FIFO traversal; the candidate limit precedes photo aggregation. Missing/invalid provenance never counts as ready.
- Missing/invalid sessions return 401; ordinary/suspended/revoked accounts return 403. Edge limits each staff actor to 60 requests/minute with 429/Retry-After and fails closed with generic 503 when rate/queue storage is unavailable. The direct staff-only Data API RPC remains bounded and independently authorized; its caller cannot impersonate an actor.
- Every moderation response, including denials/errors/preflights, has `Cache-Control: private, no-store`. Existing CORS is preserved. No queue payload is logged or persisted in HTML or browser storage. No new provider, library or paid service was introduced.

## Protected rollout and hosted acceptance

The owner explicitly approved publishing and staging rollout, then creation/storage of a 24-hour token scoped only to staging `ggoqxphkqmivoikxolgt`: Database/Edge Functions read-write and project/pooler metadata read-only. Production, Auth-config and secret-management scopes are excluded.

GitHub staging `SUPABASE_ACCESS_TOKEN` was saved through the already-authenticated official CLI; metadata confirms `2026-12-27T23:01:57Z`. The retention credential was reused; its secret metadata remains `2026-12-27T05:38:46Z`. A one-time RSA-OAEP/SHA-256 encrypted local transfer kept the private key in the terminal process and plaintext only in memory/stdin; transient ciphertext/key/helper copies were removed. No broad Supabase operator credential was uploaded to CI, and no branch/reviewer/bypass protection changed.

Run `52144696042` attempt 2 retained the fourteen successful CI gates and retried only the failed protected deployment. It logged the full approved checkout at `23:04:47Z`, applied forward migration `20261227180000_moderation_queue.sql` at `23:04:54Z` and completed apply at `23:05:42Z`. All sixteen job results succeeded; the run completed at `23:05:46Z`.

Staging now has eleven migrations, ACTIVE API v6/retention v3/processor v2, all 18 application tables enforcing RLS, both buckets private, budget 50,000,000 bytes and uploads false. Unchanged retention/processor bundles retained their provider version numbers. Vault-backed fifteen-minute cleanup remains configured. Twelve independently downloaded executable source files and exact processor WASM match the accepted payload.

| Verification | Result |
| --- | --- |
| Local backend / Auth-session units | 13 / 11 passed |
| Required full disposable integration gate | 53 nodes passed, zero skipped |
| Fresh/Phase 4/original-baseline upgrade/repeat migrations | Passed through `20261227180000`; synthetic fixture preservation and append-only history passed |
| Existing public/operations query plans | All twelve checks passed |
| Local and hosted pgTAP | 256 assertions in nine files passed; hosted transactions rolled back |
| Strict hosted database lint | Public/private schemas, warning level and fail-on-warning; no schema errors |
| Hosted schema/RPC/privacy/health | Queue grants/index, validated links, private base rows/buckets, Auth/API 200, private route 401, no-store, CORS, invalid query rejection, closed gates passed |
| Deployed source/WASM | Twelve executable comparisons plus exact WASM SHA-256 passed |
| Live staging queue | STGQ-01 through STGQ-08 all passed |
| Pages build/boundary/privacy | Ten routes, 39 browser chunks, 292 files; six boundary units; 242 documents without private media; mock mode preserved |

The shared verifier retains its historical filename and now verifies this checkout's Stage 5.1 baseline:

```powershell
pwsh -NoProfile -File scripts/verify-stage4-hosted.ps1 -Environment staging -RunPolicyTests
```

Synthetic hosted policy tests remain forbidden for production. The full local gate is `npm run test:authorization`; the focused disposable queue gate is `npm run test:moderation`.

## Live staging queue evidence

The existing fixed-staging private harness used only synthetic Auth identities and privileged test links. Public signup/email/Google were checked disabled before and after; uploads were never opened. Test-only SQL photo provenance supplied queue metadata, with no actual image bytes uploaded or new normalization claim. The existing `domain.inc`/`moderation.inc` helpers and current API were used without source modification.

| Case | Verified |
| --- | --- |
| STGQ-01 | Anonymous 401, owner/student 403; private/no-store on all replies |
| STGQ-02 | Real active staff 200, correct candidate rent/locality, generic owner/14-field projection, allowed staging CORS and absent private canaries |
| STGQ-03 | Three one-row FIFO pages with tied microseconds; no duplicate or missing candidate |
| STGQ-04 | Separate shop filter; invalid, report, priority, status and over-limit queries rejected |
| STGQ-05 | Direct JWT Data API staff positive control; owner and service-role RPC bypass denied |
| STGQ-06 | Existing JWT immediately loses queue/RPC access after profile suspension or membership revocation |
| STGQ-07 | Anonymous public HTTP still returns the older title/rent while the pending candidate differs; all public Auth/upload gates stay closed |
| STGQ-08 | Synthetic reports/listings/media/accounts/staff plus the helper reviewer removed; original baseline exactly restored |

Independent final readback confirms staging users 1, listings 2, staff 0, Storage objects 0, uploads 0 and variants 0; no public listing remains. Operational audit/rate records follow normal retention and are not falsely counted as deleted domain fixtures. Production read-only checks confirm ten migrations through `20261227080000`, no queue RPC, zero users/listings/staff/objects/uploads/variants, private buckets, 18-table RLS, Auth/API health 200 and disabled login/uploads. Production was not deployed or mutated.

## Verified encrypted backups

Both refreshed sets passed original-byte decryption comparison plus independent in-memory SQL-structure readback. The pre-release schema contains Phase 4 without the new queue; the post-release schema contains the queue/RPC/index and preserved media provenance.

Predeployment directory: `%LOCALAPPDATA%/RoomPoint/backups/staging/ggoqxphkqmivoikxolgt/20261227T230238648Z`.

| File | Encrypted bytes | Encrypted SHA-256 |
| --- | ---: | --- |
| `roles.sql.dpapi` | 518 | `AFED5BA66B1921E795FAB4E6DC2148D09B596F7F7207B384B8F0EA9368662E36` |
| `schema.sql.dpapi` | 154518 | `F776DDD398E8685C226122D1D7D14C7FEA3D108596B3EC806602AFBE294E0544` |
| `data.sql.dpapi` | 65798 | `A500553626FEB28EE6FFE5245E8236B600F4B7EE22AE19785A84EB3E99535B34` |

Postdeployment directory: `%LOCALAPPDATA%/RoomPoint/backups/staging/ggoqxphkqmivoikxolgt/20261227T231800492Z`.

| File | Encrypted bytes | Encrypted SHA-256 |
| --- | ---: | --- |
| `roles.sql.dpapi` | 518 | `EDB030A13E5E8712B24BD6681C7016E53E1187B51333BD9B8169944ED3153AEA` |
| `schema.sql.dpapi` | 158806 | `CB0709F0B3C564AE811E79EC9D643DD8424D401055D7784243F9D4B15E29380F` |
| `data.sql.dpapi` | 70886 | `53CF253FA649E7235A906FC5D36FDA00EF0E3572DA1CDDB1A1943A2C4DBCF456` |

The earlier verified `20261227T172024141Z` set is preserved as historical evidence. These are Windows-account-bound database exports, encrypted before filesystem write; no plaintext SQL/credential was printed or persisted. Storage bytes/provider secrets need separate recovery handling. The listing/revision circular-FK dump warning is retained: this stage does not claim a full restore rehearsal or portable off-site recovery. Run direct CLI dump/lint serially to avoid shared temporary-login contention.

## Corrections retained in the project record

- Initial source `b76f3c9` hit a scanner false positive on a verified source hash beside an auth-named filename key. `5487dac` changed evidence to explicit path/sha256 records. No scanner rule/allowlist or backend/migration changed; all fourteen protected checks passed. Automatic review rejected a proposed local scanner-container mount; it did not run. The pinned public rule was inspected as data instead.
- Initial protected apply stopped before migration while the old scoped token was expired and CLI reported its IPv6/pooler diagnostic. Owner-approved replacement, verified secret storage and the normal protected retry resolved this. A review-service credit interruption paused actions until normal review resumed after owner continuation; no safeguard was bypassed.
- The initial focused local run passed 253 assertions; three added state checks brought the final suite to 256. Earlier disposable media tests left that test stack's gate open, so the queue rehearsal now establishes its closed baseline before checking read-only preservation. The full required rerun passed without changing runtime gates.
- The extra live rehearsal first detected the SQL helper's separate synthetic reviewer in its final baseline assertion. Teardown now tracks that fixture explicitly, verifies exact test identity/email and no listing/revision references, and preserves any pre-existing reviewer. The reader-role public-view probe also correctly met `42501` for `can_access`; its control now uses the actual anonymous public HTTP API, with grants unchanged. The complete corrected eight-case run passed and restored the baseline.

The [local/implementation evidence](evidence/PHASE_5_STAGE_5_1_MODERATION_QUEUE.json) and [accepted staging release evidence](evidence/PHASE_5_STAGE_5_1_STAGING_RELEASE.json) contain source hashes, CI/job IDs, exact counts, backup metadata and preserved gates without credentials or capabilities. Decisions.md and FLOW.md describe the implemented behavior and observed release path.

Stage 5.1 implementation and staging acceptance are complete. Phase 5 Stages 5.2-5.5, authenticated owner/student/staff UI integration, real login/onboarding, upload activation, production Stage 5 promotion, complete recovery/off-site portability and launch approval remain separate. No production rollout or frontend activation is authorized by this stage.
