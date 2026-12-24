# Room Point Execution Flow

This file documents how code execution moves between entry points, components, adapters, functions, and data stores. Update it whenever a meaningful route, function, integration, or control-flow change is made.

## Runtime entry points

### Development and build

1. `npm run dev` starts the Next.js development server through `next dev`.
2. `npm run build` compiles the Next.js application as the static GitHub Pages artifact.
3. `npm run lint`, `npm run typecheck`, and `npm run test:e2e` validate the repository through the scripts in `package.json`.
4. The production frontend entry point is a browser-loaded static page from GitHub Pages. GitHub Pages does not execute backend code.

### Next.js page entry points

- `app/(public)/listings/page.tsx` renders public listing discovery.
- `app/(auth)/auth-form.tsx` handles sign-in, registration, password recovery, password updates, Google OAuth, and the clearly labelled local demo session.
- `app/(student)/student/enquiry-composer.tsx` handles enquiry creation for a student and chooses real or mock behavior.
- Other App Router pages render the student, owner, moderator, and public UI surfaces. Their backend interaction should go through shared adapters rather than direct database access.

## Frontend mode selection

1. A browser bundle loads `src/lib/backend/config.ts`.
2. `NEXT_PUBLIC_BACKEND_MODE` selects `mock`, `staging`, or `production`; any unsupported or missing value becomes `mock`.
3. `isRealBackend` is true only for `staging` or `production`.
4. Real mode requires `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; `assertBackendConfiguration()` throws when a required value is absent.
5. Mock mode continues to use the existing browser-local demo workflows. Real mode must not silently fall back to mock data when the API is unavailable.

## Authentication flow

```text
AuthForm
  -> src/lib/backend/auth.ts
  -> src/lib/backend/client.ts
  -> Supabase browser client
  -> Supabase Auth HTTPS endpoint
  -> persisted browser session / auth redirect
```

- `signInWithPassword()` calls Supabase Auth password sign-in.
- `signUpWithPassword()` sends the full name and selected `student`/`owner` role as signup metadata and supplies the `/auth/callback` redirect.
- `signInWithGoogle()` starts the Google OAuth redirect flow.
- `sendPasswordReset()` supplies the `/reset-password` redirect.
- `getSupabaseBrowserClient()` creates one browser client, persists the session, refreshes tokens, and detects sessions in the URL.

## Public listings flow

```text
ListingsPage
  -> fetchPublicListings() in src/lib/backend/listings.ts
  -> apiFetch() in src/lib/backend/api.ts
  -> getSupabaseBrowserClient().auth.getSession()
  -> fetch(`${NEXT_PUBLIC_API_BASE_URL}/v1/listings`)
  -> Supabase Edge Function API
  -> publicListings()
  -> published listings query
  -> JSON data/meta response
  -> ListingsPage filters, sorts, and renders
```

In mock mode, the page uses synthetic fixtures and browser-local dynamic listings instead of making the API request. In real mode, an unavailable API produces an explicit unavailable state and does not substitute mock listings.

## Student enquiry flow

```text
EnquiryComposer.submit()
  -> validate message and student session
  -> apiFetch(`/v1/listings/{id}/enquiries`)
  -> attach Supabase bearer token, publishable key, request ID, and idempotency key
  -> Edge Function authenticated()
  -> requireRole(student)
  -> checkRateLimit()
  -> createEnquiry()
  -> PostgreSQL create_enquiry RPC
  -> audit_events insert
  -> JSON success/error envelope
  -> EnquiryComposer success or error state
```

The database RPC enforces the active-enquiry and idempotency invariants. Mock mode instead writes synthetic records to browser `localStorage` and never sends a real message.

## Edge Function request flow

1. Supabase invokes `supabase/functions/api/index.ts` through `Deno.serve()`.
2. `responseHeaders()` applies the allowlisted CORS response headers.
3. `OPTIONS` requests return a 204 preflight response.
4. The function normalizes the path by removing `/api` and trailing slashes.
5. `clients()` creates the server-side Supabase admin client using protected function secrets.
6. `authenticated()` validates an optional or required bearer token through Supabase Auth.
7. The route dispatch selects public listings, listing detail, signed media, student enquiries, owner enquiries/replies, reports, health, or staff moderation behavior.
8. Business handlers validate input, enforce role/resource rules, apply rate limits and idempotency where required, then query PostgreSQL or call approved RPCs.
9. `ok()` returns `{ data, meta }`; `fail()` returns `{ error }` with a stable code, message, details object, and request ID.
10. Unexpected errors are logged server-side and returned as a generic `INTERNAL_ERROR` response.

## Storage access flow

1. A client requests a media resource through the signed-media API route.
2. The Edge Function loads the media record and related listing.
3. It permits access only when the media is approved for a published listing or the requester owns the listing.
4. It asks the private Storage bucket for a 60-second signed URL.
5. The API returns the signed URL; the browser never receives a public bucket or service-role credential.

## Data and authorization flow

```text
Browser input
  -> frontend validation
  -> external Edge Function
  -> bearer-token validation
  -> role/resource checks
  -> PostgreSQL constraints + RPCs + RLS boundary
  -> audit/rate/idempotency records
  -> filtered JSON response
```

The browser is never the authority for identity, role, ownership, moderation, privacy, or idempotency. The API and database must independently enforce those boundaries.

## Documentation update rule

When a code change adds or changes a call path, update the relevant flow section and add the reasoning to [`Decisions.md`](Decisions.md) in the same change set.

## Environment startup flow

```text
npx supabase start
  -> Docker containers from supabase/config.toml
  -> PostgreSQL/Auth/REST/Storage/Edge Runtime/Studio/Mailpit
  -> apply versioned migrations
  -> run supabase/seed.sql
  -> local URLs on ports 54321–54324
```

The local stack is disposable and uses synthetic data. Staging and production are separate Supabase projects; their public API URLs are selected through environment variables, while project keys, database URLs, OAuth secrets, function secrets, logs, and backup artifacts remain outside the repository.

