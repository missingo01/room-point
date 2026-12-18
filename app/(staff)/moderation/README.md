# Moderator dashboard prototype

Routes:
- /moderation — overview and recent moderation activity
- /moderation/listings — listing review queue
- /moderation/listings/[id] — listing review, approve, reject with reason, or hide
- /moderation/reports — private report queue
- /moderation/reports/review?id=[report-id] — report resolution
- /moderation/audit — read-only moderation event history

The current GitHub Pages build uses synthetic fixtures and browser-local storage. It does not authenticate staff, enforce role access, or create a server-side audit log. Staff membership must be provisioned separately when authentication/backend work is scheduled. Approval is not ownership verification.
