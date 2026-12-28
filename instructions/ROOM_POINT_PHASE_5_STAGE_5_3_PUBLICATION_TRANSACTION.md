# Phase 5 Stage 5.3 — Publication transaction

Status: **Stage 5.3 is 100% complete for the approved backend/staging scope.** Owner-approved `448ea32` was published. Protected staging run [52263375279](https://github.com/missingo01/room-point/actions/runs/52263375279) passed all sixteen jobs and applied only `20261228040000_publication_transaction.sql` at 09:16:15Z on 28 December 2026. Real login/uploads remain disabled, Pages remains mock and production is independently verified unchanged.

Publication CI `52262361223` identified one generic-api-key match in the evidence JSON: the SHA-256 digest under the `scripts/verify-stage2-auth.ps1` property. A clean-source reproduction confirmed that the value is exactly that script's checksum. Documentation-only checkpoint `c896a23b52af59fdd49bd9e0e3eea35546568381` represents checksums as explicit `{path, sha256}` records, preserving every digest and all implementation/migration/test/workflow bytes from `448ea32`. Corrected publication CI [52263340341](https://github.com/missingo01/room-point/actions/runs/52263340341) passed all fourteen checks, and protected staging CI passed all sixteen jobs. The original run was superseded/cancelled; no scanner allowlist, baseline suppression, assertion relaxation or gate bypass was used.

## Implemented contract

Approval remains one PostgreSQL transaction: lock/version-check listing and submitted revision; verify pending state, active independent staff/owner, complete snapshot, active location and valid photos; mark the media/revision approved with reviewer/time; switch the listing's snapshot/published pointer; insert one audit event; run deferred publication constraints and commit. A failure at any point rolls the entire operation back. No intermediate public state is committed.

The new append-only migration `20261228040000_publication_transaction.sql` strengthens the existing private approval trigger shared by the caller-JWT moderation command and service-only legacy writer. Candidate media, source upload and variant rows are locked through commit; readiness is checked again after locks are acquired. A preexisting revocation prevents publication. A later revocation waits and then public reads fail closed. No applied migration or public API shape changed.

## Requirement mapping

| Plan requirement | Implemented behavior and evidence |
| --- | --- |
| Lock/version-check listing | Both writers lock the parent/revision and require current optimistic versions; a held competing approval receives a conflict after commit. |
| Submitted revision still pending | Canonical pending state/current anchor and independent live staff checks precede approval; existing stale/cross-listing/nonpending tests remain required. |
| Required fields | Existing canonical snapshot validator/constraint and active matching city/locality checks remain inside the transaction; the shared trigger also revalidates the submitted payload. |
| Valid photos | Existing normalization/provenance/one-to-five-photo rules plus retained media/upload/variant locks and a post-lock readiness recheck. |
| Write moderation decision | Revision reviewer, review/approval timestamps and approved status are written together; injected post-decision failure rolls all of them back. |
| Set approved revision | Existing immutable reviewed revision and approved photo flags change in the same transaction. |
| Published pointer | The approved snapshot and listing pointer/version switch together; old public content stays visible during an uncommitted replacement. |
| Audit | Exactly one successful approval audit in the same transaction; before/after-audit failures leave no publication or audit residue. |
| Commit/no partial visibility | Actual deferred publication validation, explicit rollback, independent SQL/anonymous HTTP readers and both evidence-race orders are exercised. |

## Verified acceptance

- Six failure checkpoints × initial/replacement publication × JWT/legacy writers: after media write, after revision decision, after pointer write, before audit insert, after audit insert, and actual deferred publication validation after proof is invalidated by a test-only audit trigger.
- Commit/rollback visibility to independent SQL and anonymous Data API readers while publication is held open; exact before/after listing, revisions, media, uploads, variants and audit snapshots.
- Real PostgreSQL blocking relationships for media/upload/variant revocation in both transaction orders and a stale competing reviewer; no sleep-based race inference.
- Suspended-owner denial through both writers, exact-once successful audit, gate/capacity/object/identity baseline restoration, all existing RLS/API tests, and append-only fresh/upgrade/repeat migration/lint checks.

All **47 publication subcases** passed (48 Node test nodes including their parent). The complete required `npm run test:authorization` run passed **17 backend units, 11 Auth/session units, 582 pgTAP assertions in eleven files, protected staff-operator rehearsal and 129 integration nodes, with zero failures/skips**. The new 25 SQL assertions are also compatible with the existing hosted staging rollback adapter. The focused moderation runner includes the same new integration file; it was not redundantly rerun separately.

`scripts/verify-migrations.ps1 -BaseRef 59310b1` passed: locked/append-only history, fresh fourteen-migration database, upgrade from prior `20261228023500`, upgrade from original `20261223000000`, repeat idempotency, exact fixture preservation, schema/index/FK/privilege checks and strict public/private lint. Twelve representative query plans passed; measured execution ranged from 0.027 to 32.395 ms in the disposable environment. These measurements are acceptance evidence, not a production capacity promise.

`npm run lint`, `npm run typecheck`, PowerShell parsing, `git diff --check`, `npm run build:pages` and `npm run verify:pages` passed. Pages verification covered ten required routes, six boundary unit tests, 39 browser chunks, 292 exported files and 242 private-media-free static documents. No server-only module or runtime was added to Pages. `realLoginEnabled=false` and the default Pages build still explicitly selects mock mode.

Fixtures contain synthetic metadata only and do not upload image bytes. The synthetic email/password sessions in this run were created only in the isolated acceptance stack. Hosted signup/email/Google and upload gates remain closed. All task-created database/API stacks were stopped and temporary workspaces removed by the verifiers; the user's root local stack was not migrated.

The initial integration run passed all transaction/concurrency behavior but failed one new assertion that expected HTTP 400 for legacy suspended-owner SQLSTATE `55000`. PostgREST returns 500 for that legacy RPC; the public Edge command correctly returns 409. The test now requires the actual legacy status **and exact `55000`**, while still requiring an identical pre/post publication snapshot. No runtime code or denial assertion was weakened. The final complete run passed 129/129.

Observed results, file/log hashes and the full 47-case list are in [local evidence](evidence/PHASE_5_STAGE_5_3_PUBLICATION_TRANSACTION.json).

## Protected staging acceptance and release boundary

The starting baseline is `59310b1f1db1938eec47414bc8e7892203f73cd2`. Fresh pre-release snapshots recorded staging's thirteen migrations through `20261228023500`, one original synthetic owner/two drafts, zero staff/revisions/reports/media/uploads/variants/objects and one pre-existing deletion-queue entry. Production had ten migrations through `20261227080000` and zero users/domain/media/objects. The final ledger comparison proves staging gained only `20261228040000` and production's ledger is identical. [Pre-task read-only baseline](evidence/PHASE_5_STAGE_5_3_HOSTED_BASELINE.json).

After the user approved publishing and staging rollout, a fresh encrypted export was verified before protected CI deployment. Migration-only mode used `--skip-vault`; no Edge Function, Vault, Auth, CORS, storage gate or credential was redeployed/reconfigured. The exact new guard body matches the reviewed migration (normalized body digest `65fdda13a6cd0eb7a5e310562ac3a7ed`); all other application-function definitions and all RLS policies match pre-release fingerprints.

Hosted acceptance passed all **582 rollback policy assertions**, strict warnings-fatal public/private database lint, thirteen executable Edge source comparisons and the exact processor WASM digest. The hosted SQL matrix includes the new 25 publication assertions for actual deferred proof failure/rollback and inactive-owner denial through both writers. The existing test 010 temporary-schema GRANT warning is retained in the log; no permissions were widened and all assertions passed.

The previously accepted fixed-staging Auth/Data API/Edge regression probe was verified unchanged after line-ending normalization and rerun against `c896a23`. All **eight groups/611 assertions** passed: caller/input denials; initial publication and correlated audit; concurrent independent decisions; pending-edit rejection/approval; hide/reopen/fresh submit/review; unavailable/report outcomes and privacy; existing-JWT suspension/revocation; and final cleanup. These are hosted regression checks. The separate 47-case failure/transaction-visibility/evidence-lock matrix passed locally and in protected CI, not as 47 additional hosted tests.

Cleanup removed only rehearsal identities/domain/rate fixtures and unreferenced synthetic deletion metadata. Original profile/listing/Auth-data hashes, one original owner/two drafts and the original deletion entry were preserved. No staff/media/uploads/variants/objects or rehearsal residue remains; audit history stays under normal retention. Staging API v7/retention v3/processor v2 remain ACTIVE with identical bundle hashes/deployment timestamps.

## Encrypted backups

| Checkpoint | UTC export ID | Encrypted bytes: roles / schema / data |
| --- | --- | --- |
| Before staging deployment | `20261228T090557016Z` | 518 / 172326 / 92390 |
| After accepted staging cleanup | `20261228T092602894Z` | 518 / 174022 / 101542 |

All six encrypted files passed independent byte-length/hash/decryption and expected SQL/COPY/audit-ACL checks. The final schema export includes the new guard and upload/variant lock path. Files remain under `%LOCALAPPDATA%/RoomPoint/backups/staging/ggoqxphkqmivoikxolgt/`, encrypted before filesystem write with Windows CurrentUser DPAPI; plaintext SQL and credentials were not printed or persisted. These are account-bound database exports. The circular-FK dump warning is retained; Storage-byte/provider-secret recovery, full restore and off-site portability remain separate work.

## Production isolation and preserved gates

Final read-only snapshots prove production's ledger/domain counts, application-function and RLS fingerprints, exact Edge bundles/versions/deployment timestamps, private buckets, capacity/gate, health and CORS match pre-release state. Production remains at Phase 4 with ten migrations, API v4/retention v2/processor v1 and zero users/domain/media/objects. No production migration, fixture, deployment, approval, secret or configuration mutation was performed.

Both projects retain private normalized/quarantine buckets, uploads disabled, signup disabled and **no enabled external Auth provider**. Auth/API/public-listing health returned 200 with no public fixtures after cleanup. CORS remains `http://localhost:3001` / `https://missingo01.github.io`; frontend `realLoginEnabled=false` and default Pages mode remains mock. Stages 5.4/5.5, real authentication, owner uploads and production promotion are outside this delivery.

The [release evidence](evidence/PHASE_5_STAGE_5_3_STAGING_RELEASE.json) records exact CI sources/jobs, pre/post fingerprints, log and encrypted-export hashes. The [live matrix](evidence/PHASE_5_STAGE_5_3_STAGING_LIVE.json), [local acceptance](evidence/PHASE_5_STAGE_5_3_PUBLICATION_TRANSACTION.json), Decisions.md and FLOW.md preserve the verified behavior and decisions. **No Stage 5.3 redeployment remains necessary for the approved staging scope.**
