# Phase 2 protected staging release — 26 December 2026 UTC

**Current result: the approved staging release is complete and verified for the disabled-login foundation.** Protected run `51962465551`, attempt 2, succeeded at exact source `b154978`. Staging has both Phase 2 migrations, `api` version 2, and the matching unchanged `retention` version 1. Real login remains disabled. Production has not been deployed or dispatched.

## Exact release and protected CI evidence

- Approved source: `b154978e3ba9239496803285d5acb13a9207d759`, fast-forwarded from `e30217f` to GitHub `main` without force-pushing.
- [Main CI run 51962438098](https://github.com/missingo01/room-point/actions/runs/51962438098) passed.
- [Protected staging release 51962465551](https://github.com/missingo01/room-point/actions/runs/51962465551) checked out that exact SHA with `environment=staging`, `apply=true`, `migrations_only=false`, and `fail_backend_check=false`.
- All **12** CI jobs passed, including fresh/upgrade migrations, RLS, full disposable authorization acceptance, local API, browser, Pages boundaries, audit and secret scan. Deployment began only after CI succeeded.
- At 14:42:36–14:42:38 UTC the workflow applied `20261226042054_profiles_and_staff_memberships.sql` and `20261226125804_authorization_predicates.sql` to staging `ggoqxphkqmivoikxolgt`.
- The subsequent Edge deployment failed with HTTP `403`, `Missing required permission(s): edge_functions_read`. The old staging credential supported database migrations but not function management. The workflow failed rather than reporting a complete release.
- After the approved replacement staging credential was saved, only the failed deployment job was retried at the same source. Attempt 2 completed successfully at 15:05:53 UTC. Its migration push reported **Remote database is up to date**. `api` deployed at 15:05:50 UTC; `retention` reported **No change found**, correctly retaining version 1. All 12 CI checks are successful on the final run.

## Completed Edge Function and post-deployment verification

The GitHub staging environment secret update was independently confirmed at `2026-12-26T15:03:10Z`. The approved token remained staging-only. Secure storage was acknowledged on the Supabase token page, transient token strings were cleared and both temporary credential-setup tabs were closed. No token was printed or committed. The GitHub connector lacked Actions-write permission (`403 Resource not accessible by integration`), so the existing authenticated GitHub CLI retried the exact failed job; the protected workflow and tested source were unchanged.

| Staging function | Status / version | Provider bundle SHA-256 |
| --- | --- | --- |
| `api` | ACTIVE / 2 | `94ede3d5fc24c39f4ddcd94052c708372d637201b4b1308c6dac1d5fd420b89f` |
| `retention` | ACTIVE / 1, unchanged code | `599a453a5e47e9f636f81bb12f7fa16018d47edcc788590cd510ed4584fb0d6c` |

Both deployed function sources were downloaded read-only into a disposable directory and compared with repository source, which has no application/function/migration differences from `b154978`. All four comparisons matched exactly after CRLF/LF normalization:

| Source | Normalized source SHA-256 |
| --- | --- |
| `api/index.ts` | `309A9508D0F3345ECCCE6B47B5FA5244EA670F3F82E747C48052D3527EACB5C5` |
| `retention/index.ts` | `BC7EBC6454326AA361666048840A0962233A245F78978743259157BCBB33506D` |
| `_shared/authorization.ts` | `F859FA8345CE2C018D10B94453A77CAB8710F22FE7A68F143E82DE171D6349E2` |
| `_shared/validation.ts` | `56034B24A6C8F5AE18428A2E0DABADE316E7795385DB95201DB1636646C08621` |

The source-verification directory was removed after validating its absolute temp-root path. These source hashes differ in purpose from Supabase's bundled ESZIP hash; they are not claims of byte-identical vendored dependencies.

Fresh checks against the deployed API passed:

- Auth and Room Point API returned `200`; signup, email login and Google stayed disabled. The application still fixes `realLoginEnabled = false`.
- Public browse remained empty; staging CORS allowed `http://localhost:3001` and excluded the unlisted origin.
- All eight implemented private route patterns returned `401 AUTHENTICATION_REQUIRED` without data. Invalid, ambiguous and non-Bearer credentials returned `401 SESSION_EXPIRED`.
- Both existing synthetic draft slugs returned `404 LISTING_NOT_FOUND` from public detail lookup. A nonexistent media identifier returned `404 MEDIA_NOT_FOUND` through the deployed authorization RPC, without a signed URL. This confirms that RPC call succeeds; full private-media controls retain their separate pgTAP/disposable CI evidence.
- Anonymous direct calls to both service-only RPCs, `authorization_context` and `authorized_media_path`, were denied with SQL permission code `42501`.
- Existing CORS and retention-secret digests matched the protected operator copy. Retention returned `404` without its secret and `200` for an authorized staging-only execution. No secret was rotated.
- Both original synthetic drafts remain at version 1; the private bucket remains private, no reserved test identities remain and staff membership count remains zero.

The 141 hosted database assertions recorded below passed before the Edge retry. The retry applied no migrations, so these are retained policy results, not a falsely claimed second execution. Signed-in lifecycle cases remain the separate disposable CI evidence; hosted signed-in/browser E2E and real login activation are not claimed by these smoke tests.

## Verified pre-release database backup

The existing export script produced roles, schema and data exports, encrypted them with Windows CurrentUser DPAPI before writing, and verified decryption byte-for-byte. These files stay outside the repository:

`C:\Users\Asus\AppData\Local\RoomPoint\backups\staging\ggoqxphkqmivoikxolgt\20261226T143843977Z`

| Encrypted file | Bytes | SHA-256 of encrypted file |
| --- | ---: | --- |
| `roles.sql.dpapi` | 518 | `52E00E7F458212700E9CF03BDB1A7EB31F15BB4AB068F6ECEB844430DF9166E2` |
| `schema.sql.dpapi` | 44294 | `5985FBB5CBAFF043774EE0EC48C18E9DE0FAF3CB019FC7213F9663584025AB46` |
| `data.sql.dpapi` | 16326 | `90102D26AC7C39C525179DB27F9683E02F900AAA8A8497B6049F9ED3B6A9CDC6` |

This is the verified database export before the release, not a fresh restore rehearsal or a backup of Storage object bytes.

## Hosted database and pre-retry verification history

The following observations were recorded before the successful Edge retry. The completed post-deployment checks above supersede the old-function API qualification here.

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

## Credential checkpoint history — resolved at 15:03:10 UTC

The owner approved creating and storing a replacement 24-hour token named **Room Point staging Phase 2 CI**, scoped only to `ggoqxphkqmivoikxolgt`. The reviewed capabilities are Database and Edge Functions read/write, plus Project settings and Connection pooling read-only. No production-project, branch, Auth-config or secret-management permission is included. Automatic approval review rejected an optional branch-read scope; it was omitted before review and token creation.

The approved token was created and entered directly into the existing GitHub **staging** environment's `SUPABASE_ACCESS_TOKEN` field without printing it or writing it to repository files. GitHub then opened **Confirm access**, requiring the owner's passkey or existing second factor. At the initial checkpoint, saving was not yet confirmed: metadata still showed the prior update timestamp `2026-12-25T18:32:52Z`, and the two setup tabs were preserved. This historical blocker is now resolved by the verified 15:03:10 UTC save above.

The recovery followed the planned order: verify the saved secret timestamp, acknowledge storage and clear transient values, then retry only the failed staging job at the same tested source. The migration push was a no-op. No function was deployed directly from this workstation to bypass CI.

### Resumption check — 15:02 UTC

The owner reported completing GitHub access confirmation and requested a retry at `b154978`. The preserved page was refreshed and the same approved token was submitted again; GitHub reopened **Confirm access**. Independent API readback at 15:02 UTC still showed the old secret timestamp `2026-12-25T18:32:52Z`. At that point the credential save was unverified, so a retry with the known insufficient credential was not started. The run was then at attempt 1. The secret update subsequently completed at 15:03:10 UTC, enabling the successful attempt 2 recorded above.

At the 15:02 checkpoint, function metadata still reported both functions as ACTIVE version 1; this was not the matching Phase 2 API deployment. Application source retained `realLoginEnabled = false`, with no runtime/workflow/migration differences from the approved source. The exact managed browser was made visible so confirmation could finish in that session. No additional token or permission expansion was attempted during the resumption. The completed deployment supersedes this temporary state; production remains untouched.

## Production boundary and remaining acceptance

Post-staging read-only production queries still return only the four Phase 1 migrations through `20261225181556`. Both production functions remain at their prior version 1 baseline, with the original API bundle `e203714b44a26a0d94fb84a8c7f44de5aa27aae9717f20dd1f8d0fd87ab2a982` and retention bundle `599a453a5e47e9f636f81bb12f7fa16018d47edcc788590cd510ed4584fb0d6c`. Health, disabled login/signup, empty public browse, anonymous denial and production CORS passed read-only probes. Production still requires `missingo01` review and disallows administrative bypass; no production workflow was dispatched. The prior read-only Auth redirect verification remains recorded, without a fresh config change.

The requested protected staging deployment, source verification and disabled-login smoke acceptance are complete. Production rollout is pending explicit approval; it needs its own valid project-scoped deployment credential and verified production backup before applying the tested release. Hosted signed-in lifecycle/E2E, real frontend sessions and launch activation remain separate work and must not be inferred from this staging smoke acceptance.

The user explicitly requires approval before production. **Do not dispatch, approve or apply a production Phase 2 release until that approval arrives.** Do not approve the separate Pages publication as part of this backend staging request. Real Google login and frontend activation remain outside this release.
