# Media feature

Owns listing photo upload authorization, staging/finalization, MIME/byte/dimension checks, server-side re-encoding, metadata stripping, private delivery and orphan cleanup.

Browser entry: `listing-image.tsx` accepts a media ID and fixed variant, or an allowlisted local demo asset. `delivery.ts` validates runtime signed responses, downloads bounded normalized JPEGs without caching/referrers/credentials and exposes only temporary blobs. Its lifecycle revokes/aborts on expiry, tab changes and disposal, with fail-closed placeholders. Server processing remains under `supabase/functions`; never import it into the client graph. Real login stays disabled. See the Stage 4.4 handoff for verified scope.
