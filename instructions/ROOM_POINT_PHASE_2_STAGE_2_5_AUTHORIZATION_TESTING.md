# Phase 2 Stage 2.5 — Authorization acceptance testing

**Current rollout status:** The protected staging release at `b154978` is complete: both Phase 2 migrations, 141 hosted policy assertions, matching Edge source verification and live disabled-login smoke checks passed. Production has not started and awaits approval. The [completed staging release handoff](ROOM_POINT_PHASE_2_STAGING_RELEASE.md) supersedes historical remote-state observations below; real login stays disabled.

Stage 2.5's nine documented acceptance requirements and its Auth/role/ownership/staff/RLS exit gate are complete for the approved local, disabled-login foundation. Results below were observed on 26 December 2026 UTC against parent commit `a92e512`. Real application and hosted login remain disabled. No hosted rollout or new feature writer is implied by this acceptance.

## Requirement-to-evidence matrix

| Plan requirement | Passing evidence and positive control |
| --- | --- |
| AUTHZ-01 — Anonymous private access rejected | Real HTTP requests to all eight implemented private route patterns returned `401` without data. Bodies were otherwise well formed. The same suite uses valid accounts successfully, and denied create attempts left no enquiry. |
| AUTHZ-02 — Student cannot read another student's enquiry | The participant receives the actual enquiry; a second valid student receives Edge `404` and an empty RLS Data API result for that same existing row. Wrong-student close attempts leave state/version unchanged. |
| AUTHZ-03 — Owner cannot edit another owner's listing | A guarded SQL transaction successfully changes the legitimate owner's draft and increments its version. A different owner, even with an active admin grant, receives `AUTHORIZATION_DENIED`; title/version stay unchanged. Real Data API draft reads also distinguish own from foreign rows. Raw updates remain denied. |
| AUTHZ-04 — Owner cannot approve their own listing | The actor is first proven to be an active admin. Their own valid pending revision remains non-reviewable to them through both capability and transaction guard. An independent active moderator can pass the guard for the same resource. |
| AUTHZ-05 — Moderator needs active membership | The SQL matrix includes active independent reviewers, no-grant metadata-only reviewer, revoked reviewer and suspended reviewer. Target/parent remain pending at version 1. Positive active reviewers pass; missing/inactive authority is denied inside the guard. |
| AUTHZ-06 — Admin cannot self-assign | A provider metadata edit actually succeeds and a new provider-issued token is obtained, yet canonical account/staff authority does not change. Canonical/legacy staff writes fail. A genuine active admin also cannot edit a grant or reach private operator functions. Operator self-attribution is explicitly rejected. |
| AUTHZ-07 — Revoked staff lose access | Before/after tests retain the same actor/resource/version inputs. Revocation changes only membership, not review state or versions, and the next guard call is denied. Real Edge tests retain the same JWT across `200 → 403`. |
| AUTHZ-08 — Direct requests do not depend on hidden buttons | Real HTTP and Data API requests run without any frontend/UI state. Forged owner/student/role fields do not confer authority. Browser regressions independently confirm inactive admin/account pages and zero real Auth requests from preview forms. |
| AUTHZ-09 — RLS restricts direct database access | Own-row reads succeed while foreign drafts/enquiries disappear through actual JWT-scoped Data API clients. Missing/suspended profiles lose access, and all required application tables have RLS enabled. Catalog checks verify private schema and server-only RPC restrictions; explicit grants also deny protected raw writes. |

Listing editing/publication/moderation feature APIs are intentionally not implemented yet. Their authorization guards are tested with guarded SQL transactions and positive controls. A `404` from an unsupported HTTP writer is counted only as evidence that no capability is exposed, not as a successful editing/publication workflow. Later feature RPCs must use the same guard and add acceptance for their actual writes.

## Changes made for acceptance

- Added `supabase/tests/005_authorization_acceptance.sql`, with 35 assertions including an eight-actor review matrix, observable guarded writes, non-self-review, revision/parent tokens and unchanged-resource revocation.
- Strengthened `004_authorization.sql` with a positive review control immediately before revocation. Its previous negative check also had a non-reviewable parent state, which could hide a broken membership check. The fixed test holds the unrelated conditions valid.
- Extended the live authorization suite with complete anonymous route coverage, draft RLS controls, successful-but-nonprivileged metadata edits, a genuine admin denial case and missing-profile denial. Rejected owner/student forgeries now have explicit no-mutation assertions.
- Added `npm run test:authorization` through `scripts/verify-stage2-authorization.ps1`. It runs backend and Auth/session units, then requires the full disposable policy/operator/Auth/Data API/Edge harness. The required marker is process scoped and restored afterward.
- Added a dependency-free test-environment guard and unit regression. When full acceptance is required, a missing backend workspace throws instead of silently skipping the Edge suite. The smaller Auth-only mode remains explicitly distinct.
- Updated the existing CI Auth job to invoke the required acceptance command without changing the job identity or protected release dependencies. Its workflow definition passed actionlint locally; a new hosted CI run is not claimed.

No application authorization rule, API implementation, dependency or migration changed. The production login gate is still the fixed `realLoginEnabled = false`. Synthetic email/password sessions and operator grants existed only inside the disposable local backend.

## Verified results

| Check | Observed result |
| --- | --- |
| `npm run test:authorization` | Passed the required full-backend entry point. No integration test was skipped. |
| Backend unit tests | 7 passed, including the required-workspace guard and the existing six protected-operator negative contexts. |
| Auth/session unit tests | 11 passed, including the disabled login/zero-provider-request checks. |
| Database policies | 141 pgTAP assertions passed across five files. These include 35 new acceptance assertions and the strengthened prior revocation check. |
| Real Auth/Data API/Edge | 34 lifecycle cases passed, reported as 37 tests including three parent suites, with zero failures/skips. Includes the real reply/close race, inactive/revoked actors and failed authorization resolver. |
| Operator rehearsal | Local grant/revoke/repeated-revoke, quote-safe reason and audit context checks passed. No hosted staff grant occurred. |
| Fresh schema / immutable history | The disposable backend applied all six existing migrations. History verification against `a92e512` passed at target `20261226125804`; no migration file changed. Upgrade rehearsals from Stage 2.4 were not represented as fresh Stage 2.5 runs. |
| Lint / normal Next build | Passed. |
| Chromium regressions | All 46 tests passed, including inactive admin pages, preview forms/callback with zero Auth calls and browser session/privacy checks. This is frontend/mock regression evidence; backend enforcement uses the separate real local API suite. |
| Static Pages / TypeScript | Passed. Ten required static routes, five boundary tests, 39 browser chunks and 291 exported files verified with no server-only modules or privileged credentials in Pages. Standalone TypeScript also passed. |
| Workflow syntax | Cached `rhysd/actionlint:1.7.12` passed for the updated workflow. |
| Hosted read-only probes | Staging and production Auth/API returned `200`; signup/email/Google stayed disabled. Public browse empty, protected anonymous denial and expected CORS passed. Keys stayed in process memory and were cleared. These are checks of the existing hosted baseline, not deployment of Phase 2 code. |

pgTAP fixtures roll back; API/operator fixtures are explicitly deleted. The disposable harness removes its synthetic identities, stops its containers and validates its temporary path before cleanup. Browser verification used an owned hidden local server and stopped only that process. No real account onboarding, hosted data mutation, operator-token creation, push or deployment was performed.

## Reproduce and continue

```powershell
npm run test:authorization
npm run lint
npm run typecheck
pwsh -NoProfile -File scripts/verify-migrations.ps1 -BaseRef a92e512 -HistoryOnly
npm run build
npm run test:e2e -- --workers=2
npm run build:pages
npm run verify:pages
```

PowerShell 7.4+, Node 24, Docker and repository dependencies are required. CI's Auth job runs the first command, while the existing lint/type/build/browser/Pages/migration jobs retain their separate gates. Add new protected route cases to the anonymous inventory and expand the role/resource matrix when later features expose writers.

The next planned work is Phase 3's listing/database domain. Keep real login disabled. The locally accepted Phase 2 baseline still needs a separately published protected staging rollout and approved production rollout before its hosted authorization can be claimed. Google configuration, real frontend sessions and the broader privacy/security launch gate remain separate launch work.

The testing approach follows [Supabase's RLS testing guidance](https://supabase.com/docs/guides/database/postgres/testing-row-level-security) and [OWASP authorization testing guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Testing_Automation.html). This handoff records the completed project acceptance gate and its execution scope.

## Fresh re-verification and release status — 26 December 2026 UTC

Phase 2 is **not production complete**. This follow-up independently checked local commit `5545ca52edec538b66907a00aa8eb68f14358dac` after the reported Docker permission denial. The complete `npm run test:authorization` was rerun with authorized Docker access, not just its unit portion:

| Fresh check | Observed result |
| --- | --- |
| Backend / Auth-session units | 7 / 11 passed. The real-login-disabled facade still makes zero provider requests. |
| Disposable database | All six migrations applied; all 141 pgTAP assertions across five files passed. |
| Operator and lifecycle acceptance | Grant/revoke/repeat/quoting/audit rehearsal passed. All 34 real Auth/Data API/Edge cases passed (37 reported tests including parent suites), with zero failures/skips. |
| Cleanup | The disposable `rp-auth-8c00e99a6b` containers were stopped; the harness completed its fixture/workspace cleanup. |
| Migration history | `verify-migrations.ps1 -BaseRef origin/main -HistoryOnly` passed against `e30217f`, target `20261226125804`. This is not a new upgrade rehearsal. |
| GitHub publication | Read-only GitHub API returned `main = e30217f16d46f1b8209d71ab5d0bf35fd597cb09`. The five Phase 2 implementation commits through `5545ca5` are still local. No new hosted CI run is claimed. |
| Hosted migration readback | Explicit read-only queries in staging `ggoqxphkqmivoikxolgt` and production `xlixjbcuvlpkdjdysqaw` each returned only `20261223000000`, `20261224000000`, `20261225000000`, `20261225181556`. Neither Phase 2 migration is deployed. |
| Hosted baseline health | Both projects returned Auth/API `200`, disabled signup/email/Google, empty public browse, anonymous private-route denial and expected CORS. Publishable verification keys stayed in process memory and were restored/cleared afterward. This verifies Phase 1, not hosted Phase 2. |
| Release protections | Staging and production deployment policies allow `main` only. Production requires `missingo01` approval, permits owner self-review and disallows administrative bypass. The branch API separately reports `main` itself as unprotected; environment/release gates must not be described as a required-check branch rule. |

No application code, migration, login setting, hosted fixture, secret, OAuth configuration, workflow run or hosted function changed during this follow-up. Browser/build results earlier in this handoff were not rerun or relabeled as fresh. Hosted Auth redirect configuration was not independently read back in this follow-up and remains part of release verification.

Remaining foundation release work is to publish/review the five local Phase 2 commits; refresh and verify environment-specific backups/credentials; apply both pending migrations and matching Edge functions through protected CI to staging; verify hosted redirects and synthetic authorization/privacy/API behavior; then request approval for the exact tested production release and repeat readback. Production approval from the prior Phase 1 release does not describe approval of a new Phase 2 release.

Real login remains disabled under the owner's standing instruction. Google activation, real frontend profile/staff/session integration, future listing/revision writers and the broader launch security/privacy review remain separate work. Local acceptance, hosted rollout and activation must retain distinct status until each is verified.
