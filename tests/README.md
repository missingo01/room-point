# Test strategy

- `unit/`: deterministic business rules, validation, formatting and state transitions.
- `integration/`: HTTP contracts, database behavior, RLS, migrations and authorization boundaries.
- `e2e/`: browser journeys using disposable synthetic accounts and fixtures.

Required positive journey: owner submits → moderator approves → student discovers → student enquires → owner replies → student reads reply.
