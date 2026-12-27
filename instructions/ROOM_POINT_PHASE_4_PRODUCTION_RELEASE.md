# Phase 4 protected production release

Status: **production Phase 4 backend deployment and verification complete**, 27 December 2026 UTC. Protected run [52116998321](https://github.com/missingo01/room-point/actions/runs/52116998321) succeeded with exact approved payload `e50f65bda858e4d3e434ddac8495b402f1989d27`. Real login/signup/email/Google and uploads remain disabled. Default Pages remains mock; this is not real-user launch or authenticated frontend activation.

Approved payload: `e50f65bda858e4d3e434ddac8495b402f1989d27`. Protected production run: [52116998321](https://github.com/missingo01/room-point/actions/runs/52116998321). The owner explicitly approved this Phase 4 production promotion, keeping real login and uploads disabled. Pages/API-mode activation, real onboarding and full authenticated frontend workflows are outside this release.

## Preflight evidence

- Exact source is on main and previously passed staging acceptance. Production workflow resolved that full SHA, reran all fourteen CI checks and verified deployment checkout equality. Resolver, fourteen checks and deployment all passed. Workflow controls came from documentation HEAD `a897eea`; the actual deployed checkout was the approved `e50f65b`.
- Production environment ID `31977456591` requires owner review, permits the owner's review of their own release and is restricted to the `main` branch. No bypass or protection change is used.
- Read-only production baseline: seven migrations through `20261227040000`, no Phase 4 schema, private `listing-media`, zero users/listings/enquiries/reports/staff/objects. Auth and API health returned 200; signup disabled, email/Google false.
- Existing production deployment token remains in the protected production environment. The existing Windows-DPAPI retention credential matched the remote function-secret digest and was stored directly via stdin as protected GitHub `RETENTION_CRON_SECRET` at `2026-12-27T13:41:01Z`. It was not regenerated, rotated or printed. Production CORS digest still matches `https://missingo01.github.io`. Initial digest comparison differed only in hexadecimal case; byte-equivalent digests were verified before storage.

## Fresh pre-release backup

Directory: `%LOCALAPPDATA%/RoomPoint/backups/production/xlixjbcuvlpkdjdysqaw/20261227T133953379Z`.

| Encrypted file | Bytes | Encrypted SHA-256 |
| --- | ---: | --- |
| `roles.sql.dpapi` | 518 | `5B749057EFF3335FA4D4D227592C5D87C92B2372DA18D42BE3EFEA396C4D5240` |
| `schema.sql.dpapi` | 109862 | `D99D200821A8B146F1C1A9A4F6D7745A4A74E8BBAEBFBF35493481448CAF42ED` |
| `data.sql.dpapi` | 15606 | `B8D6F7519D7D457FC2A890367B32041428D0CA0D51A2403888C7D882D7D560EB` |

All three exports were encrypted before filesystem write, decrypted in memory and compared with their original exported bytes. Independent readback verified SQL structure, roles, Phase 3 listing/transition schema without Phase 4 tables, and city/locality COPY data. The dump begins with SET and uses quoted/IF NOT EXISTS statements; strict initial inspection was corrected to recognize that legitimate SQL form. No export SQL, credential or customer data was printed.

These are Windows-account-bound encrypted database exports; provider secrets and Storage object bytes require separate recovery handling. Production had zero Storage objects. The data dump warns about the listing/revision circular foreign keys; a full recovery rehearsal remains a launch task, and none is claimed here.

## Completed protected deployment

- Required production review is recorded as **approved by `missingo01`**, deployment ID `8881986050`. No bypass or protection change was used. Deployment logged the exact full approved SHA before provider access.
- Forward migrations `20261227070000`, `20261227070100` and `20261227080000` applied successfully at 16:40 UTC. Production now has all ten ledger entries through `20261227080000`; no historical migration was edited.
- Production functions are **ACTIVE API v4, retention v2 and media-processor v1**. Per-project version numbers differ from staging; independently downloaded executable source/WASM matches the accepted checkout, so no version-alignment redeployment is needed.
- Protected configuration reused the retained Vault credential, set the production budget to **750,000,000 bytes**, retained `uploads_enabled=false` and scheduled `room-point-media-cleanup` at `*/15 * * * *`.
- Apply completed at `2026-12-27T16:40:46.617Z`; the workflow completed successfully at approximately `16:40:50Z`. Signup/email/Google and repository `realLoginEnabled=false` remained unchanged. No production synthetic user/listing/upload/media object was created or upload gate opened.

## Independent production verification

- `scripts/verify-stage4-hosted.ps1 -Environment production` passed the migration, validated-link, RLS/protected-RPC/private-bucket, closed gate, Vault/cron presence, disabled Auth, health, CORS, invalid typed-query and anonymous private-route/base-table checks. Production Auth/API returned 200; CORS remains `https://missingo01.github.io` and an untrusted origin receives no CORS grant.
- All **eleven deployed application/media source files** matched executable syntax. The exported processor WASM matched SHA-256 `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157` exactly.
- Strict `supabase db lint --schema public,private --level warning --fail-on warning` passed with no schema errors. Provider extension schemas were not included in the application lint scope.
- All **18 application tables enforce RLS**. Production and accepted staging policy fingerprints match (`c279f4c20e1f2ee4f35d375cc94afd7d`), as do public-projection fingerprints (`c3cc76d6dac59993f06cabb16acac1fb`). Data/capacity values remain environment-specific.
- Extra media probes: nonexistent authorized variant 404 with both private/no-store directives; raw variant 400; anonymous reservation POST 401; untrusted-origin preflight 204 with no allow-origin header. HTTP returned the equivalent `no-store, private` ordering; inspection validated directive semantics rather than a literal ordering.
- Final readback: ten migrations, **users/listings/staff/objects/uploads/variants all zero**, project ref `xlixjbcuvlpkdjdysqaw`, production budget correct, uploads false. The retention smoke/cron creates expected operational audit/heartbeat data; the empty-data claim concerns domain/end-user/media records.

### Private worker and cleanup execution

No Auth provider or upload gate was enabled. Four private synthetic **in-memory** boundary jobs verified the production decoder, initialization integrity and isolated worker retirement without storing input or outputs:

| Input | Processing wall ms | Display / thumbnail bytes |
| --- | ---: | ---: |
| JPEG 4096×1024 | 383.6 | 11,621 / 1,442 |
| PNG 2048×2048, 16-bit | 646.6 | 29,735 / 3,546 |
| WebP 1024×4096 | 469.1 | 12,240 / 1,472 |
| Repeated JPEG, new worker | 713.5 | 11,621 / 1,442 |

All four worker IDs were distinct; policy ID, byte/dimension caps and the <2-second cold initialization/processing bound passed. Accounted heap-total plus external memory stayed below 85 MB. Provider RSS was zero, so this is not an independent resident/peak-memory measurement. Expected sanitized `MEDIA_WORKER_RETIRED` retirement logs remain part of the accepted design.

Unsigned processor/retention requests returned 404. A private retention request returned 200 with zero retry work and zero deleted domain records. The **first automatic scheduled cleanup** ran at `2026-12-27T16:45:00Z`: cron run 1 succeeded, net request 1 returned HTTP 200, no timeout/error, and the cleanup heartbeat advanced to `16:45:03.488741Z`. This verifies actual scheduled dispatch and its authenticated worker response, not merely a configured cron row.

## Verified postdeployment backup

Directory: `%LOCALAPPDATA%/RoomPoint/backups/production/xlixjbcuvlpkdjdysqaw/20261227T164601846Z`.

| Encrypted file | Bytes | Encrypted SHA-256 |
| --- | ---: | --- |
| `roles.sql.dpapi` | 518 | `81D19A0F9DF53FE9A1FA556B168CDA2A937DDE4B4690E56BE196788A07BAF1D3` |
| `schema.sql.dpapi` | 154518 | `AC57EF6738444274B3748FAEC6457C0A526172E31E72BDE590B11275FE4620D5` |
| `data.sql.dpapi` | 17510 | `C2E24CD64344B81A68C54A9E56FA371790F30D0FFFEC2D3F237440876BEC62E2` |

Original-byte decryption checks and independent in-memory SQL-structure readback passed, including Phase 4 upload/cleanup schema and the production budget/project configuration. The first additional postdeployment attempt (`20261227T164149832Z`) failed temporary `cli_login_postgres` authentication while direct DB checks ran in parallel; it is not counted as a verified backup. Serial retry succeeded without resetting a database password or changing credentials/protections. Both valid pre- and postdeployment sets remain intact. Future direct CLI dump/lint operations should run serially to avoid shared temporary-login contention.

An automatic-review service credit failure paused one read-only backup inspection; it executed no action. After the owner's continuation, the same inspection passed through normal approval review. No approval bypass or deployment occurred during that interruption.

The [sanitized committed evidence](evidence/PHASE_4_PRODUCTION_RELEASE.json) records the approved source/run, backup metadata, worker measurements, fingerprints, scheduled execution and preserved gates. Full backup recovery/off-site portability, real login/Google/staff onboarding, authenticated frontend workflows, production API-mode activation and launch approval remain separate. The requested disabled-login/upload production backend rollout has no remaining deployment or verification item.
