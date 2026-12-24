# Room Point — Phase 0 hosted-state verification

**Verification date:** 23 December 2026  
**Organization:** `Roommx` — Free plan  
**Region selected for both projects:** South Asia (Mumbai), `ap-south-1`  
**Evidence source:** authenticated Supabase Dashboard project-creation and project-overview screens; no secrets copied or stored.

## Provisioned project evidence

| Environment | Project | Reference | URL | Observed state |
|---|---|---|---|---|
| Staging | Room Point Staging | `ggoqxphkqmivoikxolgt` | `https://ggoqxphkqmivoikxolgt.supabase.co` | Project creation completed in Free organization and Mumbai region; dashboard later loaded the project overview. A later overview refresh remained on `Checking…`, so runtime health should be rechecked before deployment. |
| Production | Room Point Production | `xlixjbcuvlpkdjdysqaw` | `https://xlixjbcuvlpkdjdysqaw.supabase.co` | Dashboard currently shows `Healthy`, Free plan, Mumbai region, nano compute. |

The project overview for production shows **Last migration: No migrations** and **Last backup: No backups**. The staging project was created with the same Free/Mumbai settings. These observations verify hosted project provisioning, not application deployment.

## What this record proves

- The Roommx Free organization exists.
- Separate staging and production Supabase projects exist under that organization.
- Both projects were created in `ap-south-1`.
- The initial launch is using the $0 Free plan.
- Project references and public project URLs are known and safe to record.

## What this record does not prove

- The repository migration has been applied to either remote database.
- RLS policy tests have passed remotely.
- The `api` or `retention` Edge Functions have been deployed.
- Google OAuth, CORS, protected secrets, staff memberships, scheduled retention, backups, or real-mode frontend keys are configured.
- Production data is ready for onboarding.

Those are Phase 1 execution tasks. The repository source of truth is [`ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md`](ROOM_POINT_PHASE_0_BACKEND_HANDOFF.md), and the deployment procedure is [`../scripts/deploy-supabase.ps1`](../scripts/deploy-supabase.ps1).

