# Revision safety contract

Stage 5.4 builds on the approved-revision projection and Stage 5.3 publication transaction. This contract describes the backend foundation while real login/uploads and the static frontend's API mode remain disabled.

| Parent state | New canonical draft submission | Public behavior |
| --- | --- | --- |
| Draft/rejected | Active owner may submit a valid draft | Absent until independent approval |
| Published | Active owner may submit a valid draft | Existing approved snapshot, media IDs and public sort time remain visible |
| Paused/unavailable | Active owner may submit a fresh draft | Absent until independent approval selects the new revision |
| Hidden | Staff must explicitly reopen first | Reopening enters paused; neither the old pointer nor a new draft becomes public |
| Archived/deleted/inactive owner | Submission denied | No new publication |

`public.transition_listing` remains the service-only owner writer. It locks/version-checks the parent and revision, validates the owner/snapshot/photos/location, and requires draft state for edits/submission. Migration `20261228093400_revision_safety.sql` adds `revision_submission_safety` → `private.guard_revision_safety`: canonical UUIDs cannot be renamed, and both direct pending INSERT and draft → pending UPDATE must satisfy the locked parent lifecycle/active-owner check. Private correction drafts can still be prepared while hidden; their submission requires staff reopening. Existing `private.can_access(...,'revision.submit',...)` already uses the same lifecycle allowlist.

Staff reopening is the existing caller-JWT `public.moderation_decision` command. It requires no outstanding pending proposal and only enters paused; staff must reject an outstanding proposal first. A new owner submission and independent approval are necessary. The older service approval writer and JWT moderation command share the Stage 5.3 evidence lock/atomic publication checks; neither can approve a pre-pause pending proposal while its parent is paused/unavailable.

Published reads use `browse_listings`/the public Edge routes and the approved pointer exclusively. Saving/submitting/rejecting a replacement cannot change public content or public sort time. Approval atomically writes the reviewed revision, pointer, materialized fields and audit. Submitted/approved/rejected snapshots and decision fields are immutable; new corrections use separate revision rows. Removal of a whole listing during authorized deletion is a separate cascade, not an edit to published history.

## Owner rejection feedback

The existing Supabase HTTPS Data API read boundary already exposes the owning account's revision records under RLS. A verified active owner can select `id, listing_id, status, version, review_reason` from `listing_revisions` for their revision ID. `public.can_access('revision.read', id)` checks the live account/provider/parent ownership; another owner, a student or a suspended owner cannot read the record. Independent active staff retain their existing moderation read authority. Anonymous access is denied at the table privilege boundary.

`review_reason` on the rejected revision is the owner-facing correction reason, not an internal-only note. Keep internal notes out of that field. It never enters the public listing projection, public API response or signed-media response. Phase 8's frontend adapter must use an authenticated, uncached private read and render the value as text. This stage verifies the actual Auth/RLS/Data API boundary; it does not enable real sessions or connect demo/localStorage owner screens.

## Concurrency and verification

All owner saves/submissions and staff decisions use optimistic versions plus parent/revision locks. Concurrent saves, edit versus submit, and submit versus hide must produce one successful version and one conflict, with no public proposal leakage. A hide that commits first prevents a fresh owner submit even with refreshed versions. A submit that commits first can be hidden only through a fresh staff decision naming its actual pending revision.

`012_revision_safety.sql` covers residential/shop public isolation, owner feedback RLS, hidden submission/direct-insert denial, actual staff reopening, fresh review, approved-history mutation attempts and stable draft IDs. `revision-safety.test.mjs` exercises actual disposable Auth, Data API and Edge, including the owner reason and version races. Required authorization/focused moderation acceptance includes it alongside all 47 Stage 5.3 commit/rollback/visibility/evidence-lock cases. The new migration passed fresh/prior/original/repeat rehearsals. The owner's subsequent explicit approval published exact `c755b19` and applied only `20261228093400` to staging through protected run `52312460990`. All 657 hosted rollback assertions and nine live groups/787 assertions passed, with original data restored, encrypted pre/post exports independently verified and production unchanged. [Accepted release and scope](../../instructions/ROOM_POINT_PHASE_5_STAGE_5_4_REVISION_SAFETY.md). This release keeps real login/uploads disabled and Pages in mock mode.
