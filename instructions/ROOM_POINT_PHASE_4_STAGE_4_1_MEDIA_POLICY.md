# Phase 4 Stage 4.1 — Media policy handoff

Date: 27 December 2026 UTC.
Status: **100% complete for Stage 4.1, “Define media policy.”**
Authoritative version: [`rp-media-v1`](../docs/architecture/media-policy.md).

This completes the twelve decisions in the backend development plan. It does not mark the upload pipeline, media security acceptance, frontend integration or all of Phase 4 complete. Real login remains disabled. The deployed backend remains Phase 3 application payload `e3a5a22`; Stage 4.1 changes documentation only.

## Acceptance matrix

| Plan item | Frozen decision / verification |
| --- | --- |
| Maximum photos per revision | 5 logical photos including reservations; zero allowed only while drafting, 1–5 for submission. Compatible with existing sort 0–4 and Phase 3 photo-readiness check. |
| Maximum file size | 5 MiB input, 384 KiB display, 48 KiB thumbnail. Original 5 MiB database/bucket ceiling preserved; smaller output caps are the Stage 4.2 processing contract. |
| MIME types | Static JPEG/PNG/WebP inputs, verified against actual bytes/decoder; both served variants freshly encoded JPEG. |
| Dimensions | Oriented width 320–4,096, height 240–4,096, ≤4,194,304 pixels and aspect 1:4–4:1. Display fits 1,280²; thumbnail fits 320²; no upscaling. Canonical display fits existing SQL dimension bounds. |
| SVG | Rejected, with all other non-allowlisted formats/active content. |
| Animation | Rejected, including APNG and animated WebP; no first-frame bypass. |
| EXIF | Server-side orientation/color normalization then pixel-only encoding; strip EXIF/GPS/XMP/IPTC/comments/original metadata. |
| Malware | Mandatory content validation/reconstruction and bounded maintained decoder. Separate AV engine not required in v1; residual risk, no malware-free claim and no third-party data disclosure are recorded in policy. |
| Abandoned uploads | Raw sources/reservations/partial outputs deleted within 24 hours; successful raw source removed immediately with retry deadline unchanged. |
| Rejected revisions | Unreferenced normalized photos deleted within 30 days, protecting current approved references and authorized holds. |
| Removed photos | Preserve immutable/reviewed-revision semantics; withdrawal stops new access; remove all unreferenced variants through Storage within 30 days. Signed links already issued can survive their remaining TTL. |
| Public transformations | No paid/on-demand transforms or public bucket. Two fixed private variants, media-ID authorization and existing 60-second read signing; static Pages remains the frontend boundary. |

## Reasons and compatibility

- Keep five photos, the input MIME allowlist and 5 MiB input cap to preserve the existing database/Storage contract while limiting abuse and costs.
- Normalize to two static JPEG variants so browsers receive metadata-free images with bounded storage/egress and no format negotiation or paid transformation dependency. PNG/WebP are input conveniences, not served originals. Full and thumbnail quality/caps, white alpha matte and sRGB behavior are fixed in the canonical policy.
- Use a separate private raw quarantine bucket in Stage 4.2; current owner Storage permissions must not turn raw/unvalidated photos into hosted review/download assets. Raw input can temporarily contain untrusted EXIF, so no claim is made that GPS bytes never enter quarantine: never extract coordinates into records/logs, never serve or hold originals, and always remove raw bytes within 24 hours. Visible address/contact/identity text requires moderation rejection; EXIF stripping is not OCR.
- Preserve Phase 0's 24-hour abandoned and 30-day removed/rejected retention deadlines. Existing database retention is not a Storage cleanup implementation.
- Preserve Phase 3's approved-revision pointer: editing a proposal does not silently remove or replace an already approved public image. Immediate withdrawal uses lifecycle/access controls instead.
- Supabase individual signed URLs cannot be revoked in place. New issuance stops immediately on ineligibility, but prior links can remain valid for the remaining 60 seconds; cache directives cannot recall a downloaded copy.
- Keep current Free hosting, with fixed production/staging media budgets (750 MB / 50 MB in decimal bytes) including raw/retained/held/reserved bytes. Capacity failure blocks new uploads instead of silently upgrading. Free capacity is finite.

## Verification performed

Repository checks:

- Read the exact Stage 4.1 list and distinguish its policy gate from the later upload/display/revocation Phase 4 exit gate.
- Compared Phase 0 private Storage, exact-address/GPS privacy, raw retention, rejected/removed retention and free-hosting decisions.
- Inspected initial immutable SQL: `listing_media` MIME/byte/sort checks and private `listing-media` bucket configuration.
- Inspected Phase 3 immutable SQL: stored dimension/checksum constraints, 1–5 photo readiness, revision/listing ownership binding, submitted immutability and current-publication media authority.
- Inspected `signedMedia`: actual signing lifetime is 60 seconds; cache-policy/variant support is not implemented yet.
- Inspected current retention SQL/Edge entry point: no physical media-object deletion or orphan cleanup exists yet.
- Inspected owner prototype preview and Pages build: browser previews are still local/demo; static export pins mock mode; `realLoginEnabled` remains false.
- Read the installed Next.js static-export guide: the default server image optimizer is unavailable for this Pages architecture. No Next.js API/server-action/image-optimizer path was added.

Primary source checks on 27 December 2026 UTC:

- [Supabase image transformations](https://supabase.com/docs/guides/storage/serving/image-transformations): resizing is Pro-and-above; therefore outside the current Free policy.
- [Supabase Edge limits](https://supabase.com/docs/guides/functions/limits): constrained worker CPU/memory/Free wall time; multithreaded sharp/libvips is not an Edge implementation option.
- [Storage usage/quota](https://supabase.com/docs/guides/platform/manage-your-usage/storage-size): finite included Free space and organization-level usage; no unlimited-inventory claim.
- [Private downloads/revocation](https://supabase.com/docs/guides/storage/serving/downloads): scoped signed read and inability to revoke an individual issued URL in place.
- [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html): layered byte/type/signature/authorization/storage checks; separate antivirus is an additional control when available.

Verification of documentation coverage, numerical boundaries, relative links, unchanged application/migration files and the disabled-Auth unit checks is recorded in the final verification entry below. There is no new hosted deployment, Docker/database rehearsal, antivirus execution or processed-file claim in this policy stage.

## Required next-stage implementation

1. Stage 4.2: private quarantine, owner/revision-bound reservations/capabilities, project capacity accounting, trusted bounded decode/re-encode, policy provenance, derivative registry, atomic/idempotent finalization, no-store signing contract and reference-aware physical cleanup. Benchmark the selected processor before enabling any upload path; a runtime/capacity failure must remain private/non-ready with no paid fallback.
2. Stage 4.3: exercise actual byte-format spoofing, dimensions/pixel bombs, animation, malformed images, EXIF removal, resource caps, authorization, current-revision access, duplicate/replayed finalize, TTL, orphan/retention/hold/reference races and partial deletion retries in synthetic staging.
3. Stage 4.4: replace applicable demo previews with authenticated staged uploads and runtime signed variant display/placeholder behavior while preserving static Pages/mock mode and excluding URLs from persistent logs/analytics/build output.

The 12 Stage 4.1 decisions have no unresolved policy value. These implementation gates are later stages and must not be labeled passed by this handoff.

## Final Stage 4.1 verification

- **Coverage:** the canonical decision table contains exactly IDs 1–12, matching all twelve original Stage 4.1 plan bullets. No media-policy question remains undecided.
- **Compatibility/arithmetic:** verified the 5 MiB input ceiling, both JPEG output byte caps and pair/revision totals; six accepted and six rejected dimension boundary examples were checked, and accepted display outputs fit existing SQL minimum/maximum dimensions. These are policy arithmetic checks, not a decoder or upload acceptance test.
- **Links:** new local Markdown references resolve; current provider/OWASP sources are linked above and in the policy. No additional paid service or provider activation was performed.
- **Disabled Auth:** `npm run test:auth` passed **11/11**, zero failures/skips, including the disabled provider's no-network behavior and inert persistence/refresh/callback path. `realLoginEnabled = false` and the mock-mode Pages build marker remain unchanged.
- **Change boundary:** `git diff` confirms no application, Supabase migration/function, build/deploy script, workflow, dependency or Next configuration change. `git diff --check` passed. Only the canonical policy, handoff, Decisions/FLOW, plan/status and dated architecture/Phase 0 clarification are part of this change.
- **Deliberately not claimed:** no Docker/database rehearsal, new hosted health/RLS verification, bucket provisioning, real image decoding/re-encoding/EXIF removal, antivirus execution, cleanup scheduling or signed-image browser acceptance was run for this documentation-only stage. Previously deployed Phase 3 evidence keeps its own date/scope.

Stage 4.1 is complete; **Stage 4.2 is next**. Phase 4 as a whole remains incomplete until its actual staged media pipeline, security tests and Pages integration pass.
