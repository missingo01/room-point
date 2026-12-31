# Phase 7 Stage 7.1 — Enquiry schema

Stage 7.1 implementation and disposable-database acceptance are 100% complete for the approved enquiry-schema, disabled-login/upload scope. Publishing, protected CI and a staging migration-only rollout await an explicit owner decision. No hosted migration, Edge deployment or real-user activation was performed; production remains unchanged.

Starting source: `230d190d2478aa66371c5cccbfe35f2b4c3ca409`. Candidate forward migration: [20261231070000_enquiry_schema.sql](../supabase/migrations/20261231070000_enquiry_schema.sql). [Sanitized evidence, source hashes and raw-log hashes](evidence/PHASE_7_STAGE_7_1_ENQUIRY_SCHEMA.json).

## Implemented schema and plan mapping

| Stage 7.1 requirement | Implemented behavior |
| --- | --- |
| Thread ID, listing, student and owner | Existing private thread identity retained; owner/student/listing/source identity is immutable |
| Published revision at creation | Locked same-listing approved pointer, immutable composite FK; old history explicitly `legacy_unknown` |
| Open/replied/closed/blocked status | Generated `status` from compatibility `state`; `blocked` reserved with no public writer |
| Created/closed/last-activity times | Original timestamps preserved; activity backfill uses existing source times; new activity cannot precede creation or closure |
| Idempotency key | Stored for new creates, unambiguous legacy cache association only, per-student uniqueness; existing cached response contract retained |
| Separate messages and sender facts | `enquiry_messages` contains ID, parent, sender ID/role, body, initial/owner-reply type and creation time |
| Redaction status | Visible/legacy-missing/redacted distinction; irreversible SQL-owner redaction clears all compatibility copies and emits a body-free audit |
| Preserve the original separately | Immutable initial and one-owner-reply rows, source guards, unique parent/type, deferred history consistency |

The [schema contract](../docs/architecture/enquiry-schema.md) records exact fields, access and trade-offs. The old `enquiries.message` and `enquiry_replies` relationship remain guarded compatibility mirrors so existing Edge reads and response/version contracts keep working. This temporary duplicate storage avoids a breaking table/view migration before Stage 7.3. No dependency/provider, Edge route, frontend workflow or browser data mode changed.

## Verified acceptance — 31 December 2026 UTC

- Fresh database: all **18 migrations**, validated schema/FKs/indexes/grants, strict public/private lint and measured query plans passed.
- Upgrade from the previous **17-migration** version `20261229043000`, then repeat: passed with exact synthetic source-history preservation.
- Upgrade from the locked Phase 0 version `20261223000000`, then repeat: passed, including the existing migration history/authorization/publication compatibility assertions.
- **873 pgTAP/RLS assertions in 15 files**, including **89 new enquiry assertions**, passed. Coverage includes commercial/residential snapshots, immutable facts and bodies, same-listing FK/source identity, initial/reply separation, unchanged optimistic versions, retained creation keys, generated status, closure/activity bounds, all API-role write/EXECUTE denials, participant-only and suspended-account reads, no staff override, immediate/deferred constraints, irreversible redaction/audit and physical retention cascade.
- **51 backend units, 11 Auth/session units, 166 actual disposable integration nodes and five API tests** passed without skips. Three new API/Data-API cases verify creation-time revision/key/initial message, raw-write denial for service and participant credentials, and two-message closed history after later listing publication. Existing actor forgery, idempotent retries, reply/close races and privacy boundaries still pass.
- ESLint and TypeScript passed. The existing mock Pages artifact passed **12 required routes, six boundary units, 41 browser chunks, 298 files and 246 private-media-free documents**. No server-only module or privileged capability entered Pages. No new frontend build/browser E2E is claimed because frontend code and the forced-mock builder were unchanged.
- Independent **read-only** hosted comparison passed original data/schema/SQL/ACL/policy/index/private-bucket/Edge/gate fingerprints and Auth/API health/CORS. The fixture writer was never called. Staging remains **17 migrations/API v9/retention v4/processor v3**; production remains **ten Phase 4 migrations/API v4/retention v2/processor v1**. Real login/signup/providers/uploads remain disabled; Pages stays mock. The new migration is not deployed to either hosted environment.

All nine final schema/fixture/integration hashes match the frozen source. The full source/handoff snapshot passed Gitleaks v8.30.0 with zero findings, unchanged rules and networking disabled. Earlier intermediate rehearsals and the corrected local syntax error are explicitly distinguished in the evidence; only the final frozen-source logs support acceptance. The final migration also enforces closure/activity consistency, and the suite checks immediate trigger ordering without relaxing history/privacy assertions.

## Remaining phase and publication boundary

Stage 7.2 still owns complete enquiry lifecycle/eligibility/replay/blocked-state policy, including expired-cache behavior. Existing active-enquiry and one-reply constraints remain; no new blocking product operation is activated. Stages 7.3–7.5 cover richer API operations, reports and abuse controls; frontend private workflows, real accounts and launch remain later work. Existing enquiry Edge audit appends are not newly claimed to be transactionally atomic; the new SQL-owner redaction audit is atomic with its body clearing. No account-deletion API or retention schedule was activated.

Reproduce with `npm run test:authorization`, `pwsh -NoProfile -File scripts/verify-migrations.ps1 -BaseRef 230d190d2478aa66371c5cccbfe35f2b4c3ca409`, `npm run lint`, `npm run typecheck` and `npm run verify:pages`. Required CI already includes all pgTAP files and the extended existing authorization test; all fourteen job names remain unchanged.

A complete verified local commit is prepared for publication review. The [repository rule](ROOM_POINT_REMAINING_PROJECT_DETAILS.md:1217) requires an explicit decision before pushing. Suggested next action is exact-source publication plus protected **migration-only staging** rollout and its backup/verification gates; no Edge bundle change or production approval is included. Production stays unchanged.
