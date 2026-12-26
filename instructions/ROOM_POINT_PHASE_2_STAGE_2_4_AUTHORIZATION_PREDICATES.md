# Phase 2 Stage 2.4 — Authorization predicates

**Rollout update — 26 December 2026 UTC:** Migration `20261226125804` and the matching API are now deployed and verified in staging at `b154978`. Production remains pending approval, and real login stays disabled. The [completed staging release handoff](ROOM_POINT_PHASE_2_STAGING_RELEASE.md) supersedes the original local-only publication status below; its original test counts retain their historical scope.

Stage 2.4 implementation and local acceptance are complete for the approved disabled-login foundation, based on local commit `70e02ce`. Evidence is from 26 December 2026 UTC. The new migration/API are not a hosted release. Real login, signup, email and Google activation remain off.

## Implemented plan requirements

| Requirement | Implemented control |
| --- | --- |
| Authenticated user | Provider bearer verification, strict credential parsing and binding context to the same provider UUID. |
| Account status | Live provider/profile status for every protected API request; the same active-account checks in private RLS predicates and transaction guards. |
| Account role | Database student/owner account type, independent of editable metadata and staff membership. |
| Resource ownership | Canonical listing/enquiry relationship checks. Body student/owner IDs are ignored; a revision submitter field alone is not ownership. |
| Staff membership | Live active grant, active account/provider state, no automatic private enquiry access, no self-review even for an admin. Staff provisioning stays operator-only. |
| Listing state | Public/available eligibility, active owner, explicit draft/edit/submission rules and denial of direct published projection edits. |
| Revision state | Correct listing association, pending state for decisions, reviewable parent state and exclusion of owner/submitter self-review. |
| Concurrency token | Server-controlled versions plus atomic row-lock/version checks; revision decisions bind both revision and parent versions. Current reply/close endpoints require a version. |

The detailed [authorization matrix and API contract](../docs/architecture/authorization-matrix.md) describe all implemented actions and denial behavior. `private.can_access()` is the database policy source; `public.can_access()` binds direct Data API checks to the caller. Service-only `authorization_context()` resolves a verified principal. Private API reads use a JWT-scoped RLS client rather than the service bypass.

## Files and behavior

- `supabase/migrations/20261226125804_authorization_predicates.sql` adds the predicates, active actor context, version counters/triggers, transaction guard, RLS/Storage policies and guarded RPC wrappers. Previously committed migrations are unchanged.
- Existing create/report idempotency implementations move to private, non-client-executable functions. Their wrappers validate the live actor and new-resource eligibility. Reply/close wrappers require and compare versions inside the transaction. Legacy unversioned signatures cannot bypass the guard.
- `supabase/functions/_shared/authorization.ts` validates credential shape, typed context and concurrency input. The API maps denial/conflict/unavailability to stable errors and allows `If-Match` in CORS.
- `supabase/tests/004_authorization.sql` adds 43 predicate/RLS/transaction assertions. Tests use provider Storage safeguards as supplied and do not disable the direct-SQL deletion protection.
- `tests/integration/authorization.test.mjs` uses synthetic identities against actual Auth, Data API and Edge requests. Lifecycle test files run serially in the exclusive disposable stack so destructive negative permission checks cannot interfere with another suite.
- Migration rehearsals preserve an older cached enquiry result in addition to owner/PG/shop fixtures, legacy staff history and missing-profile backfill.

Listing/revision editing and moderation mutation APIs belong to later feature phases. Their state/version predicates and private transaction guard are ready, while raw browser/Edge table mutations are explicitly denied. This stage does not expose placeholder writers or claim that later feature workflows are implemented. Account deletion, full publication projection design, uploads, Google and real frontend session activation also remain in their planned stages.

## Verified acceptance

| Verification | Observed result |
| --- | --- |
| Append-only history | Passed against `70e02ce`; target `20261226125804`, six migration versions total. The original five files were not changed. |
| Fresh provider database | Applied all six migrations and passed schema/constraint/index/privilege checks. |
| Upgrade from `20261226042054` | Passed, then repeated with no pending migration. Existing synthetic data and cached enquiry replay were preserved. |
| Upgrade from original `20261223000000` | Passed with the same preservation checks and repeat-idempotency verification. |
| Strict database lint | Both `public,private` passed with warnings treated as failures on fresh and upgraded databases. Compatibility wrappers delegate to guarded functions; no unused-parameter warning is suppressed. |
| Database policies | All 105 pgTAP assertions passed across four files, including the 43 new authorization assertions. |
| Auth/Data API/Edge integration | The final compatibility-wrapper rerun passed all 29 lifecycle cases, reported as 32 tests with three parent suites and no skipped tests in the full harness. Includes 12 new authorization cases. |
| Real concurrency | Simultaneous owner reply/student close at version 1 produced exactly one successful transition and one `409`; the row advanced once and participant history stayed readable. |
| Negative security cases | Forged body IDs, wrong roles/owners, staff enquiry snooping, suspended/banned accounts, revoked staff, raw writes and browser-supplied RPC actors were denied. Missing authorization resolver permission returned `503`, never a permissive fallback. |
| Unit tests | Six backend tests passed, including credential/context/version cases and existing six protected-operator negative contexts. Eleven Auth/session unit tests passed with login fixed off. |
| Frontend safety | Lint, TypeScript, static Pages build, 10 required route checks, 5 boundary tests, 39 browser chunks and 291 exported files passed. No server-only module or privileged credential in Pages. |
| Hosted read-only health | Staging/production Auth/API `200`; disabled signup/email/Google, empty public browse, anonymous protected denial and expected CORS all passed. This proves the existing hosted baseline, not deployment of the new predicates. Public keys were process-only and cleared afterward. |

The full Chromium UI suite was not rerun for backend-only changes; older browser totals are historical. New API authorization and concurrency checks use the real disposable backend. Role/session creation was limited to synthetic local tests. No hosted migration/configuration change, hosted staff provisioning, operator-token creation, push or deployment was performed for this stage.

## Reproduce and continue

```powershell
npm run test:backend
npm run test:auth
pwsh -NoProfile -File scripts/verify-stage2-auth.ps1 -VerifyDatabasePolicies
pwsh -NoProfile -File scripts/verify-migrations.ps1 -BaseRef 70e02ce
npm run lint
npm run typecheck
npm run build:pages
npm run verify:pages
```

CI already invokes these Auth/policy/operator and migration gates. The new tests are included through the updated test scripts and automatic SQL discovery. A new hosted CI result is not claimed.

The next stage is 2.5's dedicated authorization acceptance review before feature integration. Keep real login disabled. A later hosted rollout must publish the reviewed commit, deploy migration **and matching API** to staging, verify the new permissions there, and then release production after protected approval. Unversioned reply/close clients intentionally fail closed after rollout; future real frontend integration must send a fresh version. Do not use a migration-only rollout as completed API integration.

The rationale and actual paths are recorded in `Decisions.md` and `FLOW.md`. The model follows [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security) and uses transactional locks as documented for [PostgreSQL explicit locking](https://www.postgresql.org/docs/17/explicit-locking.html). Installed Next.js static-export guidance was read before implementation.
