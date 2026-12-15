# Room Point

Room Point is a student-focused rental discovery marketplace prototype. It is designed around a simple journey: an owner submits a rental listing, a moderator reviews it, a student discovers it and sends an enquiry, and the owner replies.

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

**Demo data notice:** All eight rental listings currently shown are fictional synthetic fixtures for a Meerut / IIMT University-area demonstration. The interior photographs are illustrative Unsplash stock imagery stored locally in the repository; they do not depict the listed properties. The listings are not real properties and must not be used to arrange an actual rental. Availability labels are sample content. The prototype does not accept real user onboarding or property submissions.

## Product boundaries

The approved prototype scope covers PGs, private rooms, and whole flats/apartments. It excludes payments, subscriptions, real-time chat, booking or visit scheduling, OTP, saved lists, comparison tools, reviews, GPS/radius search, native apps, and external notifications.

Approval for publication in a future moderation workflow would not, by itself, constitute proof of property ownership.

## Technology

- Next.js App Router
- React and TypeScript
- Semantic HTML and CSS modules
- Synthetic local fixture data
- GitHub Actions for checks and GitHub Pages static hosting of the current frontend prototype

The longer-term architecture described in the blueprint anticipates Supabase for PostgreSQL, authentication, and private media storage, with Vercel as a suitable option for a future server-backed deployment. Those services are not configured in this prototype.

## Run locally

Requirements: Node.js 24 or a compatible current LTS release, and npm.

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

## GitHub Pages

The GitHub Actions deployment workflow creates a static export for the repository path `/room-point`. GitHub Pages can host the public frontend prototype only. Server-backed functionality must not be represented as working until a backend is implemented and deployed separately.

## Source of truth and documentation

The approved product blueprint is `Room_Point_Prototype_Build_Blueprint.md` (kept as the original source; do not silently modify it).

Architecture and planning documents:
- `docs/architecture/system-overview.md`
- `docs/architecture/repository-map.md`
- `docs/architecture/feature-boundaries.md`
- `docs/architecture/decisions-to-lock.md`
- `docs/roadmap.md`
- `docs/runbooks/README.md`
