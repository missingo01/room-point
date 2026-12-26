# Phase 2 protected staging release — 26 December 2026 UTC

**Current result: partially applied; Edge Function deployment awaits GitHub account confirmation.** The approved commit is published and both Phase 2 database migrations are deployed and policy-tested in staging. The matching `api` and `retention` deployment is not complete. Real login remains disabled. Production has not been deployed or dispatched.

## Exact release and protected CI evidence

- Approved source: `b154978e3ba9239496803285d5acb13a9207d759`, fast-forwarded from `e30217f` to GitHub `main` without force-pushing.
- [Main CI run 51962438098](https://github.com/missingo01/room-point/actions/runs/51962438098) passed.
- [Protected staging release 51962465551](https://github.com/missingo01/room-point/actions/runs/51962465551) checked out that exact SHA with `environment=staging`, `apply=true`, `migrations_only=false`, and `fail_backend_check=false`.
- All **12** CI jobs passed, including fresh/upgrade migrations, RLS, full disposable authorization acceptance, local API, browser, Pages boundaries, audit and secret scan. Deployment began only after CI succeeded.
- At 14:42:36–14:42:38 UTC the workflow applied `20261226042054_profiles_and_staff_memberships.sql` and `20261226125804_authorization_predicates.sql` to staging `ggoqxphkqmivoikxolgt`.
- The subsequent Edge deployment failed with HTTP `403`, `Missing required permission(s): edge_functions_read`. The old staging credential supported database migrations but not function management. The workflow failed rather than reporting a complete release.

## Verified pre-release database backup

The existing export script produced roles, schema and data exports, encrypted them with Windows CurrentUser DPAPI before writing, and verified decryption byte-for-byte. These files stay outside the repository:

`C:\Users\Asus\AppData\Local\RoomPoint\backups\staging\ggoqxphkqmivoikxolgt\20261226T143843977Z`

| Encrypted file | Bytes | SHA-256 of encrypted file |
| --- | ---: | --- |
| `roles.sql.dpapi` | 518 | `52E00E7F458212700E9CF03BDB1A7EB31F15BB4AB068F6ECEB844430DF9166E2` |
| `schema.sql.dpapi` | 44294 | `5985FBB5CBAFF043774EE0EC48C18E9DE0FAF3CB019FC7213F9663584025AB46` |
| `data.sql.dpapi` | 16326 | `90102D26AC7C39C525179DB27F9683E02F900AAA8A8497B6049F9ED3B6A9CDC6` |

This is the verified database export before the release, not a fresh restore rehearsal or a backup of Storage object bytes.

## Hosted staging verification completed

| Check | Observed result |
| --- | --- |
| Migration ledger | All six expected versions through `20261226125804` present. No deployed migration file was edited. |
| Hosted authorization/RLS assertions | All **141** assertions passed across five files, against staging's actual migrated database. |
| Test cleanup | Zero reserved test Auth users remain across `e115%`, `e116%`, `e123%`, `e124%`, `e125%`. The original two synthetic drafts remain at version 1; no staff membership was provisioned. |
| Private data boundary | The `listing-media` bucket remains private. Profiles, memberships, listings, revisions and enquiries have RLS enabled; the broader role/resource assertions passed in pgTAP. |
| Auth/API health | Both returned HTTP `200`. These API probes still target the old Edge deployment; they are not evidence of the matching Phase 2 function source. |
| Login and signup | Hosted signup, email and Google remain disabled. The application source still fixes `realLoginEnabled = false`. No real sign-in was enabled for testing. |
| Public browse / CORS | Public browse remains empty. The staging origin `http://localhost:3001` is allowed; an unlisted origin is excluded. |
| Anonymous private routes | All eight implemented private route patterns returned `401 AUTHENTICATION_REQUIRED` without data. A first serial attempt hit a 20-second transport timeout; the complete bounded retry passed. These checks do not prove a signed-in user's deployed Phase 2 API behavior. |
| Retention exposure | A request without the retention secret returned `404`; no privileged retention execution was claimed. |
| Auth redirects | Read-only configuration pull with `--dry-run` confirmed staging site URL `http://localhost:3001` and exact `/auth/callback` and `/reset-password` redirects. No Auth configuration was written. |

### Hosted pgTAP connection-role adaptation

The first unmodified hosted `supabase test db` run failed before assertions: its temporary `cli_login_postgres` role has no inherited `USAGE` on `extensions`, so `plan()`/`no_plan()` were not visible. A rollback-only diagnostic confirmed pgTAP 1.3.3 is in `extensions`; this was a test connection-role issue.

The successful run copied the five committed test files into a uniquely named temporary directory. In the copies only, setup enters `SET LOCAL ROLE postgres` immediately after `BEGIN`, and each owner-context `RESET ROLE` becomes `SET LOCAL ROLE postgres`. Explicit `anon` and `authenticated` sections, JWT claims, predicates and all 141 assertions remain unchanged. Each file rolls back. The temporary directory is removed only after verifying its absolute path remains under the expected temp root. No schema grants, provider extensions, repository tests or application policies were changed to make the tests pass.

## Credential checkpoint — not yet saved to GitHub

The owner approved creating and storing a replacement 24-hour token named **Room Point staging Phase 2 CI**, scoped only to `ggoqxphkqmivoikxolgt`. The reviewed capabilities are Database and Edge Functions read/write, plus Project settings and Connection pooling read-only. No production-project, branch, Auth-config or secret-management permission is included. Automatic approval review rejected an optional branch-read scope; it was omitted before review and token creation.

The approved token was created and entered directly into the existing GitHub **staging** environment's `SUPABASE_ACCESS_TOKEN` field without printing it or writing it to repository files. GitHub then opened **Confirm access**, requiring the owner's passkey or existing second factor. Saving is **not yet confirmed**: readback still reports the prior secret update timestamp `2026-12-25T18:32:52Z`. The token-display and GitHub confirmation tabs are preserved for continuation. Token values must remain out of chat and handoff files.

After the owner completes GitHub's authentication checkpoint, verify the environment secret's new timestamp, acknowledge secure storage on the Supabase token page, and clear transient token values. Retry only the failed staging deployment job of run `51962465551` at the same tested source. Its migration push should be a no-op; deployment must still run through the protected workflow. Do not deploy functions directly from this workstation to bypass CI.

### Resumption check — 15:02 UTC

The owner reported completing GitHub access confirmation and requested a retry at `b154978`. The preserved page was refreshed and the same approved token was submitted again; GitHub reopened **Confirm access**. Independent API readback at 15:02 UTC still showed the old secret timestamp `2026-12-25T18:32:52Z`. The credential save therefore remains unverified, and retrying with that known insufficient credential was not started. Run `51962465551` remains at attempt 1, with its successful 12 CI checks and failed deploy job.

Fresh function metadata still reports `api` and `retention` as ACTIVE version 1 with the original hashes above; these are not the matching Phase 2 deployment. Application source still has `realLoginEnabled = false`, and no application, workflow or migration file differs from the approved source. No new token or permission expansion was attempted. The exact managed browser is now explicitly visible; account confirmation must finish in that preserved GitHub tab/session before the secret can be saved. Production remains untouched.

## Production boundary and remaining acceptance

Independent read-only production queries still return only the four Phase 1 migrations through `20261225181556`. Both production functions remain at their prior version 1 baseline. Production's main-only environment restriction, required owner review and disabled administrative bypass remain in place. Read-only Auth config verification confirmed `https://missingo01.github.io/room-point` with exact `/auth/callback` and `/reset-password` redirects.

Remaining staging work is the successful protected Edge deployment; function metadata/source verification against `b154978`; post-deployment health, login-disable, CORS and authorization smoke checks; and recording the completed release. Hosted signed-in lifecycle/E2E and production activation must not be inferred from the current anonymous smoke tests or local disposable CI evidence.

The user explicitly requires approval before production. **Do not dispatch, approve or apply a production Phase 2 release until that approval arrives.** Do not approve the separate Pages publication as part of this backend staging request. Real Google login and frontend activation remain outside this release.
