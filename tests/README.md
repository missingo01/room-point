# Test strategy

- `unit/`: deterministic tests, including the Pages build boundary policy.
- Database policy and RLS checks live in [`supabase/tests/`](../supabase/tests/) for the Supabase CLI.
- `integration/`: migration schema assertions and synthetic row snapshots. Run both database paths with [`verify-migrations.ps1`](../scripts/verify-migrations.ps1).
- Hosted API and Auth integration probes run through [`verify-stage1-environments.ps1`](../scripts/verify-stage1-environments.ps1).
- `e2e/`: browser journeys using disposable synthetic accounts and fixtures.

Required positive journey: owner submits → moderator approves → student discovers → student enquires → owner replies → student reads reply.
