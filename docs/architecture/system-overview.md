# System overview

## Application shape

Room Point v1 is a single Next.js App Router application organized as a modular monolith. Do not split it into microservices.

## Proposed runtime and services

- Next.js App Router on the Node runtime.
- TypeScript/JavaScript, semantic HTML and CSS.
- Supabase Auth for identity.
- Supabase-managed PostgreSQL for relational data, policies and transactions.
- Supabase private object storage for listing photos.
- GitHub Actions for validation and controlled release.
- Vercel for web previews and the proposed web deployment target.

Provider support, limits, and production suitability must be verified before relying on a feature.

## Dependency direction

UI or HTTP adapter → application service → repository or approved database function → storage.

Features may share contracts, types and validators; they must not depend on one another's internal tables. Server-rendered pages call shared server-side read services, not their own HTTP routes.

## Trust boundaries

- Browser input is untrusted.
- Identity is derived from a server-validated auth session.
- Roles and user IDs supplied in forms are never proof of identity or privilege.
- PostgreSQL RLS is an additional authorization boundary.
- Public listing reads use an explicit projection of approved fields only.
- Private photo objects require short-lived access after visibility/ownership checks.
- Service credentials remain server-side and out of preview/browser contexts.

## Prototype boundary

Use synthetic data only. This architecture does not authorize deployment to real users, paid services, or a real-world pilot.