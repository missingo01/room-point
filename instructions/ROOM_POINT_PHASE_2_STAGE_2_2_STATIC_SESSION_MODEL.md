# Phase 2 Stage 2.2 — Static-site session model

Stage 2.2 is complete for the approved disabled-login foundation. The model is selected, implemented and reviewed against the plan's ten session concerns. Verification below was performed on 26 December 2026 UTC. Real account access remains disabled in application code and both hosted projects.

## Decision

Use the existing Supabase browser SDK with access and rotating refresh tokens held only in a document's memory. Store only the PKCE verifier and its flow index in tab-scoped `sessionStorage`, with a ten-minute lifetime. Do not persist account tokens in `localStorage`, `sessionStorage`, IndexedDB or application cookies.

This keeps the frontend on free static GitHub Pages and uses the existing external Auth/API services. A separate cookie-managing API host would add a session service and cross-site cookie dependencies. Moving the frontend would change the agreed hosting architecture. Reconsider those alternatives if persistent login, an HttpOnly credential boundary or stronger immediate revocation becomes a product requirement.

The implementation is `src/features/auth/session.ts`. `src/lib/backend/client.ts` supplies its options to the SDK, and the Auth facade passes the same store to `createAuthProvider()`. The application gate is still the fixed `realLoginEnabled = false`. No public environment variable enables it.

## Frozen session contract

| Concern | Implemented/reviewed behavior |
| --- | --- |
| Token lifetime | Access-token policy is 3,600 seconds. It is explicit in ordinary local and disposable Auth configuration, and the disposable provider returned that lifetime. Refresh tokens rotate through Supabase. There is no application claim of a Free-plan absolute or inactivity timeout. No hosted user token was minted for this review. |
| Refresh | When the gate is enabled in the disposable harness, the SDK refreshes proactively and serializes its refresh work. Browser foreground/visibility handling belongs to the SDK. Session reads can also renew expiring tokens. Refresh rejection ends the usable session. A near-expiry scheduling test rotated real disposable provider tokens. |
| Storage | Session JSON and user data stay in a closure-owned memory map. Only validated PKCE strings and a bounded flow index may enter a namespaced tab-storage record. Namespace includes the provider origin and Pages application path. Reads prune expired/malformed records without extending their lifetime. The adapter never reads or writes `localStorage`. |
| XSS | Active same-origin malicious JavaScript can steal in-memory credentials, capture a verifier or act as the user. Memory storage reduces persistence and accidental exposure, and does not provide an HttpOnly boundary. All applications under `missingo01.github.io` share an origin. Namespacing is organizational isolation, not an access-control boundary. |
| Logout | Explicit logout and completed password recovery request global provider logout. Successful logout revokes refresh access across sessions. Local memory and pending verifier records are cleared even when global logout fails. Further late session writes are rejected until a new interactive sign-in or validated callback attempt. Failure is reported as `AUTH_UNAVAILABLE` because remote revocation is unconfirmed. |
| Multiple tabs | Each document has independent tokens and a fresh SDK storage/channel key. Ordinary separate tabs do not share login state or refresh tokens. Successful global logout revokes their refresh access, and they can retain UI state/access tokens until their next provider check or expiry. No immediate cross-tab UI synchronization is promised. |
| Revocation | Already issued access tokens can remain usable until expiry. Disabling/deleting an account is also checked through provider user validation. Closing/reloading a tab loses its local token copy and does not revoke the provider session or a stolen copy. Server-side authorization remains mandatory for every protected resource. |
| Recovery | Confirmation and recovery retain only PKCE state across a full document redirect. The callback must have access to the originating tab's verifier within ten minutes. An independent tab/device or expired/missing verifier requires restarting the flow. Some browser tab-duplication/opener operations copy tab storage, so tab identity is not a security boundary. The callback/recovery UI remains inactive until launch integration. |
| Browser privacy modes | In-memory sessions do not require Web Storage. If tab storage is denied/full, an account-link write fails with a safe storage error before the provider request. There is no fallback to persistent token storage. A link with missing/corrupt storage fails closed. Chromium denial was simulated and tested; Safari/Firefox private modes were not tested. |
| Cross-origin requests | The external API receives a bearer token when available and a publishable key. `apiFetch()` forces `credentials: "omit"`, `cache: "no-store"` and `redirect: "error"`. It does not rely on cookies or automatically replay failed mutations after login. Exact environment CORS origins and callback/return allowlists remain in force. |

Next client navigation can retain the module singleton. A full reload, hard navigation or new independent tab requires signing in again. A suspended document restored from browser back/forward cache can retain memory, so browser lifecycle events are not a reliable logout or remote revocation mechanism. There is no remember-me option in this model.

## Security review record

**Disposition — approved for the Stage 2.2 static-frontend session foundation, with the risks above recorded.** This is a code and threat-model review performed during implementation, not an independent audit or permission to enable real-user onboarding.

| Finding | Review result and evidence |
| --- | --- |
| SDK defaults could persist tokens | Closed. The custom adapter is explicit. `persistSession: true` selects that adapter only in enabled tests, and never selects default browser storage. Session-shaped JSON is rejected from PKCE slots. Storage unit tests and actual provider integration verify the boundary. |
| SDK notifications could mix tab identities | Closed for ordinary independent documents. Supabase JS/Auth JS 2.121.0 creates its automatic BroadcastChannel from `storageKey` and emits session events on it. Each document gets an unshared UUID key. Stable verifier storage is mapped separately. The SDK still emits on its private document channel; this is not a defense against malicious same-origin code. Re-review this behavior on SDK upgrades. |
| Redirect destroys memory-only PKCE | Closed. SDK verifier slot/index keys are normalized into the stable, project/path-scoped record. Real confirmation and recovery tests dispose the original client and construct a new one before exchange. The provider consumes each code once. |
| Expired/corrupt/blocked verifier state | Closed. Ten-minute expiry, shape validation, bounded records and storage failure paths are covered by deterministic unit tests and two browser acceptance cases. Expired records are removed on access; tab closure cleanup remains browser controlled. |
| Logout failure falsely appears successful | Closed. A simulated failed global logout clears local state, rejects late writes, completes a tokenless local SDK logout, and returns a failure for unconfirmed provider revocation. A new interactive login can use the store again. |
| Persistent attacker access / delayed revocation | Accepted limitation of a browser-held bearer model. A stolen refresh token can outlive its original document until provider revocation/reuse controls intervene. Access-token expiry is not immediate revocation. Stronger guarantees require a changed architecture or additional backend session enforcement. |
| XSS and shared Pages origin | Accepted architectural risk. Treat all same-origin code as trusted, preserve React text escaping and the credential-free static artifact, and keep privileged services external. Inspection found no raw HTML/eval sinks in `app/` or `src/`. A compromised dependency or arbitrary script execution still compromises browser identity. |
| Launch activation could bypass the review boundary | Closed for this change. The fixed gate, inactive public forms/callback, disabled hosted providers/signup, and no privileged Pages credentials were retained. Live hosted probes and the existing zero-Auth-request browser test passed. |

The chosen architecture does not require paid session features or a new hosting service. Before the separately authorized login launch, verify the hosted JWT lifetime against the 3,600-second policy, configure the approved Google clients, finish frontend session/profile/authorization integration, and run the plan's full security/privacy launch gate. Those are activation/later-stage requirements; this change does not configure Google or onboard accounts.

Review references were checked against the implementation on 26 December 2026. [Supabase sessions](https://supabase.com/docs/guides/auth/sessions) explains provider session/refresh semantics. [Supabase sign-out](https://supabase.com/docs/guides/auth/signout) explains revocation limits. [Supabase PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) documents verifier-dependent code exchange. [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) warns against account-token persistence in Web Storage. Installed Next.js static-export and client-directive guides were also read.

## Verification evidence

| Check | Result |
| --- | --- |
| `npm run test:auth` | Passed all 11 tests, including eight session-model cases. The actual SDK also rejected blocked signup storage before any request and cleared its session/emitted logout after a simulated remote `503`. |
| `pwsh -NoProfile -File scripts/verify-stage2-auth.ps1` | Passed all nine lifecycle cases, plus the parent suite. Includes actual provider confirmation/recovery across new clients, 3,600-second tokens, manual and proactive refresh, independent-session global revocation, reload loss, and account bans. Disposable synthetic data only. |
| `npm run test:e2e -- --workers=2` | All 46 Chromium tests passed. Includes reload/tab/blocked-storage cases and the existing inactive-form/callback test with zero Auth requests. The test-only module harness is outside the application and static artifact. |
| Lint / TypeScript / normal Next build | Passed. |
| Static Pages export / route / module / environment gates | Passed. Ten required static routes, five boundary regression tests, 39 browser chunks and 291 exported files verified. No server-only modules or privileged credentials in the Pages artifact. |
| Environment config / backend validation | Repository environment checks and both existing backend validation cases passed. No SQL migration changed. |
| Read-only hosted checks | Staging and production Auth/API health `200`. Signup, email and Google disabled. Public browse empty, anonymous protected route denied, exact-origin CORS passed. Public verification keys remained in process memory and were cleared afterward. |

No migration, hosted configuration change or deployment is required for this stage. The Auth CI job now picks up the additional unit and integration cases, and the existing browser job discovers the two new Chromium cases. These workflow checks were run locally; a new hosted CI result is not claimed.

## Handoff

The next stage is 2.3, profile and staff membership records. Keep real login disabled. Use this handoff and the updated `Decisions.md` and `FLOW.md` as the session contract. Do not persist account tokens to add remember-me behavior without reopening this decision. The baseline parent for this change is local commit `c7d3f1b`.
