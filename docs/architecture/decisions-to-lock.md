# Architecture decisions — Phase 0 frozen

Phase 0 is complete. The authoritative decision record is:

- [Room Point Phase 0 Backend Handoff](../../instructions/ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md)

Frozen decisions include:

- GitHub Pages remains the static frontend host.
- Supabase Auth, PostgreSQL, private Storage, and Edge Functions are the backend stack.
- Hosted environments use separate staging and production projects in Mumbai (`ap-south-1`).
- The API is external HTTPS JSON under `/functions/v1/api/v1`.
- The current release uses demo access only. Real sign-in, registration and recovery are deferred until the owner enables Google at launch. Hosted protected API routes still require a validated user bearer token and backend roles.
- PostgreSQL RLS, application authorization, private Storage, and staff provisioning are mandatory.
- Backend v1 covers PG, private room, whole apartment, and separate shop listings in Meerut/IIMT-area localities only.
- Commercial shops use the separate `shop` listing kind, with separate fields and moderation rules.
- Exact addresses and owner contact details are not stored or publicly exposed in v1.
- “Reviewed for publication” is a moderation claim, never a property, owner, identity, rent, safety, or condition verification claim.
- Enquiry, owner-reply, report, retention, deletion, launch geography, monetization, CORS, redirect, error, pagination, and maintenance behavior are frozen in the handoff.

Do not invent a conflicting value in code. If implementation requires a change, update the Phase 0 handoff with a dated decision before changing schema or infrastructure.

## Phase 4 Stage 4.1 clarification — 27 December 2026

Listing media decisions are frozen in [media policy `rp-media-v1`](media-policy.md), with [acceptance/handoff](../../instructions/ROOM_POINT_PHASE_4_STAGE_4_1_MEDIA_POLICY.md). It preserves the Phase 0 privacy/retention/Free hosting boundary and narrows “provider transformations where suitable” to no paid/on-demand transformations on the current Free plan. Fixed normalized JPEG variants and quarantine/cleanup are a Stage 4.2 implementation contract, not deployed behavior. Real login remains disabled.
