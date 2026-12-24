<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Persistent project documentation requirements

For every meaningful code, architecture, database, security, product, or infrastructure change:

1. Update [`Decisions.md`](Decisions.md) with the decision, reason, alternatives, trade-off, and affected files/systems.
2. Update [`FLOW.md`](FLOW.md) whenever the change adds or modifies an execution path, entry point, function call, route, API, data flow, or authorization flow.
3. Keep both files in the same change set as the implementation. Do not rely on chat history as the project record.
4. Before handoff, verify that the decision log and execution-flow documentation describe the implemented behavior rather than only the intended design.
