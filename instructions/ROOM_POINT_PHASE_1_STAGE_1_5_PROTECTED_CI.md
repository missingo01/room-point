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
