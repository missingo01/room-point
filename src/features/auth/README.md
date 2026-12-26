# Authentication feature

Owns session integration, identity resolution, role/profile access and authorization helpers. Identity and roles must be validated server-side; never trust submitted user IDs or role fields.

`provider.ts` implements the Supabase Auth operations and shared redirect validation. The app entry point is `src/lib/backend/auth.ts`. Account access remains disabled. The [Stage 2.1 handoff](../../../instructions/ROOM_POINT_PHASE_2_STAGE_2_1_AUTH_FOUNDATION.md) records the local tests and activation boundary.

`session.ts` implements the reviewed static-site model. Account tokens remain in document memory; only validated PKCE verifier/index records survive a redirect in tab storage for ten minutes. Reloads need a new login. The [Stage 2.2 handoff](../../../instructions/ROOM_POINT_PHASE_2_STAGE_2_2_STATIC_SESSION_MODEL.md) records the security review, independent tabs, global logout, refresh, privacy modes and accepted XSS/revocation limits. Public login remains disabled.

Stage 2.3 adds database-owned profiles and separate operator-managed staff membership/history. Canonical `account_type` is the generated student/owner projection of the compatibility `role`; neither grants staff access. Only active self display fields are client writable. The private operator functions are unavailable to browser and Edge credentials. See the [records handoff](../../../instructions/ROOM_POINT_PHASE_2_STAGE_2_3_PROFILE_STAFF_RECORDS.md) and [operator runbook](../../../docs/runbooks/staff-memberships.md).
