# GitHub Actions workflows

- `ci.yml` runs separate frontend, backend, and security jobs. The database jobs use disposable Supabase instances and synthetic fixtures. The migration job prints the applied versions. [Migration runbook](../../docs/runbooks/migrations.md)
- The Auth job tests the disabled application gate and exercises confirmation, recovery, refresh, logout, and disabled accounts in a disposable local project. [Stage 2.1 handoff](../../instructions/ROOM_POINT_PHASE_2_STAGE_2_1_AUTH_FOUNDATION.md)
- `deploy-pages.yml` rebuilds the exact successful push CI commit from `main`. It verifies the Pages artifact before upload and requires review in the `github-pages` environment before publication.
- `deploy-backend.yml` runs CI before releasing to staging or production from `main`. Production requires owner approval. The default rehearsal mode requests approval without using provider credentials. [Stage 1.5 handoff](../../instructions/ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md)

The required Pages CI job uses `npm run test:discovery:pages` for staging/production-preview/invalid/missing/mock static exports, retaining PIMG-01–08, then `npm run verify:pages`. The Pages release rebuilds/verifies the forced-mock artifact using `npm run build:pages` and `npm run verify:pages`. The standard `npm run build` remains available for browser tests and local development. [Pages build handoff](../../instructions/ROOM_POINT_PHASE_1_STAGE_1_3_REPOSITORY_BOUNDARIES.md)

Protection checkpoint (30 December 2026): `main` has no classic branch protection or active rulesets. Deployment protection comes from the fourteen CI dependencies, main-only environment policies and required owner review for `github-pages` and production; existing self-review is allowed. No branch-level required-check enforcement is claimed. [Stage 6.2 publication evidence](../../instructions/evidence/PHASE_6_STAGE_6_2_PUBLICATION.json).
