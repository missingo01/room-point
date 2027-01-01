# Prelaunch security and privacy review

Scope: backend payload `d4de616` and production API-mode Pages payload `6613e5f`, with real login/signup/providers/uploads disabled. The backend and Pages protected deployments have completed. A later admin-preview/operations follow-up must pass its own source-bound checks before deployment.

| Boundary | Verification and result |
| --- | --- |
| Static hosting | All 302 served files match the approved Pages artifact. Export has no server artifact, privileged key or private media capability; 250 static documents passed private-media scanning. |
| Public discovery | Live residential/shop empty inventory, query/base-path navigation and missing-listing states passed without synthetic fallback. Production public/API/database reads return 200. |
| Authentication/session | Login UI is closed and has no password input. Hosted signup/providers remain off. The memory-only session model, PKCE exception, expiry/sign-out and redirect validation have existing exact-source CI/disposable acceptance. |
| Authorization/IDOR | Production passed 978 rollback-only policy assertions, exact deployed source checks and direct invalid/anonymous/private-table denials. No frontend role flag grants staff access. |
| Browser requests | Bearer transport omits ambient cookies, validates envelopes, uses no-store, bounded deadlines and safe read retries. CORS is the exact production origin; untrusted preflight has no grant. |
| XSS/injection | Existing authenticated browser acceptance verifies hostile text is rendered as text. Typed queries, bounded JSON bodies, bound database arguments and role/resource/version predicates retain their accepted unit/integration/RLS evidence. |
| Media | Private buckets, quarantine/validation/re-encoding, signed capability rules and security acceptance are deployed. Upload gate remains false and the anonymous owner editor exposes no file input. |
| Audit/privacy | All 451 original production audit rows retain every original field; added legacy envelopes are independently verified. Public exports contain no private records. Redacted operational logs omit bearer credentials, signed URLs and message bodies. |
| Recovery | Verified encrypted pre/post production exports exist. Portable logical recovery passed locally against production: 60 tables, 23 migrations, sequences and compared function/RLS/owner/grant definitions matched in an isolated no-network container. Production had zero Storage objects. Off-site upload/custody, GitHub-hosted recovery and real-photo provider reimport remain unproven; neither an encrypted file nor a workflow definition alone counts as those acceptance steps. |
| Accessibility | Live mobile directory fits the viewport and keyboard focus reaches navigation. Existing browser cases cover labels, mobile/error/session states. The new preview has focused memory/network isolation and mobile tests. |

Owner decisions: SMTP will be configured by the owner later. Google is excluded. The no-login admin preview must use explicitly fictional records and preserve all production API/RLS authorization. Real staff provisioning, private customer-support readiness, approved policy text and responsible-operator onboarding remain launch decisions; a public preview cannot substitute for those controls.

Technical release acceptance is complete for the deployed closed-gate scope. No real-user pilot, legal-compliance certification, third-party audit or external-provider restore is inferred from these checks.
