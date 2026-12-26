# Profile and staff membership operations

The Stage 2.3 implementation uses provider UUIDs, server-created profiles and separate operator-managed staff grants. Public login remains disabled. The [handoff](../../instructions/ROOM_POINT_PHASE_2_STAGE_2_3_PROFILE_STAFF_RECORDS.md) records the tested version and hosted rollout status.

## Records and authority

- `profiles.id` references the Auth primary key. `account_type` is the generated student/owner projection of the compatibility `role` field. `status` is active, suspended or deleted, with deletion status consistent with `deleted_at`. Clients may update only their own display name and city while active. Account type/status/IDs/timestamps cannot be changed by a browser, including an admin browser.
- `staff_memberships` stores a UUID per grant, Auth user UUID, moderator/admin role, active flag, grantor, grant time, reason, operator reference and optional revocation details. One partial unique index allows one active grant per user. Revocation preserves history. A role change requires revoking the old grant and creating a reviewed new grant.
- Only protected SQL operators can invoke `private.grant_staff_membership()` and `private.revoke_staff_membership()`. The schema is outside the Data API and has no browser or Edge access. Functions use invoker permissions and an empty search path. Neither a user account nor the Edge service role can insert/update/delete staff rows or execute these functions.
- A grant needs an existing confirmed Auth identity, active profile, valid staff role and reason/reference. Deleted, banned, suspended and unconfirmed targets are ineligible. A non-null grantor equal to the target is rejected. Bootstrap may omit the Auth grantor because the protected database operator supplies authority. Audit context records the local operator or GitHub actor/run; an input actor ID is attribution, not permission to grant.
- `is_staff()` checks the current Auth UUID against live memberships, profile state and provider deletion/ban state. The API validates the bearer identity and reads the canonical records on each staff request. Roles are not copied from browser state or editable user metadata.

Do not put credentials or personal case details into reasons/references. Audit events contain record UUIDs, role, reason, reference and operator context. They use the existing audit retention policy. Auth deletion cascades to that user's profile/memberships and nulls grantor/revoker references in surviving rows; other listing-domain foreign keys can still block full account deletion. A complete account-deletion workflow is a later capability.

## Disposable local rehearsal

```powershell
npm run test:backend
pwsh -NoProfile -File scripts/verify-stage2-auth.ps1 -VerifyDatabasePolicies
pwsh -NoProfile -File scripts/verify-migrations.ps1 -BaseRef f4fa617
```

The harness creates confirmed synthetic identities, runs the policy suite, calls the actual operator script to grant/revoke/revoke again, checks quote-safe reasons and audit context, and verifies the real local Edge API permits and then denies the same bearer token after a membership change. It removes the identities and disposable stack afterward. It never grants a hosted account access.

For an intentionally retained local stack, use `scripts/manage-staff-membership.ps1` with `-Environment local`, `-Action grant`, an existing confirmed synthetic `-UserId`, `-StaffRole`, `-Reason` and `-OperatorReference`. A revoke uses `-Action revoke -MembershipId` with its own reason/reference. `-ActorId` optionally records a different Auth identity. `-Workspace` selects an explicit local Supabase workspace; an ambient `SUPABASE_STACK` is rejected. Keep the returned membership UUID for revocation.

## Protected hosted procedure

1. Publish the reviewed code and release migration `20261226042054` **and** the matching API through the existing protected backend release workflow. Verify staging before an approved production release. Do not use a migration-only rollout as the completed Stage 2.3 API rollout.
2. Use **Manage staff memberships** on `main` for the intended environment. The workflow runs the complete CI first. Its operator job uses the selected GitHub environment and waits for the existing production approval protection. It shares the backend deployment concurrency group.
3. Supply the existing confirmed target Auth UUID for a grant, moderator/admin role, reason and review/ticket reference. For initial admin bootstrap, leave `actor_id` empty. The protected workflow's GitHub actor/run remains recorded. This process does not create Auth accounts or enable login.
4. The script binds staging to `ggoqxphkqmivoikxolgt` and production to `xlixjbcuvlpkdjdysqaw`. The project-scoped operator credential belongs in that environment's protected `SUPABASE_ACCESS_TOKEN`, with the database permissions needed for SQL. It is not a frontend or Edge Function secret.
5. Record the returned membership UUID with the review. Revoke that exact UUID when the assignment ends. Repeating revocation returns the same UUID without overwriting the first revocation or duplicating its audit event. An operator may revoke the last admin for emergency containment and bootstrap a reviewed replacement through this same protected process.
6. Verify effective access through the API and membership/audit record. Refresh membership state rather than trusting a cached frontend role. Staging and production grants are independent.

Manual hosted execution, a wrong workflow/ref/repository/environment, or failed CI is rejected before any database call. GitHub environment protection is the production approval boundary; shell environment variables are not an independent identity system. The workflow definition and script guards were tested locally. This change has not been published or run as a hosted staff workflow.

## Upgrade and recovery

Existing profiles keep their student/owner choice. Missing profiles are backfilled. The legacy `staff_members` table becomes canonical `staff_memberships`, and a read-only `security_invoker` view preserves the old service read shape. All legacy staff rows are retained as inactive quarantine history with a migration reference/audit event, because they lack the new approval evidence. Their quarantine timestamp is the migration time, not an invented historical revocation date. Re-approve required staff with new grants after reviewing the new API rollout.

Do not edit an applied migration or restore legacy staff activity to roll back. Use a forward fix or reviewed grant/revocation. If a deployment fails, the compatibility profile role and staff read view support the old read shape while the operator completes the matching API release. Do not use an old API release to validate the new account-status rules. Keep login off throughout recovery.
