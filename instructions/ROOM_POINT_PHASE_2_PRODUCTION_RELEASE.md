# Phase 2 protected production release — 26 December 2026 UTC

**Current status: approved; preflight and exact-source release controls prepared. Production application deployment has not started.** Real login remains disabled.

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

## Preflight observations

- Production project: `xlixjbcuvlpkdjdysqaw`; staging credentials must not be reused here.
- Independent read-only baseline: zero Auth users, listings or Storage objects; `listing-media` remains private.
- Production requires review by `missingo01`, permits owner self-review and disallows administrative bypass. The backend environment remains restricted to `main`.
- The existing production secret was last updated at `2026-12-26T03:26:17Z` for the Phase 1 migration release. A reviewed production-only database/function deployment credential must be ready before submitting the production deployment approval; the earlier staging token cannot authorize production.
- Real application login, public signup, email and Google must remain disabled throughout.

## Remaining release steps

Publish the source-pinning controls, dispatch protected CI from main with the full approved `source_sha`, prepare/store the minimum production-only deployment credential, confirm the passing source/CI and fresh backup, then approve the exact production job under the owner's explicit deployment authorization. Record migration/function readback, source comparisons, login-disable/CORS/access-denial checks and retention behavior before claiming completion. Do not approve Pages publication or activate real login as part of this release.
