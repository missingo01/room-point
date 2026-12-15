# Repository map

```text
app/                         Next.js routes and route handlers
  (public)/listings/          Public listing browse/detail
  (auth)/sign-in/             Authentication entry point
  (student)/my/enquiries/     Student enquiry history
  (owner)/owner/listings/     Owner listing dashboard
  (owner)/owner/enquiries/    Owner enquiry inbox
  (staff)/moderation/         Staff moderation surfaces
  api/v1/                     Versioned JSON API
src/
  features/                   Feature-owned UI, schemas and workflows
    listings/
    enquiries/
    moderation/
    auth/
    media/
  server/                     Server-only application layer
    services/
    repositories/
    auth/
    telemetry/
  shared/                     Cross-feature stable contracts
    schemas/
    contracts/
    ui/
supabase/
  migrations/                 Versioned database migrations
  tests/                      Database policy/invariant tests
  seed.sql                    Synthetic local/test fixtures (to be added)
tests/
  unit/
  integration/
  e2e/
.github/workflows/            CI, preview and release workflows
docs/
  architecture/
  runbooks/
scripts/                      Safe developer/test scripts
public/images/                Non-sensitive static assets only
```

Keep feature-specific business rules inside their feature boundary. Put cross-cutting primitives in `src/shared` only when genuinely shared.