# Room Point Phase 2 Stage 2.1 authentication foundation

Stage 2.1 is complete for the approved disabled-login scope. It implements the Supabase provider operations behind the disabled account-access entry point. Real sign-in, registration, password recovery, and automatic callback handling remain disabled in the application. Google and hosted email sign-in and public signup stay disabled. The frontend continues to use its demo session.

## Implemented operations

| Plan requirement | Implementation |
|---|---|
| Sign-up | Validates email, password, display name, and the student or owner account type. Requests provider confirmation using the exact application callback URL. |
| Sign-in | Uses Supabase password authentication and checks the returned session with the provider's user endpoint. Invalid credentials and unconfirmed email have safe application errors. |
| Sign-out | Requests Supabase local-session logout and clears the recovery context. The integration test verifies that its refresh token is rejected afterward. |
| Password recovery | Sends a fixed application recovery redirect and returns neutral text for eligible and unknown accounts. Password changes require a successful recovery callback. The provider session is cleared after the change. |
| Session refresh | Uses the provider SDK, returns the validated renewed session, and maps missing or invalid sessions to an expiry error. |
| Email verification | Consumes the provider confirmation email through a single-use PKCE authorization code. The test captures the email locally and exchanges the actual callback code. |
| Disabled account | Rejects a provider-deleted or banned user when validating the session. Tests exercise provider bans against existing sessions and new login attempts. |
| Session expiry | Rejects expired sessions, maps provider refresh failures, and clears invalid session state. |
| Redirect validation | Builds exact callback and recovery paths from the approved application URL. Production requires HTTPS, callbacks accept the static export's trailing slash, and return destinations are limited to named public, student, and owner areas. |

## Entry points and boundaries

- `src/features/auth/provider.ts` contains the provider adapter, application errors, redirect validation, and the fixed `realLoginEnabled = false` gate.
- `src/lib/backend/auth.ts` is the application entry point. It rejects access before constructing the provider while the gate is off.
- `src/lib/backend/client.ts` configures PKCE, skips automatic URL handling, and keeps persistence and background refresh off while login is disabled.
- The current Auth forms keep their preview behavior. The demo shortcut reuses the redirect validator. The callback route displays the launch notice.

The provider factory accepts an explicit client so the disposable harness can exercise real provider calls. The harness rejects hosted gateway URLs, creates synthetic `example.test` identities, captures email in its local mail service, and removes its project afterward. The test service key exists only in the child process.

The subsequent [Stage 2.2 review](ROOM_POINT_PHASE_2_STAGE_2_2_STATIC_SESSION_MODEL.md) selects the session model and adds redirect-surviving PKCE, independent-document tests and global logout. The original Stage 2.1 tests described below used in-memory sessions and consumed the local email callback with the originating client. Previously issued access tokens can remain valid until expiry after logout. [Supabase sign-out behavior](https://supabase.com/docs/guides/auth/signout)

## Verification

Run the following from the repository root. PowerShell 7.4, Docker, and the repository dependencies are required for integration.

```powershell
npm run test:auth
pwsh -NoProfile -File scripts/verify-stage2-auth.ps1
```

The dedicated Auth CI job runs these same commands. Existing frontend, migration, RLS, API, and security jobs keep their own checks. The provider adapter calls the installed Supabase SDK. Static GitHub Pages uses the external provider boundary. [Supabase password authentication](https://supabase.com/docs/guides/auth/passwords) · [PKCE callback exchange](https://supabase.com/docs/reference/javascript/auth-exchangecodeforsession)

## Verified results — 26 December 2026 UTC

- Three Auth unit tests passed. They check the disabled gate makes zero provider requests, allowed and rejected return destinations, expired sessions, invalid callbacks, and rejection of the admin registration account type.
- The disposable integration suite passed all seven lifecycle cases. These include a confirmation email and single-use PKCE callback, the trailing slash used by static Pages, a renewed refresh token, recovery before password changes, a neutral recovery response, revoked refresh access after logout, and bans affecting both an existing session and a new login.
- All 44 browser acceptance tests passed. The new browser test submitted preview sign-in and recovery forms and visited a callback URL, then confirmed zero requests to the Auth API.
- Lint, TypeScript, the normal Next.js build, and the static Pages build passed. The required static routes and Pages module and environment checks passed.
- Read-only hosted probes passed for staging and production. Auth and Room Point API returned HTTP `200`. Both retained disabled public signup, email and Google sign-in, empty public browse, anonymous denial, and their configured CORS behavior.

The tests and workflow definition were verified locally. The dedicated CI Auth job is ready to run when this change set is published. The user's local backend-plan corrections were preserved in the same change set.
