# Admin access — backend provisioning required

Routes:
- `/admin/sign-in` — inactive invitation-only entry notice.
- `/admin` — inactive console notice; the former browser-local demo dashboard is no longer exposed.

There is deliberately no admin registration route or form. The future backend must provision the approved Google identity and assign its staff/admin membership out of band. A user or seller profile must never be able to self-assign or request an admin role through public forms.

Required before enabling the real console:
1. Configure managed authentication and Google OAuth callback URLs for the production origin.
2. Provision the exact owner-approved Google email in a server-managed staff membership table; do not trust an email or role supplied by the browser.
3. Require a validated server session and an active admin membership on every admin page and API operation.
4. Deny by default, log admin actions in an append-only audit trail, and enforce database row-level security.
5. Protect the admin origin at the edge as an additional layer; do not rely on hiding a URL or a frontend-only password.

Current GitHub Pages deployment is static and has no auth backend configured. These pages are intentionally non-functional until the backend is implemented. Do not enter real credentials or use the prototype for real moderation.
