# Test strategy

- `unit/`: deterministic tests, including the Pages build boundary policy.
- Database policy and RLS checks live in [`supabase/tests/`](../supabase/tests/) for the Supabase CLI.
- `integration/`: migration schema assertions and synthetic row snapshots. Run both database paths with [`verify-migrations.ps1`](../scripts/verify-migrations.ps1).
- Run the API integration suite with `npm run test:api` against a loopback Supabase gateway with the Stage 1 synthetic drafts. If the gateway requires a key, set `ROOM_POINT_LOCAL_HEALTH_KEY` to the disposable local anon key for the test process. The requests still exercise anonymous access.
- Hosted API and Auth integration probes run through [`verify-stage1-environments.ps1`](../scripts/verify-stage1-environments.ps1).
- `e2e/`: browser journeys using disposable synthetic accounts and fixtures.
- Auth adapter unit tests run with `npm run test:auth`. The full provider lifecycle runs with `pwsh -NoProfile -File scripts/verify-stage2-auth.ps1` and its disposable local mail service.
- Stage 2.3 acceptance uses `pwsh -NoProfile -File scripts/verify-stage2-auth.ps1 -VerifyDatabasePolicies`. It also runs all pgTAP policies, the actual staff operator grant/revoke rehearsal, profile Data API checks and the real local Edge staff-access test. `npm run test:backend` includes six negative hosted-operator gate cases. The [operator runbook](../docs/runbooks/staff-memberships.md) records the protected workflow and rollout boundary.

Required positive journey: owner submits → moderator approves → student discovers → student enquires → owner replies → student reads reply.
