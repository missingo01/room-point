# Admin dashboard — temporary public demo

Routes:
- `/admin/sign-in` — opens the clearly labelled browser-only demo entry.
- `/admin` — temporary public demo dashboard with website preview settings, synthetic seller approvals, and local owner-listing review controls.

**This is not authenticated or access-controlled. Anyone who knows the public GitHub Pages URL can open the demo.** Do not enter real customer data, real seller information, credentials, or use it for production moderation. Changes are stored only in the visitor's browser localStorage and are not shared with other visitors or reflected in the deployed public site.

There is no admin registration route. This temporary demo does not create an admin identity or session. The approved staff account must be provisioned in the backend before real admin access is enabled.

Before production:
1. Configure managed authentication and email confirmation and recovery redirects for the production origin.
2. Provision the owner-approved staff identity in a server-managed membership table. Derive identity and role from validated backend records.
3. Require a validated server session and an active admin membership on every admin page and API operation.
4. Deny by default, log admin actions in an append-only audit trail, and enforce database row-level security.
5. Protect the admin origin at the edge as an additional layer; do not rely on hiding a URL or a frontend-only password.
