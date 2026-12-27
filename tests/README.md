# Test strategy

- `unit/`: deterministic tests, including the Pages build boundary policy.
- Database policy and RLS checks live in [`supabase/tests/`](../supabase/tests/) for the Supabase CLI.
- `integration/`: migration schema assertions and synthetic row snapshots. Run both database paths with [`verify-migrations.ps1`](../scripts/verify-migrations.ps1).
- Run the API integration suite with `npm run test:api` against a loopback Supabase gateway with the Stage 1 synthetic drafts. If the gateway requires a key, set `ROOM_POINT_LOCAL_HEALTH_KEY` to the disposable local anon key for the test process. The requests still exercise anonymous access.
- Hosted API and Auth integration probes run through [`verify-stage1-environments.ps1`](../scripts/verify-stage1-environments.ps1).
- `e2e/`: browser journeys using disposable synthetic accounts and fixtures.
- Auth adapter unit tests run with `npm run test:auth`. The full provider lifecycle runs with `pwsh -NoProfile -File scripts/verify-stage2-auth.ps1` and its disposable local mail service.
- Stage 2.3 acceptance uses `pwsh -NoProfile -File scripts/verify-stage2-auth.ps1 -VerifyDatabasePolicies`. It also runs all pgTAP policies, the actual staff operator grant/revoke rehearsal, profile Data API checks and the real local Edge staff-access test. `npm run test:backend` includes six negative hosted-operator gate cases. The [operator runbook](../docs/runbooks/staff-memberships.md) records the protected workflow and rollout boundary.
- Stage 2.4 adds the authorization matrix, account/ownership/staff/state/version pgTAP checks and real Edge negative/race tests to that full harness. Integration files run serially in the isolated stack; the reply/close race itself uses simultaneous requests. The authorization Edge suite requires the full-harness workspace and is explicitly skipped by the smaller Auth-only mode. See the [Stage 2.4 handoff](../instructions/ROOM_POINT_PHASE_2_STAGE_2_4_AUTHORIZATION_PREDICATES.md).
- Stage 2.5's required gate is `npm run test:authorization`. It runs backend/Auth units and the full disposable policy/operator/real-API harness. A missing full workspace fails instead of silently skipping critical acceptance. CI uses this entry point. The [nine-requirement coverage matrix](../instructions/ROOM_POINT_PHASE_2_STAGE_2_5_AUTHORIZATION_TESTING.md) records controls, exact results and the hosted rollout boundary.

Required positive journey: owner submits → moderator approves → student discovers → student enquires → owner replies → student reads reply.

Stage 5.1 queue acceptance: `npm run test:moderation` creates a disposable local Auth/Edge/database stack,
runs all pgTAP policies and the staff operator rehearsal, then tests real queue HTTP/Data API calls.
It rejects non-loopback/non-disposable test selectors; fixtures and their private-report/contact canaries never
reach hosted projects. The same queue integration file runs in the full required `test:authorization` CI gate;
queue validators/projection tests run in `test:backend`. Real frontend login and the upload kill switch stay disabled.
See the [Stage 5.1 handoff](../instructions/ROOM_POINT_PHASE_5_STAGE_5_1_MODERATION_QUEUE.md).
