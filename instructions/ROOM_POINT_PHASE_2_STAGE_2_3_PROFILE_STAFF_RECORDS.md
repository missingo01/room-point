# Phase 2 Stage 2.3 — Profile and staff membership records

**Rollout update — 26 December 2026 UTC:** The baseline below is now published and deployed in staging at `b154978`; matching Edge source and disabled-login smoke checks passed. Production remains pending approval. The [completed staging release handoff](ROOM_POINT_PHASE_2_STAGING_RELEASE.md) supersedes the original local-only publication status below; its original test counts retain their historical scope.

Stage 2.3 implementation and local acceptance are complete for the approved disabled-login foundation. Verification was performed on 26 December 2026 UTC against local parent `f4fa617`. Real login remains fixed off. This record does not claim that the new migration, API or operator workflow has been published or deployed to hosted projects.

## Plan acceptance

| Requirement | Implemented behavior |
| --- | --- |
| Provider identity is primary | Profile and membership user IDs reference `auth.users.id`. Profiles are created by the Auth insert trigger, never by a client-side registration follow-up. Missing legacy profiles are backfilled. |
| Student/owner account type | `profiles.account_type` is generated from the existing constrained `role` backing column. Both remain student/owner only. The compatibility field avoids breaking the currently deployed API while the new API uses canonical `account_type`. Neither field is client editable. |
| Display name | A required 2–80 character name is initialized from normalized metadata/email or a valid fallback. Blank/one-character fallback inputs do not break Auth insertion. Active users can update their own display name and existing city field. |
| Account status | Active/suspended/deleted, default active, with deletion status tied to `deleted_at`. Browser and Edge clients have no write grant for status or account type. |
| Timestamps | Created/updated timestamps remain server controlled. Existing update trigger maintains `updated_at`. Clients cannot write either field. |
| Staff identity and role | Canonical `staff_memberships` contains a grant UUID, Auth user UUID, moderator/admin role and active boolean. One active grant per identity is enforced by a partial unique index. |
| Grant/revocation evidence | Grantor/time, reason, operator reference, revoked time/by/reason/reference. Grantor/revoker UUIDs may be null for an external database operator or after deletion; audit context still identifies the protected operator process. Grant/revoke and audit insertion are atomic. |
| Separate privilege source | User metadata, profile display fields and student/owner account type cannot create staff access. `is_staff()` and the API read live membership records and reject inactive profile/provider state. |
| Protected admin provisioning | Owner-only SQL functions in an unexposed private schema, a guarded operator script, and a protected CI workflow. No public admin registration or staff-write endpoint. Authenticated/admin browser and Edge credentials lack membership write/operator execution privileges. |

Migration `20261226042054_profiles_and_staff_memberships.sql` contains the schema, profile trigger/backfill, tightened grants, RLS, operator functions and compatibility view. All four previously committed migrations remain unchanged.

## Implementation and trade-offs

- The old `profiles.role` remains only as the student/owner backing field. Generated `account_type` cannot drift from it. Metadata is used once for initial non-staff account choice and never re-synchronizes identity authority after a user edits metadata.
- Legacy staff rows keep their original user/role/grant attribution, become inactive review-required history, and produce quarantine audit events. Their new grant UUIDs allow later regrant without overwriting history. No legacy privilege is silently grandfathered into the reviewed model.
- The `staff_members` compatibility view uses `security_invoker = true` and SELECT-only grants. It preserves the old API read shape while canonical API deployment follows migration. Full Stage 2.3 rollout includes the matching API, which checks account status as well as membership. The view is not a substitute for that API release.
- Authenticated users can read their own profile; the existing staff profile visibility policy is retained. Only active admins may read internal membership history through RLS. Moderators use trusted authorization checks without receiving the internal grant list. Resource-specific staff visibility/ownership predicates remain Stage 2.4 work.
- The Edge credential reads profiles/memberships but cannot provision staff. Protected operator SQL requires an active, confirmed, unbanned target and a reviewed reason/reference. Bootstrap supports a null Auth grantor and records the external operator's context. Non-null self-attributed grants are rejected.
- `manage-staff.yml` reuses full CI, explicit `main`, per-project GitHub environment secrets and existing production approval protection. Its script binds exact project references and rejects manual/wrong-ref/wrong-workflow/failed-CI/wrong-environment hosted execution. Inputs are passed as environment values/typed arguments and SQL text is quoted, never interpolated into shell code.
- Auth-user deletion cascades profile/target membership rows and nulls attribution references. Existing business foreign keys and launch retention/deletion procedures remain separate work. This is not completion of full account deletion or every Stage 2.4/2.5 authorization rule.

The reasoning is logged in `Decisions.md`, and the implemented execution paths are in `FLOW.md`. The [operator runbook](../docs/runbooks/staff-memberships.md) covers bootstrap, grants, revocation, emergency access loss and forward recovery.

## Verification

| Check | Observed result |
| --- | --- |
| Append-only migration history | Passed against `f4fa617`. Target `20261226042054`; the locked Phase 0 SQL and the other deployed migrations were not edited. |
| Fresh database | All five migrations applied to a disposable provider database without application schema. Schema/index/constraint/privilege checks passed. |
| Upgrade from `20261225181556` | Passed and repeated with no pending migrations. Original synthetic owner/PG/shop snapshot preserved. Legacy staff history was retained inactive, and a deliberately missing profile was backfilled. |
| Upgrade from original `20261223000000` | Passed and repeated idempotently with the same data-preservation, history and backfill checks. |
| Strict application database lint | `public,private` passed with warnings treated as failures on fresh, previous-version and original-baseline rehearsals. Provider-owned extension schemas are outside this application lint target. |
| `supabase test db` on disposable stack | All 62 assertions passed across three files, including 48 new profile/staff assertions. Covers anonymous denial, self read/update, protected fields, non-self updates, staff metadata, grants, self-grant rejection, unconfirmed targets, uniqueness, admin/moderator access, suspension, provider ban, revocation/history/audit and identity cascade. |
| Actual operator script | Grant/revoke/repeated revoke passed in the disposable workspace. Quote/SQL-looking reason text remained data. Exactly two audit events retained operator context, with the original revocation preserved. |
| Real Auth/Data API/Edge integration | All 17 lifecycle cases passed, reported as 19 tests including two parent suites. Includes 9 existing Auth cases and 8 profile/staff cases. The same user access token received Edge staff responses `403 → 200 → 403` as the operator granted then revoked membership. |
| Unit tests | All 11 Auth unit tests and 3 backend tests passed. The operator guard test rejects six invalid hosted execution contexts without a database call. |
| Lint / TypeScript | Passed. |
| Workflow validation | `rhysd/actionlint:1.7.12` passed for the repository workflows. No new hosted CI/approval rehearsal is claimed. |
| Static Pages artifact | Build and all gates passed: 10 required routes, 5 boundary tests, 39 browser chunks, 291 exported files. No server-only module or privileged credential was bundled. |
| Hosted health / disabled login | Staging and production Auth/API returned `200`. Signup/email/Google remained disabled, public browse was empty, protected anonymous access was denied and exact-origin CORS passed. Verification keys stayed in process memory and were cleared. These checks verify the existing hosted baseline, not deployment of the new records. |

Reproduction commands are in the runbook. The Auth CI job now runs the full disposable policy/operator/Edge rehearsal. The migration CI job also checks the private application schema. Ordinary frontend forms/callbacks and the fixed login gate were not activated. Chromium's complete UI suite was not rerun for these backend-only changes; its prior Stage 2.2 result is historical, not fresh Stage 2.3 evidence.

## Hosted rollout boundary

This change is a local verified implementation baseline. Hosted staging/production continue the previously deployed schema/API until the new commit is published and released through protected CI. The operator workflow has not been dispatched or used to provision hosted staff. Do not describe the new hosted records as deployed from local tests.

For a later rollout, release the migration and API to staging, verify the new record permissions, then release production after its protected approval. The existing migration and API read aliases support the rollout order. Keep signup/email/Google and real frontend login disabled. Google, real-user onboarding and complete production launch security remain separate approvals/work.

## References

The Auth-linked table and trigger boundary follows [Supabase user-data guidance](https://supabase.com/docs/guides/auth/managing-user-data). Read-only compatibility views use the [security-invoker view model](https://supabase.com/docs/guides/database/views) so the querying role's underlying privileges/RLS apply. Explicit table/function grants and private operator boundaries follow [Supabase API security guidance](https://supabase.com/docs/guides/api/securing-your-api). Installed Next.js static-export and server/client boundary documentation was read before implementation.
