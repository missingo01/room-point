# GitHub Actions workflows

Planned workflows from the blueprint:

- `ci.yml`: lint, format, typecheck, unit tests, disposable database reset/seed, migrations, integration/RLS tests, build and Playwright checks.
- `deploy-preview.yml`: trusted internal PR preview only after CI succeeds; isolated preview configuration and hosted smoke tests.
- `release.yml`: approved dispatch from a validated main SHA, protected migration/deployment, smoke tests and rollback decision.

Workflow YAML is intentionally not enabled until runtime, package manager, scripts, secrets and environment protections are selected.