# Authentication feature

Owns session integration, identity resolution, role/profile access and authorization helpers. Identity and roles must be validated server-side; never trust submitted user IDs or role fields.

`provider.ts` implements the Supabase Auth operations and shared redirect validation. The app entry point is `src/lib/backend/auth.ts`. Account access remains disabled. The [Stage 2.1 handoff](../../../instructions/ROOM_POINT_PHASE_2_STAGE_2_1_AUTH_FOUNDATION.md) records the local tests and activation boundary.
