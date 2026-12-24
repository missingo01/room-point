# Architecture decisions — Phase 0 frozen

Phase 0 is complete. The authoritative decision record is:

- [Room Point Phase 0 Backend Handoff](../../instructions/ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md)

Frozen decisions include:

- GitHub Pages remains the static frontend host.
- Supabase Auth, PostgreSQL, private Storage, and Edge Functions are the backend stack.
- Hosted environments use separate staging and production projects in Mumbai (`ap-south-1`).
- The API is external HTTPS JSON under `/functions/v1/api/v1`.
- Authentication uses Supabase Auth with email/password and Google OAuth; API calls use a publishable key plus a user bearer token, not a Pages-issued application cookie.
- PostgreSQL RLS, application authorization, private Storage, and staff provisioning are mandatory.
- Backend v1 covers PG, private room, whole apartment, and separate shop listings in Meerut/IIMT-area localities only.
- Commercial shops use the separate `shop` listing kind, with separate fields and moderation rules.
- Exact addresses and owner contact details are not stored or publicly exposed in v1.
- “Reviewed for publication” is a moderation claim, never a property, owner, identity, rent, safety, or condition verification claim.
- Enquiry, owner-reply, report, retention, deletion, launch geography, monetization, CORS, redirect, error, pagination, and maintenance behavior are frozen in the handoff.

Do not invent a conflicting value in code. If implementation requires a change, update the Phase 0 handoff with a dated decision before changing schema or infrastructure.
