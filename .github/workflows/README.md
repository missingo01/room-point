# GitHub Actions workflows

- `ci.yml` runs separate frontend, backend, and security jobs. The database jobs use disposable Supabase instances and synthetic fixtures. The migration job prints the applied versions. [Migration runbook](../../docs/runbooks/migrations.md)
- `deploy-pages.yml` rebuilds the exact successful push CI commit from `main`. It verifies the Pages artifact before upload and requires review in the `github-pages` environment before publication.
- `deploy-backend.yml` runs CI before releasing to staging or production from `main`. Production requires owner approval. The default rehearsal mode requests approval without using provider credentials. [Stage 1.5 handoff](../../instructions/ROOM_POINT_PHASE_1_STAGE_1_5_PROTECTED_CI.md)

CI and Pages release use `npm run build:pages` and `npm run verify:pages` for the mock static artifact. The standard `npm run build` remains available for browser tests and local development. [Pages build handoff](../../instructions/ROOM_POINT_PHASE_1_STAGE_1_3_REPOSITORY_BOUNDARIES.md)
