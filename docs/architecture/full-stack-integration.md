# Full-stack integration contract

Current frontend is approved `ff8362e`, superseding the first `6613e5f` Pages release below. Production discovery remains real; public administration is an isolated synthetic preview while real login is disabled. Protected production backup/key custody, isolated hosted recovery and redacted public notification acceptance are recorded in [the release evidence](../../instructions/evidence/PRELAUNCH_PROTECTED_RELEASE.json). Backend payload stays `d4de616`; all public onboarding/upload gates stay closed.

Initial frontend checkpoint: exact `6613e5f` is live on GitHub Pages in production API mode; all 302 served files match its protected artifact. Login/signup/providers/uploads remain closed. The separately implemented public `/admin` and `/admin/preview` follow-up selects only fictional memory state while login is disabled; production staff APIs and RLS retain full authorization. Explicit real-login activation restores the authenticated `/admin` workspace. The explicit preview never grants a live role. See [Pages evidence](../../instructions/evidence/PAGES_PRODUCTION_RELEASE.json) and [preview boundary](admin-preview.md).

The application contract below is deployed to staging and production at approved payload `d4de616`. Both have 23 migrations, with matching tested executable Edge source and the explicit 60000 ms retention-dispatch deadline. Full protected production acceptance includes 978 hosted assertions, SQL/policy/index checks, actual scheduled HTTP 200 and unchanged live Pages content; see the [release record](../../instructions/evidence/FULL_STACK_PRODUCTION_RELEASE.json). Cron enqueue success remains distinct from actual HTTP completion. Provider-owned `net` objects remain outside the Data API, browser roles remain NOLOGIN, and direct schema access is denied with 406/PGRST106. No provider extension object or security boundary was weakened.


This extends the deployed foundation with API-backed account, owner, student, staff and administrator workspaces. Google is excluded. Public onboarding remains closed pending custom SMTP. Off-site backup setup remains a separate owner-accepted launch gate. Implementation/local acceptance, hosted acceptance and launch approval are recorded separately in the [completion handoff](../../instructions/ROOM_POINT_FULL_STACK_COMPLETION_HANDOFF.md).

## Static hosting and modes

The frontend is a static Next.js export under `/room-point`; all protected execution stays in the isolated Supabase project. `mock` mounts explicit synthetic local stores. `staging` and `production` mount API workspaces and never fall back to local data after a request fails. Runtime-created IDs/slugs use exported query routes such as `/owner/listings/new?edit=<uuid>` and `/listings/view?id=<slug>` or `/shops/view?id=<slug>`; they require no server rewrite or dynamically generated Pages file.

`scripts/build-pages.mjs` accepts only a matching absolute project/API URL and a browser-safe key. Hosted keys must start with `sb_publishable_`; legacy anon JWTs are permitted only on disposable loopback targets. The Pages release uses the production project and forces `NEXT_PUBLIC_ENABLE_REAL_LOGIN=false`. Provider signup/login/upload gates remain independent. No service key, server module, secret, signed URL or private record may enter static HTML/chunks.

## Session and transport

The existing Supabase browser adapter uses memory-only bearer/refresh sessions with PKCE. A full document reload requires sign-in again; the bounded sessionStorage verifier is the sole authentication storage exception. Real form/callback paths are enabled only by an explicit staging/production build gate. Email verification/recovery use exact callback/reset routes under the base path. Session change, sign-out, focus and visibility trigger server-profile refresh/clearing. Browser metadata never grants staff membership.

`createApiTransport` attaches the current bearer, public apikey and correlation UUID; omits cookies; rejects redirects; uses no-store and a fifteen-second deadline with caller cancellation. GET retries once for eligible transient failures; mutations never retry automatically. Error text is mapped locally without reflecting provider detail. Owner/enquiry/report creation retains a retry key after an uncertain write. Private DTOs reconstruct declared fields and reject malformed identity/version/state shapes. Resource state preserves recoverable draft context, but definitive 401/403/404/410 responses clear cached records and pagination. Revoked staff therefore cannot keep seeing old internal notes after a denied refresh.

Private paginated reads accept one `limit` (1–50) and `offset` (0–999999), return at most `limit` rows, and set `meta.has_more`. Existing public discovery, moderation queue and audit cursor contracts are preserved. New request bodies are bounded to 16 KiB and reject unknown keys. Legacy actor fields are ignored only on compatibility enquiry/report routes. Resource fan-out shares account/group/method request buckets; raw IPs, queries, slugs and resource IDs are not retained in those keys.

## Application endpoints

All paths below are relative to `<project>/functions/v1/api`. Private reads require active Auth identity/profile and JWT/RLS. Staff/admin paths also require current protected membership.

| Method and path | Authority and result |
| --- | --- |
| `GET /v1/me` | Own safe profile plus live staff role |
| `PATCH /v1/me` | Own display name only |
| `POST /v1/me/deletion-request` | Recent password reauthentication, explicit confirmation and current profile timestamp; committed disabled state |
| `GET /v1/owner/locations` | Active location catalog; optional city UUID |
| `GET /v1/owner/listings` | Paginated owned listings only |
| `POST /v1/owner/listings` | Valid snapshot plus idempotency header; atomic owned draft/revision |
| `GET /v1/owner/listings/{id}` | Owned listing, revisions and safe media state |
| `POST /v1/owner/listings/{id}/commands` | Save revision, submit, pause, unavailable or archive with resource/revision versions |
| Existing owner media routes | Reserve, upload capability, finalize, status and remove; existing staged-media policy |
| `GET /v1/me/enquiries[/{id}]` | Student's own retained conversations |
| `GET /v1/owner/enquiries[/{id}]` | Conversations for the owner's listings |
| Existing enquiry create/reply/close | Published eligible snapshot, private participants, idempotency/versions and one response |
| Existing listing report create | Authenticated student, bounded category/explanation, eligible publication and retry key |
| `GET /v1/me/reports` | Reporter's own safe status/resolution history; no staff notes |
| `GET /v1/moderation/listings/{id}` | Staff JWT/RLS review details; existing decision RPC remains authority |
| `GET /v1/moderation/reports[/{id}]` | Staff-safe report projection; status/escalated filters and bounded pages |
| `POST /v1/moderation/reports/{id}/escalate` | Live staff, no own-property decision, report CAS and required reason |
| Existing moderation decision/audit | Atomic publication/rejection/hide/reopen/report resolution and immutable redacted history |
| `GET /v1/admin/overview` | Active admin only; counts/settings and paginated safe owner directory |
| `PATCH /v1/admin/settings` | Maintenance boolean, current version and operational reason |
| `POST /v1/admin/accounts/{id}/status` | Nonstaff owner active/suspended status with current timestamp/reason; no role grants |

Report escalation notes have column-level protection on the underlying table. The definer staff projection additionally excludes own-property and own-reporter conflicts. A staff reporter keeps access to their safe participant history. An independent active moderator/admin can review an escalated concern; escalation never resolves it or changes publication by itself. Internal escalation and reporter-visible resolution have separate form fields/state, with their audience made explicit. Audit events exclude bodies and free-text operational/escalation reasons.

Maintenance blocks public discovery and ordinary mutations with an explicit 503 maintenance response; protected staff/admin recovery paths remain available. GET errors, missing/private records, conflicts, rate limits, unavailable services and forbidden roles have visible UI states. Forms report success only after API confirmation and retain recoverable input.

## Deletion and recovery

Four append-only migrations after the deployed eighteen-file baseline implement enquiry rules, application controls, deletion and escalation. Opaque retained subject IDs replace historical Auth foreign-key targets while profile/staff identity retains Auth cascade. Deletion immediately disables access/withdraws publications/closes conversations and revokes refresh sessions. A bounded leased retention worker bans through Auth Admin and purges identity after thirty days unless held; failed/uncertain calls retry rather than acknowledge success. Existing message/report/audit/media retention remains authoritative.

Portable encrypted export tooling and an empty-target schema/data/security/private-object recovery rehearsal are included. Live off-site custody, destination, daily automation, real SMTP delivery, private support/policy approval and responsible-operator onboarding approval remain explicit launch controls. See the [operations runbook](../runbooks/full-stack-operations.md).
