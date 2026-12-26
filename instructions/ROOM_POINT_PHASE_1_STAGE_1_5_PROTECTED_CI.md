# Room Point Phase 1 Stage 1.5 protected CI

Stage 1.5 is complete. GitHub Actions runs the frontend, backend, and security checks for Room Point. Real sign-in and public signup remain disabled. The public site builds in mock mode.

## Checks and release gates

| Workflow | Gate and target |
|---|---|
| [Room Point CI](../.github/workflows/ci.yml) | Separate lint, type-check, production build, Pages build, backend unit, migration, RLS, API integration, browser, dependency audit, and secret scan jobs. Test databases and API fixtures stay on local runners. |
| [Deploy GitHub Pages](../.github/workflows/deploy-pages.yml) | A successful push CI run from this repository's `main` is required. The build checks out that run's exact SHA, verifies the required routes, module boundary, and export environment, then uploads the checked artifact. The `github-pages` deployment job runs only after the build passes and the owner approves. |
| [Deploy Supabase backend](../.github/workflows/deploy-backend.yml) | A manual main-branch dispatch runs the reusable CI workflow at the same commit. Deployment requires a successful result and the selected GitHub environment. The production job waits for the owner. A failed check skips deployment. |

The [migration runbook](../docs/runbooks/migrations.md) describes the order of hosted migrations and function deploys. The operator script requires the release workflow, an exact environment/project pair, a successful CI result, and the selected environment's token. The repository owner is the sole reviewer and can approve their own deployment. The live GitHub main-only environment rules disable administrative bypass. [GitHub deployment protection](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)

## Rehearsal and release

Use **Deploy Supabase backend** from `main`. Leave **Apply migrations and deploy** unchecked for an approval rehearsal. In this mode the only step after review is an acknowledgement. Enable **Intentionally fail the backend check** in a rehearsal to produce a failed CI result and verify the deployment is skipped.

```sh
gh workflow run deploy-backend.yml --ref main -f environment=production -f apply=false
gh workflow run deploy-backend.yml --ref main -f environment=staging -f apply=false -f fail_backend_check=true
```

A future applied release needs a deployment token scoped to the selected environment in `SUPABASE_ACCESS_TOKEN`. Set `SUPABASE_DB_PASSWORD` in the same environment only when required by the migration connection. GitHub's production reviewer gate protects those credentials. The standard test workflows need neither credential.

## Verification record — 25 December 2026

- The dependency audit found zero vulnerabilities. The pinned redacted Gitleaks scan found no leaks in the source.
- The local browser suite passed all 43 tests. The normal build and mock Pages export passed. Removing a required route from the export made the same verification step used before upload exit with failure.
- The disposable Supabase suite passed 9 pgTAP assertions and 5 API integration tests. The hosted probe separately checks project-specific CORS because the disposable gateway handles its own preflight.
- GitHub reports `main` restrictions for `github-pages`, `staging`, and `production`. The owner is the required reviewer for `github-pages` and `production`, and neither environment permits administrative bypass.
- Hosted read-only checks verified the Room Point API and Auth gateway in staging and production and confirmed email, Google, and public signup are disabled.
- An initial [Pages approval rehearsal](https://github.com/missingo01/room-point/actions/runs/51821586834) reached the approval queue and was canceled before publication.
- The first [main CI run](https://github.com/missingo01/room-point/actions/runs/51822069478) passed 10 checks and failed while removing Supabase's hidden temp files on Ubuntu. The [Pages workflow](https://github.com/missingo01/room-point/actions/runs/51822262034) skipped both build and deploy. The cleanup now removes hidden files within the verified disposable path.
- All 11 jobs passed on the corrected [main CI run for `3998509`](https://github.com/missingo01/room-point/actions/runs/51822401042). Its [Pages artifact](https://github.com/missingo01/room-point/actions/runs/51822575466) passed verification for the same commit. GitHub listed the owner as the required reviewer for the waiting deployment.
- All 11 checks passed in the [production approval rehearsal](https://github.com/missingo01/room-point/actions/runs/51822429849). GitHub reported a pending `production` deployment for `missingo01`. The rehearsal was canceled before any deployment step ran. The production environment had zero deployment secrets at verification.
- The [failed backend rehearsal](https://github.com/missingo01/room-point/actions/runs/51822430368) on the same commit passed 10 checks, failed only the deliberately injected backend unit step, and recorded the deployment job as skipped.

## Fresh Phase 1 re-verification — 25 December 2026

The workstation was on `ce4858a` before the local verification update. Docker and the standard local Supabase instance were already running. Local Auth and the Room Point API each returned HTTP `200`. The local database held both reserved synthetic drafts and no published listings. All five `npm run test:api` cases passed with the local disposable anon key supplied as `apikey` for the test process.

The full `scripts/verify-migrations.ps1` run passed on Postgres `17.12`. A fresh disposable database applied all three migrations through `20261225000000`. Separate upgrade rehearsals starting from `20261224000000` and `20261223000000` preserved the synthetic owner, PG, and shop. Repeating migrations applied zero files in both upgrades. Each temporary database was stopped and removed.

With their own publishable keys supplied to the verification process, staging and production each returned HTTP `200` for Auth and the Room Point API. Both passed the empty public browse, anonymous denial, and environment-specific CORS checks. Public signup, email sign-in, and Google sign-in stayed disabled. The hosted checks were read-only.

To repeat the local API checks, capture `supabase status --output-format json` in the shell and set `ROOM_POINT_LOCAL_HEALTH_KEY` to its `ANON_KEY` for the verifier and test process. Run `scripts/verify-stage1-environments.ps1 -Mode local` and `npm run test:api`, then clear the variable. The [environment handoff](ROOM_POINT_PHASE_1_STAGE_1_1_ENVIRONMENTS.md) lists the process variables for the hosted checks.

## Migration integrity and lint follow-up

- `20261223000000_room_point_initial_schema.sql` matches the exact Git blob from Phase 0 commit `ad1e81b`. The append-only verifier passes against both that commit and the current hosted baseline on `origin/main`. Its one restoration rule accepts only the previously amended blob as a base and requires the original locked blob as the result.
- `20261225181556_reconcile_storage_owner_policies.sql` updates the insert, read, and delete policies for the private `listing-media` bucket. The provider's Storage owner column is text. Fresh local and CI stacks stage a temporary compatibility copy of the initial file, preserving the three casts used for the already deployed baseline. Repository SQL stays locked.
- Local fresh and upgrade checks reached `20261225181556`. The two upgrade baselines were `20261223000000` and `20261225000000`. Both preserved synthetic records and applied nothing on repeat. The local suite passed 14 pgTAP assertions, including five Storage ownership checks, and all five API checks.
- Strict `public` lint passed with warnings treated as failures. The all-schema error `42883` also reproduced on a freshly bootstrapped provider-only database with no Room Point migrations. The Supabase-owned `extensions.apply_pg_net_grants` references missing `extensions.grant_pg_net_api_access`. The optional `pg_net` extension is absent on the local stack. Application lint and Storage policy tests run as separate checks, and provider SQL stays under Supabase management.
- The full read-only hosted verifier passed in both environments, with Auth/API HTTP `200`, disabled signup and sign-in, empty public browse, anonymous denial, and the correct CORS restrictions. Before the release below, both hosted ledgers contained three baseline versions through `20261225000000`.

## Protected Storage migration release — 25–26 December 2026 UTC

Commit `e5c8833` was pushed to `main`. The release ran at `c647b95`, which adds a database-only option to the protected workflow. That option applies migrations with Vault updates skipped and exits before Edge Function deployment.

- **Staging applied and verified.** The [staging release](https://github.com/missingo01/room-point/actions/runs/51829985177) passed all 11 CI jobs and applied `20261225181556` at 18:36 UTC. The encrypted pre-release backup in the staging backup directory under `20261225T182823798Z` passed decryption verification.
- **Staging readback.** The ledger contains all four expected migrations, the media bucket is private, and all three authenticated owner policies and both synthetic drafts are present. Auth and API returned HTTP `200`. The protected route denied anonymous access, CORS passed, and signup, email, and Google login remained disabled.
- **Production gate.** GitHub limits the production environment to `main`, requires approval from `missingo01`, and disables administrative bypass. Staging used its own project-scoped, 24-hour environment credential.
- **Production backup.** The refreshed encrypted export in the production backup directory under `20261226T032914840Z` passed decryption verification. Its encrypted schema checksum is `42305514974A5BAF316D94E40DBE2EA680B88F79CE76A690647D0C13CD13D670`. An earlier verified production export is recorded under `20261225T183713192Z`.
- **Production approved and applied.** The [production release](https://github.com/missingo01/room-point/actions/runs/51890357564) passed all 11 CI jobs at `c647b95` and waited for owner review. After explicit owner approval in chat, GitHub recorded approval by `missingo01`. The deploy job applied `20261225181556` at 03:31 UTC on 26 December and completed successfully.
- **Final hosted verification.** Independent read-only queries found the four expected versions through `20261225181556`, a private media bucket, and three authenticated owner policies in both projects. Staging retained both synthetic drafts. Production had zero Auth users, listings, or Storage objects. Both projects passed the full health verifier with Auth/API HTTP `200`, empty public browse, anonymous denial, correct CORS behavior, and disabled public signup, email, and Google login.
- **Credential lifetime.** Staging and production each have their own Supabase token in the corresponding GitHub environment secret. Each token is scoped to one project and expires 24 hours after creation. Future releases need a valid credential at execution time.
