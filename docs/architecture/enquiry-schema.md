# Enquiry schema — Stage 7.1

Status: implementation and disposable acceptance complete; exact-source publication/protected CI/staging migration rollout await owner approval. Final fresh/upgrade/repeat/lint/history/privacy/API checks passed as recorded in the handoff. Real login/uploads remain disabled, Pages remains mock, and hosted staging/production are unchanged.

`enquiries` remains the private thread table. It contains listing/student/owner IDs, immutable creation-time `published_revision_id`, explicit `revision_snapshot_status`, legacy `state`, generated `status` (`open`, `replied`, `closed`, reserved `blocked`), creation/closure/activity timestamps, optimistic version and optional retained creation key. A composite FK binds the snapshot to its listing. New rows capture the listing pointer under a share lock; existing rows remain `legacy_unknown` because today's revision is not proof of yesterday's terms. Owner/student/source identity, snapshot, creation time and key cannot be reassigned.

`enquiry_messages` stores ID, parent enquiry, sender ID/role, body, `initial`/`owner_reply` type, creation time and explicit redaction status/time. A unique parent/type constraint supports the approved v1 one-initial/one-owner-reply policy. Source guards and deferred checks bind messages to their original thread/reply, sender, body and timestamp. Individual messages and original compatibility bodies cannot be edited or deleted. Parent deletion cascades both histories.

The old `enquiries.message` and `enquiry_replies` fields are guarded compatibility mirrors. The existing service-only RPCs and JWT-bound API reads keep their response fields and version semantics. This deliberate temporary duplication avoids a breaking rename/view migration before Stage 7.3. New API operations and frontend private workflows are outside Stage 7.1.

`status` is generated from `state`; there is one state authority. `last_activity_at` starts at creation and advances with reply/state/closure activity, independent of privacy redaction. Activity indexes support later participant history pagination. Existing active-enquiry and reply uniqueness remain. `blocked` has no new public writer or activated product flow; its complete lifecycle belongs to Stage 7.2.

Creation keys are retained on new threads and recovered for legacy rows only where a single matching actor-owned cache response proves the association. The existing 24-hour cache and exact-response retry contract remain. The retained unique key prevents its reuse for another thread while history exists; expired-cache replay and broader lifecycle/abuse rules require Stage 7.2 acceptance rather than a claim of completion here.

All API roles lack message INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER privileges and private helper EXECUTE. Authenticated SELECT uses the existing active participant/current-owner predicate, including closed/hidden-listing history and suspension checks. Staff has no private-message override. Trusted service SQL retains SELECT for backend diagnostics; normal API reads use the caller JWT.

Only a database operator can perform one-way canonical body redaction. It clears the matching compatibility body and appends a body-free audit event atomically; neither body restoration nor identity rewriting is permitted. No public/self-service redaction API is added. Historical null bodies are marked `legacy_missing` without invented redaction timestamps. Existing closed-thread retention after twelve months deletes both source and message rows. Account-deletion workflow integration remains later work.

See the [Stage 7.1 handoff](../../instructions/ROOM_POINT_PHASE_7_STAGE_7_1_ENQUIRY_SCHEMA.md) for exact fresh/upgrade/privacy/integration evidence and the publication boundary.
