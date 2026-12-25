# Developer scripts

Place safe, repeatable local/test utilities here. Database reset scripts must refuse non-disposable targets. No production destructive scripts should be added.

`verify-migrations.ps1` checks migration history and runs fresh and upgrade rehearsals against newly created local Supabase databases. [Migration runbook](../docs/runbooks/migrations.md)
