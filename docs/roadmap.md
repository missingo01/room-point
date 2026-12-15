# Implementation roadmap

Build sequentially. Every chunk starts from the previous green commit and must pass its acceptance gate before the next chunk begins.

| Chunk | Scope | Exit condition |
|---|---|---|
| 0 | Foundation | Documented local boot, app shell, environment contract, database reset/seed foundation, protected CI skeleton |
| 1 | Accounts and authorization | Sign-in/session/logout, roles, staff provisioning, authorization and RLS matrix |
| 2 | Owner listings and media | Drafts, revisions, photos, permission attestation, submission and pause |
| 3 | Moderation and publication | Staff queue, approve/reject/hide, audit history and public approved projection |
| 4 | Student discovery | Browse, filters, detail pages, pagination and responsive states |
| 5 | Enquiries and owner replies | Enquiry creation, inboxes, owner reply and student history |
| 6 | Reporting and operations | Reports, resolution, takedown, abuse limits, telemetry and runbooks |
| 7 | Integrated demo release | Reproducible synthetic demo, end-to-end verification, release notes and handoff |

No public release or real-user pilot is authorized by completion of this prototype roadmap.