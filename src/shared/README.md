# Shared primitives

- `contracts/` holds public API response types, including listing and error data.
- `validation/` holds pure helpers that can run in the browser.

Keep these modules independent of provider clients, credentials, database models, and server-only imports.
