# Audit history contract

Stage 5.5 is a backend audit foundation. Real login/signup/providers/uploads remain disabled and GitHub Pages remains mock. No staff dashboard integration or admin configuration feature is activated.

## Event writers

| Required event | Existing/new stored action | Transaction boundary |
| --- | --- | --- |
| Listing submitted | `listing.submit` | Existing service-only listing command |
| Listing approved/rejected | `listing.approve`, `listing.reject` | Existing service command or caller-JWT moderation command |
| Listing hidden/paused/reopened | `listing.hide`, `listing.pause`, `listing.reopen` / `listing.restore` | Existing locked/versioned lifecycle command |
| Report submitted | `listing.reported` | New AFTER INSERT trigger on the report; first insert only |
| Report resolved/dismissed | `report.resolved` plus outcome enum | Existing caller-JWT moderation transaction |
| Staff membership granted/revoked | `staff_membership.granted`, `staff_membership.revoked` | Existing private operator transaction; repeat revoke appends nothing |
| Media finalized | `media.processed` | Existing validated worker completion transaction |
| Media logically removed | `media.removed` | Existing owner removal transaction |
| Media physically deleted | `media.deleted` | New queue transition trigger after confirmed provider-object absence |

Draft creation/saving, reservation, holds and cleanup aggregates retain their existing names too. Keeping action names avoids breaking accepted publication failure injection, queries and operational evidence. No admin configuration product feature is approved; its eventual writer must adopt this same audit contract.

`private.prepare_audit_event` runs before every audit INSERT, across these writers. A failed append aborts its database transaction. Report submission no longer relies on a separate best-effort Edge insert, so idempotent report retries emit no duplicate audit. Existing enquiry Edge appends receive the safe envelope, but their transaction redesign remains enquiry-phase work; this stage does not claim they are atomic with their source rows.

## Envelope and privacy

Version 1 records contain an event UUID, actor UUID (nullable for system/operator work), actor-role snapshot, action, entity type/UUID, relevant revision UUID, server timestamp, UUID request/correlation and typed metadata. Staff role takes precedence over account type for user actors. Private staff-membership operations record operator role; system cleanup records system role. Unknown/deleted user attribution is explicitly unknown, never a fabricated historical role.

Role/time/version are resolved by the database rather than trusted from an INSERT payload. Revision references come from safe writer metadata or the entity's current revision. The API normalizes a UUID correlation once at ingress, forwards it through caller/service Data API requests and the media worker, and returns it in response metadata. Scheduled/operator work without a request gets a generated UUID. Correlation is a diagnostic identifier, not an authorization credential.

Only UUIDs, known enums, bounded integer counters, booleans, the fixed media-policy version and a generic operator context/workflow run ID survive the metadata allowlist. Unknown keys, nested objects/arrays and arbitrary strings are omitted. Free-form audit `reason` is omitted and only `reason_present` remains. This avoids copying passwords, access/refresh tokens, signed URLs, contact details, report/enquiry bodies and arbitrary operator references into another retained dataset. Source-domain correction/resolution reasons and private membership records keep their existing access rules. A staff hide still validates a reason, but its free text is not duplicated in the new audit index. Treat this as a deliberate privacy trade-off when designing later staff screens.

Applied migration history is unchanged. Old audit fields are preserved verbatim as version 0 with `legacy_unknown` role; missing original correlations/revisions stay missing. A new auxiliary ownership-conflict marker is populated from existing source relationships where available; no historical actor role is guessed. The history RPC sanitizes metadata and omits reasons. Existing direct staff table reads still use live/conflict RLS and can see legacy fields; this migration does not rewrite or falsely sanitize historical stored content.

## Append-only and retention

`audit_immutable` denies every UPDATE and denies DELETE until the event is strictly older than 24 months. `audit_no_truncate` denies TRUNCATE, including direct owner SQL. Existing service-only `run_retention_jobs` deletes only expired rows under this guard. API roles have no UPDATE/DELETE/TRUNCATE/TRIGGER grants; no mutable GUC or API retention bypass is introduced. An expiry-authorized database operator can delete expired rows; this is intentional policy enforcement, not an immutable-forever archive.

Actor/revision/entity UUIDs are retained pseudonymous references without cascading foreign keys. Account or resource deletion cannot rewrite or erase audit evidence; the record then expires under the same 24-month policy. A privileged operator who can change DDL/disable triggers is outside this application boundary. No cryptographic tamper attestation is claimed.

The compound time/entity indexes replace their redundant older prefixes to avoid duplicate writes/storage. A partial request-ID index supports incident correlation. The global/entity cursor uses `(created_at DESC,id DESC)` and preserves database microseconds.

## Authorized staff query

`GET /v1/moderation/audit-events` accepts `limit` (1–50, default 20), `target_type`, `target_id` (requires type), `action`, `request_id` and `cursor`. Unknown/duplicate filters and malformed cursors return 400. Cursors bind all filters and retain the exact timestamp/UUID pair. The reply follows `{data,meta:{request_id,version,limit,has_more,next_cursor}}`.

The Edge verifies the provider token/live authorization context, requires staff, then consumes a fail-closed per-actor 60/minute bucket. The RPC receives the caller JWT, not the service identity or a caller-supplied actor. `public.audit_history` independently rechecks live staff and each event's `private.can_access(...,'audit.read',...)` predicate. A private wrapper preserves the previous checks and additionally denies a retained `conflict_owner_id` match. The INSERT trigger derives that marker from the report/listing relationship; callers cannot supply it. It is immutable, noncascading and absent from the history projection. Staff cannot recover complaints about their own property through either read boundary even after the source report/listing is deleted. Historical events with no remaining source relationship cannot have their prior owner reconstructed; the earlier predicate remains their available boundary. Suspension/revocation removes access for existing JWTs immediately. Anonymous/service RPC execution is not granted.

All success, denial, rate-limit and storage-error replies are private/no-store. Safe projection whitelists fields and repeats metadata validation; malformed database output fails closed. Staff reasons, private message bodies, storage paths and signed capabilities are absent. Rate limits return 429 with Retry-After; authorization returns 401/403; unavailable history/rate storage returns 503. No Next.js server route/action is involved.

The owner-approved full staging rollout of exact `53e95fe` completed in protected run `52329521492` with all sixteen jobs passed. All 711 hosted rollback policies, fourteen source/exact-WASM comparisons, seven exact database bodies and ten live groups/1,051 assertions passed. Original audit fields/data, scoped cleanup, Vault-backed retention and independently verified encrypted pre/post exports passed; production is unchanged. Real login/uploads stay disabled and Pages stays mock. The [accepted handoff](../../instructions/ROOM_POINT_PHASE_5_STAGE_5_5_AUDIT_HISTORY.md) records evidence and remaining launch boundaries. Matching migration/Edge deployment is required: leaving the older API's separate report append would duplicate events. No staging redeployment is needed.
