# Authorization predicates

Stage 2.4's source of authority is migration `20261226125804_authorization_predicates.sql`. Real login stays disabled. The [handoff](../../instructions/ROOM_POINT_PHASE_2_STAGE_2_4_AUTHORIZATION_PREDICATES.md) records verification and hosted rollout status.

Stage 2.5's [nine-requirement acceptance/evidence matrix](../../instructions/ROOM_POINT_PHASE_2_STAGE_2_5_AUTHORIZATION_TESTING.md) verifies these rules with positive controls, denial side-effect checks and the required `npm run test:authorization` entry point. Unsupported feature writers are distinguished from implemented authorization checks.

## Identity and default denial

1. The external API parses one bearer credential and verifies it with Supabase Auth. Missing/malformed/expired credentials cannot enter protected routes.
2. The service-only `authorization_context()` RPC resolves the same provider UUID against the live profile, provider deletion/ban state and staff memberships. Missing/inactive profiles are denied. Lookup errors return `503 AUTHORIZATION_UNAVAILABLE`; no browser/JWT metadata role is substituted.
3. Private API reads use a separate Supabase client with the verified user's bearer token and provider anon key, so RLS remains active. Public listing reads use an anonymous client. Only guarded RPCs perform business mutations with the service credential.
4. `private.can_access(actor, action, target)` is the resource/state predicate. Public `can_access(action, target)` binds its actor to `auth.uid()` and coalesces unknown/null decisions to false. An unknown action is never an allow rule.

Staff membership is separate from the student/owner account type. A staff member may read their own enquiries as a legitimate participant; membership gives no additional private enquiry or reply-text access. Protected database operators remain trusted and are outside the browser/service role boundary.

Stage 5.1 queue reads use `public.moderation_queue(...)`: no caller-supplied actor, `auth.uid()` plus live active
membership/provider/profile checks, explicit safe projection and a maximum 51-row database lookahead.
Only `authenticated` may execute it; anonymous and service-role execution are revoked. A verified user reaches
it with their own JWT from the Edge API, which also checks staff context, validates typed filters/cursors and
fails closed when the per-staff rate store is unavailable. The generic owner label and own-listing flag disclose
no profile/contact data; the flag grants no decision authority. Queue access is read-only and does not imply approval,
report access or real-login activation. [Contract and acceptance](../../instructions/ROOM_POINT_PHASE_5_STAGE_5_1_MODERATION_QUEUE.md).

## Resource matrix

All non-public actions require an active, non-deleted, non-banned provider/profile account. Public listing/media eligibility also checks the owner's account.

| Action | Role, relationship and state |
| --- | --- |
| `listing.public` | Published, non-deleted, availability other than unavailable, with an active owner account. Applies to anonymous browse/detail and RLS. |
| `profile.read` / `profile.update` | Active self profile; active staff retain existing profile-read access. Only display-name/city column grants allow self updates. IDs, account type/status and timestamps remain protected. |
| `staff.read` / `audit.read` | Active admin reads membership history; active moderator/admin reads existing audit records. Neither grants staff write authority. |
| `listing.read` / `listing.own` | Active owner of the non-deleted listing, or active staff for private listing reads. Ownership predicates do not give staff an edit override. |
| `listing.edit` | Active owner, own listing, draft/rejected state, never previously published. Direct edits of a published projection are denied. |
| `revision.submit` | Own non-deleted listing in draft/rejected/published/paused/unavailable state, with no existing pending revision. Submission is not publication. |
| `revision.read` | Owner of the linked listing or active staff. A forged `submitted_by` value alone gives no ownership. |
| `revision.review` / `revision.decide` | Active moderator/admin, different from both listing owner and revision submitter. A decision additionally requires a pending revision and a pending-review/published/paused/unavailable parent. |
| `enquiry.create` / `report.create` | Active student, public/available listing, different from its owner. Actor and target owner come from trusted identity/database state, not body IDs. |
| `enquiry.read` / `reply.read` | The student participant, or the current listing owner matching the enquiry's owner. Closed enquiries remain readable to eligible participants. No staff override. |
| `enquiry.reply` | Active current owner matching enquiry/listing, open enquiry, non-deleted listing. One immutable reply. Existing enquiries may be answered after pausing/unavailability; those states reject new enquiries. |
| `enquiry.close` | Active student participant; open/replied enquiry. Closing history is retained. |
| `report.read` | The active student reporter or active staff. Report mutation routes not implemented yet remain unavailable. |
| `media.read` | Non-deleted media/listing and a matching revision association. Public access needs approved media, public listing and an approved revision if linked. Otherwise only its active listing owner or staff may read. Cross-listing revision links fail closed. |
| `storage.upload` / `storage.read` / `storage.delete` | Owner uploads must carry their own Storage owner ID. Private reads require active ownership or an authorized media association. Raw deletion is limited to an owner's untracked objects; tracked media cannot be removed through that path. |

The existing public listing table/response schema is not replaced by a new Phase 3 publication model here. Listing/revision writer predicates and transaction guards are defined and tested, while raw listing/revision writes are revoked and no new editing/publication/moderation mutation endpoint is opened. Later feature RPCs must use these guards within their own write transaction and add their domain validation. This stage does not claim completion of those later features.

## Transactions and concurrency

`listings`, `listing_revisions` and `enquiries` have positive bigint `version` columns starting at 1. Update triggers increment them rather than trusting an assigned client value.

`private.assert_authorized()` locks the actor's provider/profile rows, checks account/role and locks the target rows. Revision decisions also lock the parent listing and active staff grant. Ownership/staff eligibility is checked before returning version errors. The guard requires:

- Current listing version for edit/submission.
- Current revision **and parent listing** versions for a revision decision.
- Current enquiry version for reply/close.

The private guard is not an API capability token or a preflight RPC. It must execute in the same transaction as a future writer. Current enquiry/report RPC wrappers call it inside their transaction. Reply/close RPCs lock, compare and transition atomically, preventing a stale reply/close race from overwriting another transition.

Create operations do not overwrite an existing resource version. They lock listing eligibility and use the existing unique/idempotency constraints. Owned idempotent replays still check active student identity and return the original cached result even after listing availability changes. A replay's old version is not a new write authority; fetch current state before another mutation.

## External API version contract

Enquiry reads/create/reply/close include `version`. Reply and close require either:

```http
If-Match: "2"
```

or JSON `expected_version: 2`. If both are sent, they must agree. Values must be positive safe integers; wildcards, weak/multiple tags and numeric strings in JSON are rejected. Legacy unversioned RPC signatures delegate with a missing version and cannot write.

| Condition | HTTP result |
| --- | --- |
| Missing/malformed/expired identity | `401` |
| Inactive account, wrong role/owner/staff | `403` |
| Private resource absent from the caller's RLS scope | `404` on enquiry detail |
| Missing/invalid concurrency token | `400 VERSION_REQUIRED` |
| Stale target/parent version | `409 VERSION_CONFLICT` |
| Correct actor/version but disallowed lifecycle state | `409 STATE_NOT_ALLOWED` |
| Authorization resolver failure | `503 AUTHORIZATION_UNAVAILABLE` |

CORS now permits `If-Match`. CORS, hidden frontend buttons and editable local role fields do not authorize a request. Signed media URLs retain their existing 60-second lifetime; already issued URLs/data are not instantly revoked by a later state change. Full upload/signing workflows remain Phase 4 work.
