# Feature boundaries

## listings

Listing drafts, revisions, approved public projection, category/locality/rent search, listing detail, availability and owner listing workflows.

## enquiries

Student enquiry creation/history/closure, owner inbox/reply, lifecycle state, idempotency and one-active-enquiry invariant.

## moderation

Pending review queue, listing decisions, reports, report resolution and append-only moderation events.

## auth

Session validation, profile/role lookup, owner/student authorization and separately provisioned staff membership. Never trust role claims from browser form fields.

## media

Owner/revision-scoped upload authorization, staged private objects, validation, re-encoding, metadata stripping and orphan cleanup.

## Shared contracts

Only stable cross-feature types, validators, UI primitives and API contracts belong in `src/shared`. Do not expose database tables as a shared public contract.