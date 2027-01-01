# Encrypted off-site backup and recovery

Status, 1 January 2027: **protected activation and first off-site/hosted recovery acceptance passed at `ff8362e`**. Backup run `53149064942` created five age-encrypted files (827494 ciphertext bytes, zero objects); independent download/hash validation passed. Owner-approved recovery run `53149564481` matched all 60 covered tables/23 migrations, sequence positions and compared function/RLS/owner/table/column grants at 14:10:08 UTC. Main-only owner-reviewed `production-backup` custody, separate protected production recovery key and local DPAPI identity copy are verified. The 90-day project-only token expires 1 April 2027 and must be rotated beforehand. [Sanitized release evidence](../../instructions/evidence/PRELAUNCH_PROTECTED_RELEASE.json).

## Destination and cost boundary

Use encrypted GitHub Actions artifacts in `missingo01/room-point`, with standard Ubuntu runners, seven-day retention and a hard 32 MiB ciphertext limit for each complete set. This avoids adding a paid service: [standard runners for public repositories](https://docs.github.com/en/actions/reference/runners/github-hosted-runners). Seven daily maximum-size sets consume at most 224 MiB before other repository/account artifacts; [quotas and retention](https://docs.github.com/en/billing/concepts/product-billing/github-actions) must still be monitored. A failed/retried run can create additional retained sets. No billing setting is changed and unlimited storage is not promised.

The repository is public: [people with repository read access can download artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts). SQL, Auth rows, object paths, verification metadata and private object bytes are encrypted with pinned age 1.4.0 **before** upload. The public manifest exposes environment/project, timestamp, source/run, file counts, ciphertext sizes and hashes. Never upload plaintext database exports or an age identity as an artifact.

This is a separate provider from Supabase, but it shares the GitHub release account. It does not protect against loss of both GitHub custody and the only local recovery identity. Keep an independently recoverable operator copy before onboarding real users.

## Protected configuration — owner-approved and activated; retain for recreation

1. Create environment `production-backup`, main-only, with `missingo01` as required reviewer. Preserve existing production release protections.
2. Create a dedicated production-project-only Supabase token for `xlixjbcuvlpkdjdysqaw`, owner-approved lifetime 90 days, with Database read/write and project metadata/connection-pooling read-only. CLI JIT dump access requires Database write scope even though this exporter makes only read-only SQL queries. Do not grant Edge Functions, Auth configuration, secret-management or staging access. Store only as `production-backup/SUPABASE_ACCESS_TOKEN` and record expiry/rotation. Do not copy a broader operator token into CI.
3. Set `production-backup/ROOM_POINT_BACKUP_AGE_RECIPIENT` to the reviewed public recipient. The current private identity is DPAPI-encrypted under the Windows operator account outside the repository. Its exact local location is in ignored operator metadata, not this document.
4. Store the reviewed private identity as **existing protected production environment** secret `BACKUP_AGE_IDENTITY`, solely for owner-approved isolated recovery. Never place it in `production-backup` or repository-wide variables/secrets. This is new recovery-key custody and needs explicit approval before storage. The local DPAPI copy must remain available to the operator.
5. If private Storage objects exist, configure protected `ROOM_POINT_STORAGE_BACKUP_KEY` with the minimum provider-supported read capability. Current production has zero objects. The exporter refuses to complete an export with objects but no credential; opening uploads before arranging Storage custody is prohibited.

The workflow schedules 02:07 UTC daily and still requires owner review for **each** backup. It is not unattended automation. A missed/rejected approval produces no new backup. Review backup age and completed artifacts daily. Production backend releases and backups share concurrency to prevent CLI temporary-password collisions; review/cancel a waiting backup before an urgent deployment.

## Export path

`backups.yml` → `verify-backup-ci.mjs` requires all exact-source push CI jobs green on main → protected `production-backup` job → `export-offsite-backup.mjs`.

The exporter records table/security/sequence fingerprints before and after serial schema, role and data dumps. It refuses a changed source and writes a complete manifest only after every encryption, source-stability check and size check passes. It avoids the known quarter-hour cleanup window. **This is a quiet-window multi-dump proof, not a shared PostgreSQL MVCC snapshot.** Reassess consistent snapshot/managed backup capacity before enabling a busy writable service. Partial ciphertext without `manifest.json` is not a backup and is never uploaded by this job.

Covered schemas: `public`, `private`, `auth`, `storage`, `supabase_migrations`. Provider Auth/Storage migration rows excluded by CLI logical dumps are preserved inside encrypted verification metadata. Current roles are provider-provisioned; their owner/ACL semantics are verified against the pinned recovery image. Role exports are retained for operator review rather than blindly replayed on another cluster.

Excluded infrastructure: hosted Auth settings, SMTP credentials, Edge secrets, Vault secret values, cron configuration outside these schemas, provider extension binaries, GitHub environment settings and notification account preferences. Restore these through the protected configuration runbooks. Do not describe this logical backup as a complete provider-project clone.

## Recovery rehearsal

Dispatch `backups.yml` with `action=restore` and a successful **backup** run ID. Main source must be green. The lineage check accepts only this repository's successful main backup workflow; manifest source SHA/run ID must match the selected run. Review the production approval prompt before releasing `BACKUP_AGE_IDENTITY`.

The runner downloads ciphertext, verifies every filename/size/hash and decrypts streams directly into a newly created, digest-pinned Docker Postgres database. The container has no network, exposed ports or host bind mounts. No hosted connection or existing development database is accepted. It compares all covered table contents, migration ledger, sequence positions, function security/search paths, RLS policies, owners, table grants and column grants. Implicit owner-only ACLs and equivalent explicit ACLs use canonical effective-grant comparison.

Private object bytes, if present, are decrypted only inside the disposable container and hash-checked against their encrypted mappings. This is **not** an import into a hosted provider's Storage API. Any real-photo portability claim requires a separate protected provider reimport test before uploads open. The container and its anonymous volumes are removed after the rehearsal; only a redacted result is uploaded. Never point this tool at production as a restore destination.

## Verified local rehearsal

On 1 January 2027 at 13:40:00 UTC, a fresh encrypted production export restored successfully into a new isolated container: **60 tables, all 23 application migrations, all sequence positions and compared function/RLS/owner/table/column grants matched**. Production had zero Storage objects, all zero recovered. No plaintext export was written to disk; source fingerprints were stable. Container cleanup completed. Sanitized committed release evidence records the result; private artifacts and identity remain outside Git.

The subsequent GitHub-hosted off-site recovery passed using the separately protected identity and downloaded artifact, as recorded above. The workflow is active at 02:07 UTC; the first natural scheduled trigger is due 2 January and has not yet been observed. Every backup still requires owner review, so unattended automation is not claimed. SMTP/email delivery, real staff identities and final onboarding remain owner-held launch gates.

## Notifications and failure response

The public health workflow checks staging/production API liveness and a database-backed public read and can open/update an owner-assigned **public** issue on failure. It does not exercise SMTP, authenticated sessions or private Storage. The backup workflow uses the same redacted public-issue path for export/recovery failures. Only `missingo01` is assigned, but everyone can read the issue; no private payload is permitted. A manually requested notification rehearsal is clearly labelled and must not invent an outage. Delivery evidence consists of the actual issue/assignment and GitHub workflow receipt; email receipt is not inferred from an API response.

For failure: keep real login/uploads closed, inspect the redacted run, preserve existing complete encrypted sets, check source stability/expiry/quota and rerun the approved source. Never disable integrity checks or overwrite migrations to make a recovery pass. If a run exceeds the artifact cap, review destination/capacity with the owner before increasing limits. Follow [incident operations](full-stack-operations.md) and record the result in the handoff.
