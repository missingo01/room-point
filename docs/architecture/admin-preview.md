# Public admin preview

The owner approved a no-login administration preview while production data stays protected. `/admin` renders the preview while real login is disabled; `/admin/preview` is an explicit preview route in every mode. When real login is explicitly enabled in a real backend mode, `/admin` returns to the existing session/profile/staff-authorized API workspace.

`AdminPreview` imports only React, Next links, its stylesheet and the isolated reducer. All records have `synthetic-*` identifiers and no contact details. Decisions, account-state changes and maintenance toggles affect React memory only and reset on document reload. They cannot authenticate, provision staff, modify production, write browser storage or send network requests. Static asset loads and navigation remain ordinary browser behavior.

Production admin endpoints and RLS are unchanged. The preview grants no privilege and is not a substitute for staff provisioning or real authentication. Role changes, account export and upload controls stay disabled. Before real onboarding, provision reviewed staff through the existing protected workflow and complete the owner-held SMTP/privacy/support gates.
