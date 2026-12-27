# Phase 3 listing domain handoff

Date: 27 December 2026 UTC. Scope: backend development plan Stages 3.1–3.5. Real login, public signup, email and Google remain disabled. This is database/domain acceptance, not production onboarding or Phase 4 media-processing completion.

## Current acceptance

Local implementation passed the complete required disposable acceptance suite: **185 pgTAP assertions across six files**, **35 real backend cases / 38 Node tests including parent groups**, nine backend units and eleven Auth/session units. Fresh, previous-version and locked-initial migration rehearsals, strict application SQL lint and measured query plans are recorded below. **Phase 3 Stages 3.1–3.5 are now 100% complete for the approved disabled-login scope:** both protected hosted rollouts succeeded at `e3a5a22`, and independent production verification passed. The completed production record below supersedes the historical approval-ready checkpoint. No Phase 3 implementation or release item remains pending; production onboarding and Phase 4 processing remain separate work.

## Stage 3.1: durable records

Forward migration: `supabase/migrations/20261227040000_listing_domain.sql`. The six deployed historical migrations remain unchanged.

| Record | Implemented behavior |
| --- | --- |
| profiles | Phase 2 Auth-linked student/owner account type, display name, status and timestamps retained; no staff privilege is stored here. |
| staff_memberships | Existing operator-only identity/role/grant/revocation/reason history retained; generated `status` mirrors active/revoked authority without a second writable source of truth. |
| listings | Stable owner/slug, version, eight canonical lifecycle states, same-listing approved revision pointer, public update time and pause/hide/archive timestamps. |
| listing_revisions | Per-listing serialized revision number, schema version, immutable submitted JSON snapshot, actor/attestation/submission/approval/rejection timestamps and review reason. Strict whitelist validates required fields, types, sizes, category-specific fields and owner authorization attestation. |
| listing_media | Canonical implementation of the plan's `listing_photos` record; preserves existing media IDs/signing contract. Revision/listing binding, order 0–4, processing/moderation states, bounded dimensions, MIME/byte size, SHA-256 checksum metadata, deletion timestamps. |
| cities/localities | Stable IDs, display names, generated normalized names, uniqueness, active status and composite city/locality relationship. Domain commands lock and validate active matching location rows. |

Legacy schema-0 payloads are retained verbatim. Migration assigns revision numbers without inventing attestation, moderator decisions or processing evidence. Legacy published rows become hidden with no published pointer. New canonical revisions are required for publication. Historical invalid location/media links stay quarantined; new writes always enforce composite foreign keys, and those constraints are validated when no historical violations remain. Fresh and real hosted environments must have validated constraints before release acceptance.

Draft snapshots are complete, validated candidates. Owner UI partial wizard persistence remains browser-local until the later owner workflow integration. There is no exact-address/contact storage extension. Unknown snapshot fields, including an exact address, are rejected.

## Stage 3.2: canonical lifecycle

All successful domain commands emit `listing.<action>` audit records in the same transaction. Private rows remain readable only by the active owner or active staff. Public visibility and new enquiry eligibility both use the approved-publication predicate.

| State | Public / new enquiries | Entry, exit and editing rules |
| --- | --- | --- |
| draft | No / no | Active owner creates identity and saves a complete draft revision; submit validated photos/attestation for review; owner/staff may archive. |
| pending_review | No / no | Owner submission of a non-public listing. Submitted snapshot/photos are frozen. Independent staff approves, rejects or hides; owner/staff may archive. |
| published | Yes / yes, while owner/location/media and availability remain eligible | Independent staff approval selects the current revision. New owner proposals remain separate and do not change public content or public sort time. Owner/staff may pause, mark unavailable or archive; staff may hide. |
| rejected | No / no | Initial/non-public proposal rejected with a required reason. Owner starts a new revision and resubmits. Rejection of a published edit preserves the prior published parent instead. |
| paused | No / no | Owner/staff pauses a publication. Owner submits a new revision for fresh review; unavailable/hide/archive are allowed according to command role/state checks. |
| unavailable | No / no | Owner/staff marks unavailable, or an approved snapshot declares unavailable. Owner submits a new revision for fresh review; staff may hide; owner/staff may archive. |
| hidden | No / no | Independent staff hides with a required reason; any pending canonical proposal is rejected with that reason. Owner may prepare a fresh revision and resubmit; owner/staff may archive. |
| archived | No / no | Owner/staff archives; terminal state, no editing or reopening. |

There is no listing state named `approved`: that is a revision decision. Public copy says **Reviewed for publication**, without implying ownership, safety or quality certification.

## Stage 3.3: invariant evidence

| Plan invariant | Enforcement and acceptance |
| --- | --- |
| 1 / 9 One immutable owner | Non-null Auth FK, immutable identity trigger, active-owner command checks; SQL owner reassignment fails. |
| 2 / 3 Approved revision belongs to listing | Composite deferred FK, publication constraint and public predicate; borrowed and unapproved pointers fail. |
| 4 / 5 Pending/rejected edit preserves current publication | Transactional decision commands move the pointer only on approval; SQL and real Edge tests compare prior title, pointer and public timestamp. |
| 6 Draft/rejected snapshots private | Anonymous base SELECT revoked; owner/staff RLS only on revision records; explicit read projection selects current approved snapshot only. |
| 7 Non-public lifecycle states private | Shared publication predicate gates public service and new enquiry/report creation; pause, unavailable, hide and archive tested. |
| 8 Approved public fields only | Barrier view and capped read service whitelist; Edge response performs a second explicit projection. Schema and canary tests exclude owner, exact address, paths, pending payloads, review reasons and staff identities. |
| 10 Required fields | Snapshot check plus transactional command validation; typed required fields, arrays, rent/deposit, shop/residential consistency, attestation and active matching location tested. |
| 11 Valid processed photos | Submission and approval require 1–5 ready photos; readiness requires dimensions/checksum plus existing MIME/byte constraints. Submitted image identity cannot change or acquire a new attachment. Moderation must approve every active photo before publication. Empty/failed processing and mutation tests fail closed. |
| 12 Fresh review to reopen | Parent trigger forbids reuse across direct or intermediate states; domain approval accepts pending revision only; published pointer advances to a newer revision. |
| 13 Category changes through revision | In-place public filter/content changes fail; a reviewed new revision can change category. |
| 14 Slug uniqueness | Existing global unique slug retained across lifecycle states; duplicate creation fails. |
| 15 Optimistic concurrency | Actor → listing → revision → staff locks; required parent/revision versions; database auto-increments versions. A real concurrent save race yields exactly one success and one `40001`, retaining the winner. |

Transactional service-only entry points are `create_listing_draft` and `transition_listing`. Direct authenticated/service-role table mutations remain revoked. The caller JWT cannot pass an arbitrary actor to either command. Feature-specific Edge writer routes, idempotent owner forms and moderation UI integration remain the later owner/moderation phases; they must use these commands, not raw writes.

## Stage 3.4: public read contract

`public_listings` is an explicitly granted barrier view. Public fields are listing ID/slug/kind/category, approved title/description/location, rent/deposit, occupancy/bedrooms/meals/furnishing, amenities/rules, availability/date, shop category/hours, reviewed-for-publication flag, approved photo IDs and last public update. No private table row is exposed anonymously.

The Edge GET browse/detail handlers call anonymous `browse_listings`, a security-definer typed read service returning the identical view row type. Limits are 1–51 at the database boundary (50 public results plus a next-page lookahead). Optional category, locality, time/ID cursor, slug, city and rent filters are bound parameters. Dynamic `EXECUTE ... USING` replans for each filter combination; caller text never becomes SQL. The SQL query text is private and shared with the query-plan verifier. The direct barrier view remains safe, while the capped service is the intended efficient browse path.

`_shared/public-listing.ts` builds the public JSON without spreading records and rejects inconsistent category/kind, unavailable, unreviewed or photo-less rows. `docs/api/openapi.yaml` and `src/shared/contracts/listings.ts` describe the response. Pending edits preserve the public update cursor. Public signed-media authorization now accepts only the current published revision; replaced approved photos and unattached legacy metadata are private. Owner/staff review access remains separately authorized. Actual Storage byte processing/signing acceptance belongs to Phase 4.

## Stage 3.5: measured indexes

`tests/integration/listing-query-plans.sql` creates **20,000 synthetic listings**, 64 synthetic accounts, 32 cities, 320 localities and representative revision/media/enquiry/report/audit rows inside one rollback-only disposable transaction. It runs real `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` with ordinary planner settings, asserts expected index use, and records execution time. It does not disable sequential scans or force an index.

Twelve measured paths: public recent, category, location/rent, rent-only, slug, cursor; owner listings; pending revision queue; student enquiries; owner/listing enquiries; reports by status; entity audit history. New partial public recent/category/location-rent/rent indexes and owner/listing enquiry index complement existing unique slug, owner, review queue, student enquiry, report and audit indexes.

The first barrier-view benchmark exposed a full-inventory sort (~19 seconds locally); the capped typed service corrected the actual application query. A subsequent run measured public paths around 1–6 ms and support paths below 0.1 ms. These are synthetic local plan checks, not hosted load or capacity guarantees. Final accepted run measurements and hosted release identifiers follow below.

## Reproduction and remaining release evidence

- `pwsh -NoProfile -File scripts/verify-migrations.ps1 -BaseRef <previous-published-commit>`: immutable history; fresh database; previous and locked-initial upgrades; legacy publication quarantine; repeat idempotency; original synthetic PG/shop preservation; strict `public,private` lint; all twelve query plans.
- `npm run test:authorization`: backend/Auth units, six pgTAP files, protected staff operator rehearsal and real Auth/Data API/Edge lifecycle/privacy/concurrency cases, with mandatory disposable backend and no skipped cases.
- `npm run lint`, `npm run typecheck`, `npm run build:pages`, `npm run verify:pages`: static frontend boundary; ten required routes, 39 browser chunks, 291 exported files and five negative/positive boundary tests passed locally.
- Protected staging and production rollout, exact source readback and fresh hosted health/privacy checks are complete; see the release records below. The prior pending state at initial handoff creation is superseded.

## Final local verification and pre-release exports

All final local checks above passed. Latest measured execution times (ms): recent 7.955; category 5.039; location/rent 3.033; rent-only 1.744; slug 1.147; cursor 6.225; owner 0.043; review queue 0.053; student enquiry 0.052; owner/listing enquiry 0.022; reports 0.054; audit 0.024. Both previous-version `20261226125804` and locked-initial `20261223000000` upgrades preserved the original synthetic records and passed a repeat migration with no pending SQL. Legacy publication quarantine assertions passed. Strict application lint found no schema errors.

Separate encrypted roles/schema/data exports passed decryption comparison before Phase 3 release:

| Environment / UTC directory suffix | Roles SHA-256 | Schema SHA-256 | Data SHA-256 |
| --- | --- | --- | --- |
| staging / `20261227T034812853Z` | `B63C45D1095B5FB1BC4FE204C16F5E4A878CA1A1129B84EB40F715EA7A60DE97` | `6059C1979BAE88F7F36BDA0A9CEEFAFA6C8F10B30F64838E0785670C321BDA5C` | `BAD8F64645BE3784720ECB173BE13FCA1959924F6BE844C8A2FB0036120BCCA8` |
| production / `20261227T034826793Z` | `401A082321EC0BB738666DCF77A79944CE1008F72794AFA50F8CF434ED239058` | `2595C1C52F61A48DE7139C597E225A4A1DE35654E124B1DC8982DBDA522BA4DD` | `E1F3EFC098E2A99774887032DBBA6CE64861F20760762DED7290EDF58C7E5133` |

Files remain under the existing user-protected `%LOCALAPPDATA%/RoomPoint/backups/<environment>/<project>/<UTC>/` directory, outside Git. These are DPAPI CurrentUser encrypted-file hashes, not plaintext hashes. Initial automatic review rejected the combined export as possible sensitive egress. Read-only aggregate checks then proved staging contained only the reserved fixture user/two drafts and no messages/reports/staff/objects; production counts were all zero. Separate reviewed exports then succeeded normally. This records resolved approval review, not a remaining permission blocker. Export decryption does not substitute for a fresh restore or Storage-byte backup rehearsal.

## Completed protected staging rollout

Application payload: **`e3a5a22cd0f23fbbc103c64809b7f40d67265643`**, published on main. Migration SHA-256: `6A095F1E27944D3391C2229A4B745EBAF82D5064A6B9933AAF6A57598DDAF8BD`.

[Staging run 52053078353](https://github.com/missingo01/room-point/actions/runs/52053078353) passed the source resolver, all 12 CI jobs and deployment. Deployment logs independently confirm checkout/application of that exact SHA and migration `20261227040000` at 03:54:49Z, followed by successful function deployment at 03:55 UTC. Cloud logs confirm 46 browser tests passed with clean exit, 185 policy assertions, 38 real backend Node tests including parents, nine backend units, eleven Auth/session units and five local API cases; none skipped. The Windows browser run reached all 46 passing cases but stalled on webserver teardown; only its verified process tree was stopped. The Linux protected CI result supplies the clean exit proof.

Independent hosted staging verification passed:

- `verify-stage3-hosted.ps1 -Environment staging -RunPolicyTests`: **185/185 hosted assertions across six files**, followed by matching original fixture counts (one reserved synthetic Auth user, two draft listings, no staff).
- The three new composite/publication foreign keys are validated; anonymous base SELECT and browser domain-writer execution are denied; media bucket remains private.
- Auth/API health 200, public browse empty, private routes 401, invalid public function parameters 400/22023, staging CORS scoped to `http://localhost:3001`, signup/email/Google disabled.
- Downloaded `api/index.ts`, `retention/index.ts`, `_shared/authorization.ts`, `_shared/validation.ts` and `_shared/public-listing.ts` match the checkout after line-ending normalization.
- API ACTIVE v3, bundle `ef5351623498a8ce37ac347383710b3f4297afc4f3b093a1ef289331ecb821fd`. Retention ACTIVE v2, bundle `91bc5eec417f3f4516387d64a95b57fc84f742b1379c81084000a5c7b7e9a4f3`; its source remains unchanged despite the rebuilt bundle/version.
- Strict hosted `db lint --schema public,private --level warning --fail-on warning` reports no schema errors. Existing retention secret/CORS digests match; unsigned smoke returns 404 and authorized invocation returns 200.

The verification utility uses the documented hosted pgTAP runner. Early `db query` attempts were rejected by the CLI confirmation gate without changes or provided only a last result set, which failed the verifier's expected-count gate. A first dedicated-runner attempt exposed the temporary adapter's CRLF mismatch; no missing/failed assertions were ignored. The corrected adapter explicitly sets the operator role, leaves original role/JWT assertions intact and requires the complete passing suite. SQL fixtures exist only inside rollback transactions. The production synthetic-test guard was exercised and rejected before any connection.

[Production preparation run 52054051127](https://github.com/missingo01/room-point/actions/runs/52054051127) targets the same exact payload. Its resolver and all 12 CI checks passed. At the historical preparation checkpoint, deployment waited at environment `31977456591` for approval of this new source. The owner subsequently explicitly approved Phase 3, and production deployment/verification completed as recorded below; the Phase 2 approval was not reused.

## Historical production approval-ready checkpoint

The following records the preapproval state and is superseded by the completed production release below. Run `52054051127` was fully green before deployment and held at owner review; no Phase 3 production mutation had occurred at that checkpoint. The owner-only environment has administrative bypass disabled and allows `main` only. Its existing approved deployment credential is present (saved `2026-12-27T03:19:18Z`); no new token is needed. All three previously decryption-verified encrypted production backup files still match their recorded hashes.

At that historical checkpoint, the read-only production baseline was migration `20261226125804`, with zero Auth users/listings/objects and login disabled. The approval request named Phase 3 source `e3a5a22` and the exact run, separately from the prior Phase 2 approval. The owner subsequently approved it; the production-only hosted verifier, strict lint and retention checks then passed. The completed record below is authoritative.

Cumulative append-only history also passed against both the locked Phase 0 baseline `ad1e81b744eeec5b6ef0a9674e773d4cd9a89861` and approved Phase 2 source `b154978e3ba9239496803285d5acb13a9207d759`. The six historical migrations were not amended.

## Completed protected production release — Phase 3 accepted

**Result: 100% complete for the approved Phase 3 disabled-login scope, Stages 3.1–3.5.**

The owner explicitly approved production run [52054051127](https://github.com/missingo01/room-point/actions/runs/52054051127) at **`e3a5a22cd0f23fbbc103c64809b7f40d67265643`**. The GitHub approval audit records `approved` by `missingo01`, for environment `production`, deployment ID `8874475435`. The resolver and all 12 CI jobs passed before approval. The deployment job `160952460469` started at `2026-12-27T04:20:41Z` and succeeded at **04:21:18Z**; the overall run is completed/success. Checkout/deploy logs independently identify the exact tested source and application of `20261227040000` at 04:21:02Z. Current documentation commits are descendants of the released source; no application file or historical migration was changed during promotion.

Independent postdeployment verification:

| Check | Verified result |
| --- | --- |
| Migration ledger | All seven versions present: `20261223000000`, `20261224000000`, `20261225000000`, `20261225181556`, `20261226042054`, `20261226125804`, `20261227040000`. |
| Reproduction command | `pwsh -NoProfile -File scripts/verify-stage3-hosted.ps1 -Environment production` passed. The production synthetic-policy option was not used. |
| Schema and privacy | All three new publication/location/media foreign keys validated; private media bucket; browser domain-writer execution denied; anonymous table and every base-column SELECT denied. |
| RLS/projection parity | All 13 application tables enforce RLS in both projects. Tested public/Storage policy definitions and public view definition match staging. Metadata comparison digests: policies `c9b050ce856551054cd70ce982a98a3b`; public projection `c3cc76d6dac59993f06cabb16acac1fb`. These digests compare definitions, not user data. |
| Public fields | Public view contains no owner ID, payload, storage path, reviewer identity/reasons, exact-address or broad-landmark column. |
| Health/access | Auth and Room Point API health 200; public browse 200/empty; tested private routes 401; anonymous base table denied; invalid public limit/category parameters 400 with SQLSTATE `22023`. |
| CORS | Production OPTIONS 204 allows exactly `https://missingo01.github.io`. |
| Login | Hosted signup, email and Google remain disabled. Frontend `realLoginEnabled = false` is unchanged; Pages remains static/mock. |
| Deployed source | Downloaded API, retention, authorization helper, validation helper and public-listing helper all match the released checkout after LF/CRLF normalization. |
| API | ACTIVE v3, provider bundle `a081ac1aaad5182db6dc72e6311eba36be4325a4b11b53abde252ee861199743`. |
| Retention | ACTIVE v1, provider bundle `599a453a5e47e9f636f81bb12f7fa16018d47edcc788590cd510ed4584fb0d6c`; matching unchanged source. Secret/CORS digests verified, unsigned request 404 and authorized smoke 200. No unnecessary retention redeployment is needed to align staging's v2 label. |
| Strict hosted lint | `db lint --remote=xlixjbcuvlpkdjdysqaw --schema public,private --level warning --fail-on warning`: no schema errors. |
| Data isolation after verification/retention | Production Auth users, listings, enquiries, reports, staff memberships and Storage objects all zero. Staging remains one reserved synthetic user/two draft listings, with no enquiries/reports/staff/objects. |
| Backup | The separately encrypted production roles/schema/data exports at `20261227T034826793Z` were decryption-verified; all three file hashes were revalidated immediately before approval. No new dump or plaintext export was needed. This does not claim a fresh restore rehearsal. |

Production and staging bundle versions/hashes are recorded independently. The normalized source comparison is the source-equivalence proof; the provider's bundle hash is not assumed identical across projects. No synthetic production fixtures, real login activation, frontend API-mode switch, Pages deployment or Phase 4 image-byte processing were included.

The plan's Phase 3 exit gate is satisfied: fresh and previous/initial upgrades plus repeats; immutable history; listing lifecycle/invariants; approved-only public projection/privacy; twelve representative query plans; hosted staging policy acceptance; and owner-approved protected production deployment/readback. Phase 4 media processing and later owner/moderation UI integration, real-user authentication and launch review remain their explicitly separate phases.
