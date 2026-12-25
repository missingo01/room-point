# Server application layer

This directory reserves a boundary for server-only services. The current API executes in [Supabase Edge Functions](../../supabase/functions/README.md), which access PostgreSQL and private Storage. The Pages build rejects dependencies on this directory. Frontend routes call the HTTPS API through `src/lib/backend/` and share public response types through `src/shared/contracts/`.
