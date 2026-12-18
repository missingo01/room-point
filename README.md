# Room Point

Room Point is a student-focused rental discovery marketplace prototype. It is designed around a simple journey: an authorized owner submits a rental listing, a moderator reviews it, a student discovers it and sends an enquiry, and the owner replies.

## Current project status

**Frontend prototype — not a live rental marketplace.**

Implemented:
- Home page at `/`.
- Explore Listings page at `/listings` with locality search, PG / private room / apartment category, minimum and maximum monthly rent, meals availability, recent / price sorting, clear filters, and pagination.
- Filter and pagination state is serialized into the URL so a copied link or refresh restores the selected search.
- Listing cards include cover photography, category, locality, monthly rent, description, availability label, and an in-page details preview.
- Responsive page styling and local image assets.

Not yet implemented:
- Real user accounts, authentication, authorization, or production database.
- Owner listing submission and editing workflows.
- Moderation and reporting workflows.
- Student enquiry submission and owner replies.
- Real property verification, live availability, or notifications.

**Demo data notice:** All eight rental listings currently shown are fictional synthetic fixtures for a Meerut / IIMT University-area demonstration. Interior photographs are illustrative stock imagery and do not depict the listed properties. Listings are not real properties and must not be used to arrange an actual rental. Availability labels are sample content. The prototype does not accept real user onboarding or property submissions.

## Product boundaries

The approved prototype scope covers PGs, private rooms, and whole flats/apartments. It excludes payments, subscriptions, real-time chat, booking or visit scheduling, OTP, saved lists, comparison tools, reviews, GPS/radius search, native apps, and external notifications.

Approval for publication in a future moderation workflow would not, by itself, constitute proof of property ownership.

## Technology and deployment

- Next.js App Router on the Node.js runtime.
- React and TypeScript, semantic HTML and CSS Modules.
- Node.js 24 and npm 11.6.0 are pinned by the project runtime contract.
- GitHub is the source repository and GitHub Actions runs CI validation.
- Vercel is the intended preview and web deployment platform.
- Supabase is the planned managed PostgreSQL, authentication, and private object-storage provider; it is not yet connected.

The application uses standard Next.js routing and build output. There is no GitHub Pages base path, static-export setting, Python runtime, or Python backend.

## Run locally

Requirements: Node.js 24 and npm 11.6.0.

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

## Quality checks

```bash
npm run lint
npm run typecheck
npm run build
```

GitHub Actions runs these checks on pull requests and pushes to `main`. Vercel deployment should be connected to the GitHub repository so Vercel owns preview and production builds. Do not deploy from GitHub Pages.

## Environment configuration

Copy `.env.example` to `.env.local` for local development. The Supabase values are placeholders until a Supabase project is deliberately provisioned. Never commit real credentials. Production and preview secrets must be configured in their respective Vercel environments; service-role or database credentials must remain server-only.

## Source of truth and documentation

The approved product blueprint is `Room_Point_Prototype_Build_Blueprint.md` (kept as the original source; do not silently modify it).

Architecture and planning documents:
- `docs/architecture/system-overview.md`
- `docs/architecture/repository-map.md`
- `docs/architecture/feature-boundaries.md`
- `docs/architecture/decisions-to-lock.md`
- `docs/roadmap.md`
- `docs/runbooks/README.md`

This repository currently contains the public synthetic-data frontend only. Real-user onboarding, production data, paid services, and a real-world pilot are not authorized by this prototype specification.
