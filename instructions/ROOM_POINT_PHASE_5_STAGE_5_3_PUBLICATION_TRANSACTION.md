# Phase 5 Stage 5.3 — Publication transaction

Status: **Stage 5.3 implementation and local acceptance are 100% complete. The owner approved publishing `448ea32` and the staging-only migration rollout.** `448ea32` is on main; deployment is paused at the required CI gate described below. No Stage 5.3 hosted migration has been applied. Real login/uploads remain disabled and production is independently verified unchanged.

Publication CI `52262361223` identified one generic-api-key match in the evidence JSON: the SHA-256 digest under the `scripts/verify-stage2-auth.ps1` property. A clean-source reproduction confirmed that the value is exactly that script's checksum. The evidence now uses explicit `{path, sha256}` records, preserving every digest and all implementation/migration/workflow bytes. No scanner allowlist, baseline suppression or CI bypass is added. The documentation checkpoint will run all required checks before the identical approved migration is promoted through protected staging CI.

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

## Release boundary

The starting baseline is `59310b1f1db1938eec47414bc8e7892203f73cd2`. Fresh read-only checks on 28 December 2026 confirm staging still has thirteen migrations through `20261228023500`, one original synthetic owner/two drafts and zero staff/revisions/reports/media/uploads/variants/objects. Production still has ten migrations through `20261227080000` and zero users/domain/media/objects. Counts, ledger, capacity/gates and exact Edge bundle hashes/versions/deployment timestamps match the accepted Stage 5.2 record. Staging API v7/retention v3/processor v2 and production API v4/retention v2/processor v1 remain ACTIVE.

Both environments have private normalized/quarantine buckets, uploads disabled, signup disabled, email/Google disabled, Auth/API health 200 and their existing CORS origins (`http://localhost:3001` / `https://missingo01.github.io`). No hosted SQL write, fixture rehearsal, secret/configuration change or deployment was performed. [Read-only hosted evidence](evidence/PHASE_5_STAGE_5_3_HOSTED_BASELINE.json).

No new backup was needed for these read-only checks. Before an approved staging mutation, create and independently verify a fresh encrypted staging export, publish the reviewed commit, run protected CI in **migration-only mode**, then verify the fourteen-migration ledger, all 582 hosted rollback assertions, strict lint, unchanged Edge bundles/gates, health/CORS and restored original staging baseline. Keep production excluded. Full backup restore/off-site portability remains separate work, as previously recorded.

Publishing requires an explicit decision under [the repository instruction](ROOM_POINT_REMAINING_PROJECT_DETAILS.md:1217): “Do not push, merge, rebase, reset, or overwrite project history without an explicit decision.” This Stage 5.3 request authorizes the implementation and disposable verification; it does not contain the separate publishing decision previously used for hosted releases. Stages 5.4/5.5, real authentication, owner uploads and production promotion are outside this delivery.
