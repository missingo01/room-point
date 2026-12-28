# Phase 5 Stage 5.4 — Revision safety

Status: **Stage 5.4 implementation and local acceptance are 100% complete. Publishing/protected staging rollout and hosted Stage 5.4 acceptance are pending an explicit publishing decision.** No Stage 5.4 hosted migration/deployment has been performed. Fresh read-only checks confirm real login/uploads remain disabled, Pages remains mock and production is unchanged.

Starting source: `e2d1517bcb9b44f3d7d2067ca8bf86c573117c4b`, the accepted Stage 5.3 notes checkpoint. New forward migration: `20261228093400_revision_safety.sql`. No applied migration is edited.

## Implemented behavior

| Stage 5.4 requirement | Implementation/acceptance |
| --- | --- |
| Existing publication stays public while pending | Existing approved pointer/projection and public sort time; full residential/shop before/after equality tests |
| Unapproved revision stays private | Public browse and actual Edge detail remain on old snapshot; own-account RLS can inspect the private proposal |
| Rejected revision is never public | Rejection preserves old pointer/projection; initial rejection stays absent under existing acceptance |
| Owner sees rejection reason | Actual provider JWT/Data API SELECT under existing live owner RLS; unrelated owner/student/anonymous/suspended-owner denials; existing staff authority preserved |
| Atomic approval pointer switch | Existing Stage 5.3 transaction plus all 47 failure/visibility/evidence-lock cases remain required; new lifecycle cases check the selected snapshot/media IDs |
| Approved revision cannot be edited | Existing content/decision immutability plus canonical UUID guard; raw-role/service-writer attempts and retained historical snapshot assertions |
| Reopening paused/hidden needs review | New submission guard aligns the old service writer with the existing lifecycle predicate: hidden requires explicit staff reopen → paused → owner fresh submit → independent approval; old pending approval cannot reopen paused/unavailable |

The [revision contract](../docs/architecture/revision-safety.md), Decisions.md and FLOW.md document reasons, alternatives, execution paths and the feedback read boundary. This is backend revision safety, not authenticated frontend activation.

## Observed findings and corrections

- The unchanged prior-version negative control ran twelve files/646 assertions and failed exactly four new hidden-parent tests: service submission and direct pending insertion for residential/shop. Test savepoints rolled back unexpected success, and the disposable stack was removed.
- New migration adds the private parent-lock/lifecycle/identity trigger. Draft corrections can still be saved while hidden, but their submission requires explicit staff reopening. No new API endpoint, dependency, login/provider change or upload activation is needed.
- Complete runs exposed two older setups: the Phase 3 domain test itself used the hidden-submit bypass; it now calls the real JWT staff reopening command first. A Stage 5.2 unavailable-replacement fixture had rejected only its child while leaving the parent pending; its parent now enters rejected before a replacement is assembled, then pending after the replacement child is submitted, exactly as the actual domain writer does. The intermediate partial-parent correction stopped at the later approval control and was completed. Every existing assertion is retained, and the submission guard is unchanged. The final entire suite passed.
- Automatic approval review temporarily stopped a final Docker scan because the workspace reported no credits; that action did not execute. After user continuation, the same scan passed with zero leaks under normal review. Implementation hashes and append-only history were rechecked unchanged. No approval or verification control was bypassed.

## Verification and release boundary

`npm run test:authorization` passed **17 backend unit tests, 11 Auth/session unit tests, 657 pgTAP assertions in twelve files, the protected staff-operator rehearsal and 142 integration nodes, with zero failures/skips**. The new revision suite has twelve scenarios/thirteen nodes including its parent; the SQL suite adds 75 assertions. The complete existing 47-case publication failure/commit/rollback/visibility/evidence-lock matrix remains required and passed. Focused `test:moderation` includes the same revision file; it was not redundantly rerun after the complete required acceptance passed.

New actual Auth/Data API/Edge scenarios passed for both residential and shop domains: pending/rejected public-snapshot equality and live owner feedback privacy; approved/history mutation denial and separately created correction drafts; hidden submission denial/staff reopen/fresh independent approval; paused/pre-pause proposal rejection/fresh review. Additional cases cover concurrent owner saves, edit versus submit, submit versus staff hide, and canonical draft UUID immutability before photo references exist. Unauthorized raw PATCH and named approved-revision edits remain denied. Independent staff retain their intended private read authority.

`scripts/verify-migrations.ps1 -BaseRef e2d1517` passed: locked/append-only history, a fresh **fifteen-migration** database, upgrade from previous `20261228040000`, upgrade from original `20261223000000`, repeat idempotency, exact fixture preservation, schema/FK/index/privilege checks and strict warnings-fatal public/private lint. All twelve representative query plans passed; observed execution ranged from 0.024 to 29.984 ms in the disposable rehearsal. These measurements are not a production capacity claim.

`npm run lint`, `npm run typecheck`, PowerShell/Node syntax checks, `git diff --check` and the unchanged gitleaks v8.30.0 clean-source scan passed (zero leaks; no scanner suppression). Fresh `npm run build:pages`/`npm run verify:pages` passed ten required routes, six boundary unit tests, 39 browser chunks, 292 exported files and 242 private-media-free static documents. No server-only module/runtime, new dependency, frontend integration or Edge implementation was added. Root `realLoginEnabled=false` and Pages mock mode remain unchanged.

All mutation rehearsals used uniquely named temporary databases and synthetic metadata/identities. The publication/revision suites never opened uploads or created Storage bytes; the separate pre-existing media acceptance uses only its disposable stack. Verifiers stopped/removed their own stacks/workspaces; the user's root local stack was not migrated. [Complete local evidence and file/log digests](evidence/PHASE_5_STAGE_5_4_REVISION_SAFETY.json).

Fresh **read-only** hosted verification compared the accepted Stage 5.3 release record: staging still has fourteen migrations through `20261228040000`, one original synthetic owner/two drafts, no revisions/staff/reports/media/uploads/variants/objects, and its original cleanup entry. Production still has ten migrations through `20261227080000`, zero users/domain/media/objects and identical application-function/RLS fingerprints. Both projects have identical Edge versions/bundles/deployment timestamps, private normalized/quarantine buckets, unchanged budgets/gates, disabled signup/all external Auth providers/uploads, Auth/API health 200 and their existing CORS origins. The new guard is absent in both hosted projects. No hosted fixture, SQL write, secret/configuration change or deployment was performed. [Hosted baseline evidence](evidence/PHASE_5_STAGE_5_4_HOSTED_BASELINE.json).

Publishing and protected staging deployment are not authorized by a separate publishing decision for this new payload yet. The locally accepted candidate is ready for a staging-only, **migration-only** protected rollout: verify fresh encrypted staging exports first; publish/run all required CI; apply only `20261228093400`; verify the fifteen-migration ledger, all 657 rollback assertions, exact new trigger/source/identity/lifecycle behavior, unchanged Edge/Vault/Auth/upload configuration, privacy/health/CORS and restored original synthetic baseline; verify a post-acceptance export. Production remains excluded. There is no need to redeploy Edge Functions for this SQL-only runtime change. Full backup restore/off-site portability and authenticated frontend integration remain separate work.

The [repository rule](ROOM_POINT_REMAINING_PROJECT_DETAILS.md:1217) states: “Do not push, merge, rebase, reset, or overwrite project history without an explicit decision.” Decisions.md and FLOW.md are included in the same local implementation change set. No Stage 5.4 hosted-success or production-readiness claim is made before the separately approved rollout and verification.
