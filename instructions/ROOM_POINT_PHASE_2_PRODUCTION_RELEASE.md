# Phase 2 protected production release — 26 December 2026 UTC

**Current status: production CI passed; deployment is waiting at its protected gate while GitHub account confirmation is required to save the approved production credential. Production application deployment has not started.** Real login remains disabled.

## Approved source and deployment controls

The owner explicitly approved production deployment of Phase 2 at `b154978e3ba9239496803285d5acb13a9207d759`. [Staging run 51962465551](https://github.com/missingo01/room-point/actions/runs/51962465551), attempt 2, already succeeded at that source, with matching downloaded function/helper sources and disabled-login smoke acceptance. The [staging handoff](ROOM_POINT_PHASE_2_STAGING_RELEASE.md) retains its full evidence.

Main has documentation descendants after the approved source. The backend workflow now supports a full `source_sha` input, resolved to a commit already in the main workflow's history. Tags, abbreviated/malformed SHAs and unrelated commits are rejected. All 12 reusable CI jobs and the deployment checkout receive the resolved SHA. The deploy step verifies checkout equality before provider access. The workflow still runs only from `main`, keeps read-only repository permission, retains all failed-CI release gates and enters the unchanged protected production environment.

The resolver was checked with an isolated Git graph: default/current/ancestor commits pass, while unmerged commits, a tag object, missing commits, branch names, short SHAs and shell-like input fail. The test repository is removed only after validating its absolute temp path. Local lint, all-workflow actionlint and the actual `b154978` ancestor resolution passed. No application, Edge Function or migration source changed for this release preparation.

## Fresh verified pre-release database export

The three exports were encrypted with Windows CurrentUser DPAPI before writing and verified by decrypting and comparing the original bytes. Files are outside the repository at:

`C:\Users\Asus\AppData\Local\RoomPoint\backups\production\xlixjbcuvlpkdjdysqaw\20261226T151403022Z`

| Encrypted file | Bytes | Encrypted SHA-256 |
| --- | ---: | --- |
| `roles.sql.dpapi` | 518 | `9F13667C5B4D22F7D2E6AD96D692630EC85EBD99BCB14BF9C91E1D4C42D25527` |
| `schema.sql.dpapi` | 44294 | `9061291BD9173BCF174BE2A165CEDFD6E99524B42177D900263285AB35087310` |
| `data.sql.dpapi` | 15190 | `48CF0DA561AF3A8BB38DB9475D828C9C18A767BE63C0001C0D730A953A90FBF6` |

This proves the current encrypted database exports decrypt to the exported bytes. It is not a new restore rehearsal, provider-secret backup or backup of Storage object bytes.

The backup was refreshed after the review interruption at `20261226T180312157Z`, in the same production backup directory with that final timestamp component. All three exports again passed decryption comparison. This is the latest verified pre-release set:

| Encrypted file | Bytes | Encrypted SHA-256 |
| --- | ---: | --- |
| `roles.sql.dpapi` | 518 | `23EF3D2EF3A06DF40A8CEE07E40396B4191FB6D0228D66BAB2D4C9B6B0D131BF` |
| `schema.sql.dpapi` | 44294 | `49E59608E9A57EF78E1FCB5EAF5C98943A3B1E1E40722E87094FF7DBEF13DBDC` |
| `data.sql.dpapi` | 15190 | `EDB30E394DA4B6EEA3FC5D3FCCDB976FDE2C2DAD054B38CE6DF220A40DF92512` |

## Preflight observations

- Production project: `xlixjbcuvlpkdjdysqaw`; staging credentials must not be reused here.
- Independent read-only baseline: zero Auth users, listings or Storage objects; `listing-media` remains private.
- Production requires review by `missingo01`, permits owner self-review and disallows administrative bypass. The backend environment remains restricted to `main`.
- The existing production secret was last updated at `2026-12-26T03:26:17Z` for the Phase 1 migration release. A reviewed production-only database/function deployment credential must be ready before submitting the production deployment approval; the earlier staging token cannot authorize production.
- Real application login, public signup, email and Google must remain disabled throughout.

## Remaining release steps

Source-pinning controls are published and the protected run's resolver/CI passed. Complete the current GitHub authentication checkpoint, verify the approved production credential is actually saved, then approve the exact production job under the owner's existing deployment authorization. Record migration/function readback, source comparisons, login-disable/CORS/access-denial checks and retention behavior before claiming completion. Do not approve Pages publication or activate real login as part of this release.

## Live release checkpoint — 18:03 UTC

- Workflow controls are published at `2d11c1e86aa0811cbe4381086048dd990c482878`. [Production run 51967041290](https://github.com/missingo01/room-point/actions/runs/51967041290) uses that workflow commit with approved payload `b154978e3ba9239496803285d5acb13a9207d759`.
- The resolver and all 12 CI jobs passed. Actual checkout logs independently show the CI input/ref and checked-out commit are `b154978`; the workflow HEAD and application payload are deliberately recorded separately.
- The `deploy` job is waiting for environment `production`, ID `31977456591`, with owner approval available. It has not been approved or executed because the required replacement environment credential is not yet confirmed saved.
- The owner approved a 24-hour token named **Room Point production Phase 2 CI**, scoped only to `xlixjbcuvlpkdjdysqaw`, with Database/Edge Functions read-write and Project settings/Connection pooling read-only. No staging, branch, Auth-config or secret-management capability is included.
- An initial automatic approval-review service failure reported depleted workspace credits and executed no action. After the owner's continuation instruction, the normal review path became available and the already-approved token was created without bypassing review. The temporary service-credit issue is resolved.
- The token was entered directly into GitHub's production `SUPABASE_ACCESS_TOKEN` editor without printing it or committing it. GitHub requires **Confirm access** with the owner's passkey or existing second factor before saving. Read-only metadata still reports the old timestamp `2026-12-26T03:26:17Z`. Both live setup tabs are preserved, and the exact GitHub browser is visible for the necessary manual authentication.
- Fresh read-only production inspection at 18:03 UTC confirms zero Auth users, listings and Storage objects, with the migration ledger still at `20261225181556`. No Phase 2 migration has been applied and real login remains disabled.

Complete authentication in the preserved GitHub production tab, verify the secret timestamp actually changes, acknowledge secure storage and clear transient token values. Then submit the existing production environment approval under the owner's already-recorded deployment authorization. Do not create another token or request approval for the same scope unless the retained token expires or its permissions/destination change.

### Resumption — 27 December 2026 UTC

At 02:54 UTC the owner again reported confirming GitHub access and asked to finish production and Phase 3. The saved-secret metadata still showed `2026-12-26T03:26:17Z`; run `51967041290` remained waiting at the production gate with the resolver and 12 CI checks successful. The retained, already-approved token was recovered from its preserved display page without printing it; no new token or permission was created.

Refreshing and resubmitting the production secret still reopened GitHub **Confirm access**. The passkey flow had been waiting for browser interaction rather than completing the secret save. The offered **Use your authenticator app** method was selected, and the exact managed browser now shows **Enter the verification code** and **Verify**. The owner must enter the current GitHub authenticator code directly in that field and submit Verify; codes must not be pasted into chat. This is account authentication, not another deployment/token approval. Both prior approvals persist. The required owner authentication remains the blocker to completing the ordered Phase 2 → Phase 3 work; neither phase is relabeled complete.

## Authorized continuation through Phase 3

The owner has also requested completing Phase 2 first, then all of Phase 3, with real login remaining disabled. Phase 3 has been read from the backend development plan but is not implemented or marked complete at this checkpoint. Its required work is Stages 3.1–3.5: durable listing/revision/photo/location schema; canonical lifecycle states and transitions; database/application invariants; an explicit approved public projection with no anonymous listings-table exposure; and indexes verified with representative synthetic query plans. Its exit gate requires fresh/upgrade migrations, invariant/lifecycle acceptance and proof that public projection excludes drafts and private fields. Keep the order explicit; do not label the later phase complete while production Phase 2 is still waiting for this authentication step.

## Completed release — 27 December 2026, 03:23 UTC

The preceding authentication checkpoints are historical and superseded. GitHub confirmed saving the approved production-only credential at **03:19:18Z**. Protected production run [51967041290](https://github.com/missingo01/room-point/actions/runs/51967041290) completed successfully at **03:23:10Z**, after owner-authorized approval. Workflow controls were `2d11c1e86aa0811cbe4381086048dd990c482878`; the resolver, all 12 CI checks and deploy job used application payload **b154978e3ba9239496803285d5acb13a9207d759**.

Verified independently after deployment:

- Production migration ledger contains all six versions through `20261226125804`, including profiles/staff and authorization predicates.
- API ACTIVE v2, retention ACTIVE v1. Provider bundle hashes match staging: API `94ede3d5fc24c39f4ddcd94052c708372d637201b4b1308c6dac1d5fd420b89f`; retention `599a453a5e47e9f636f81bb12f7fa16018d47edcc788590cd510ed4584fb0d6c`.
- Auth and Room Point API health return 200; public listings remain empty. All eight tested anonymous private routes return 401; both server-only authorization RPCs reject direct anonymous access. Production CORS is `https://missingo01.github.io`.
- Retention secret/CORS digests match protected environment storage. Unsigned retention request returns 404; authorized smoke request returns 200.
- Read-only database counts: zero Auth users, listings, Storage objects and staff memberships; media bucket remains private. Real login, signup, email and Google remain disabled.
- Fresh predeployment roles/schema/data export at local protected backup directory suffix `production/xlixjbcuvlpkdjdysqaw/20261227T032018742Z` passed encrypted-file/decryption comparison. SHA-256 values: roles `590B9E2AD81E3175EAF96750BA3DB372BDAC60BFFA801289B51A1A6812A6B51B`; schema `E9C1E59CB0A295393CAD55A37FF258D036348722A16C488A5B638479F844E7C6`; data `1741F1A96CC371D71ECBC1E4A30C9D365B7FBB73DF751216B9E889C6431EDE1F`. DPAPI CurrentUser encryption; this verifies exports, not a fresh restore or Storage-byte backup.

Phase 2 is complete as a deployed **disabled-login foundation** in both hosted environments. This is not real-user authentication activation or launch approval. The previously recorded 141 staging policy assertions and full disposable local acceptance remain scoped to their recorded run. Phase 3 now proceeds separately; its acceptance must be recorded from new tests.

## Subsequent Phase 3 completion

The ordered continuation is complete: Phase 3 payload `e3a5a22` passed protected staging and owner-approved production run `52054051127`, completed at `2026-12-27T04:21:18Z`. Independent production readback, lint, source/privacy/health and retention checks passed with real login disabled. The [Phase 3 handoff](ROOM_POINT_PHASE_3_LISTING_DOMAIN.md) is the current domain/release acceptance record; the older authentication and approval checkpoints above are historical, not current blockers.
