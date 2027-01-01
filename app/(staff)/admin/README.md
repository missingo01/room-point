# Admin dashboard and isolated public preview

Routes:
- `/admin/sign-in` — existing gated staff sign-in; no credential bypass.
- `/admin` — isolated public preview while real login is disabled; existing authenticated API administration when explicitly enabled.
- `/admin/preview` — explicit public preview using fictional records and React memory only.

Anyone can open the preview. It has no production records, network capability, browser-storage authority or staff identity. All controls are simulations and reset on reload. Production admin endpoints remain authenticated, staff-authorized and audited; the preview cannot grant roles, upload, export accounts or change public availability. See [the preview boundary](../../../docs/architecture/admin-preview.md).

There is no admin registration route. This temporary demo does not create an admin identity or session. The approved staff account must be provisioned in the backend before real admin access is enabled.

Before production:
1. Configure managed authentication and email confirmation and recovery redirects for the production origin.
2. Provision the owner-approved staff identity in a server-managed membership table. Derive identity and role from validated backend records.
3. Require a validated server session and an active admin membership on every admin page and API operation.
4. Deny by default, log admin actions in an append-only audit trail, and enforce database row-level security.
5. Protect the admin origin at the edge as an additional layer; do not rely on hiding a URL or a frontend-only password.
