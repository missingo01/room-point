# Account and authentication interface prototype

Routes:
- `/account` — choose Users, Sellers or Admin.
- `/sign-in` — shared user/seller sign-in interface.
- `/register/student` — student registration interface.
- `/register/owner` — seller/owner registration interface.
- `/forgot-password` and `/reset-password` — recovery interface previews.

The forms are frontend-only and do not create accounts, authenticate users, send recovery emails, or establish sessions. Do not enter real credentials. Student and seller authentication must be connected to the backend before real use. Admin registration is intentionally absent; administrators are provisioned separately by the backend.

The Stage 2.1 provider adapter is tested on disposable local Supabase. The application gate remains disabled, and the callback shows the launch notice. Demo sign-in uses the shared safe-return validator.
