# Versioned API boundary

This directory intentionally contains no Next.js Route Handler. GitHub Pages is a static host and cannot execute Next.js API routes or Server Actions.

The real JSON API is the Supabase Edge Function in [`supabase/functions/api/index.ts`](../../../supabase/functions/api/index.ts), deployed under `/functions/v1/api/v1/*`. The browser selects its environment through `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_BACKEND_MODE`.

`mock` keeps the existing browser-local prototype. `staging` and `production` call the external API and surface outages instead of writing locally. Mutations require validation, authorization, rate limits, idempotency where specified, and safe error envelopes. Never mutate state through GET.
