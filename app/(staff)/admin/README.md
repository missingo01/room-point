# Admin console prototype

Routes:
- \`/admin/sign-in\`
- \`/admin\`

The interface includes website name/tagline/logo URL/accent/maintenance preview settings, synthetic seller approval records, and listing approval decisions. Listing decisions update the owner demo store in the same browser; published Shop-type owner listings are visible in the separate Shops for Rent demo page.

This is not a secure admin system. The sign-in route only opens a clearly labeled demo session; it does not authenticate a person or protect the dashboard. All state is browser-local and can be modified by the browser user. The logo URL is preview-only. Maintenance mode is not enforced on public routes. Production requires provisioned admin identities, server-side authorization, persistent settings, audit records, seller verification and transactional moderation APIs.
