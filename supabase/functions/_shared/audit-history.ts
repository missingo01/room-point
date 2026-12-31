const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const targets = ["listing", "report", "media", "media_deletion", "staff_membership", "enquiry", "platform", "profile"];
const roles = ["legacy_unknown", "unknown", "system", "operator", "owner", "student", "moderator", "admin"];
type Query = { limit: number; target_type: string | null; target_id: string | null; action: string | null; request_id: string | null;
  before: { created_at: string; id: string } | null };
function object(v: unknown): v is Record<string, unknown> { return !!v && typeof v === "object" && !Array.isArray(v); }
const date = (v: unknown): v is string => typeof v === "string" && timestamp.test(v) && Number.isFinite(Date.parse(v));
const identifier = (v: unknown): v is string => typeof v === "string" && uuid.test(v);
const action = (v: unknown): v is string => typeof v === "string" && v.length <= 80 && /^[a-z_]+\.[a-z_]+$/.test(v);

export function correlationId(value: string | null) { return value && uuid.test(value) ? value.toLowerCase() : crypto.randomUUID(); }
export function auditQuery(params: URLSearchParams): Query {
  if ([...params.keys()].some(k => !["limit", "cursor", "target_type", "target_id", "action", "request_id"].includes(k) || params.getAll(k).length !== 1)) throw new Error("INVALID_AUDIT_QUERY");
  const limit = params.get("limit") ?? "20", target = params.get("target_type"), id = params.get("target_id"), command = params.get("action"), request = params.get("request_id");
  if (!/^[1-9][0-9]?$/.test(limit) || Number(limit) > 50 || (target !== null && !targets.includes(target)) ||
      (id !== null && (!target || !identifier(id))) || (command !== null && !action(command)) || (request !== null && !identifier(request))) throw new Error("INVALID_AUDIT_QUERY");
  const q: Query = { limit: Number(limit), target_type: target, target_id: id, action: command, request_id: request, before: null };
  if (params.has("cursor")) {
    let value: unknown;
    try {
      const encoded = params.get("cursor")!;
      if (!/^[A-Za-z0-9_-]{1,1024}$/.test(encoded)) throw new Error();
      value = JSON.parse(atob(encoded.replace(/-/g, "+").replace(/_/g, "/")));
    } catch { throw new Error("INVALID_AUDIT_QUERY"); }
    if (!object(value) || Object.keys(value).sort().join() !== "action,created_at,id,request_id,target_id,target_type,v" || value.v !== 1 ||
      !date(value.created_at) || !identifier(value.id) || value.target_type !== target || value.target_id !== id || value.action !== command || value.request_id !== request) throw new Error("INVALID_AUDIT_QUERY");
    q.before = { created_at: value.created_at, id: value.id };
  }
  return q;
}
export function auditCursor(row: Record<string, unknown>, q: Query) {
  return btoa(JSON.stringify({ v: 1, created_at: row.created_at, id: row.id, target_type: q.target_type, target_id: q.target_id, action: q.action, request_id: q.request_id }))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
// Defense in depth: reject unexpected metadata types/strings even if an old
// backend accidentally returns raw audit JSON. Never reflect extra fields.
function safeMetadata(value: unknown) {
  if (!object(value)) throw new Error("INVALID_AUDIT_PROJECTION");
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if ((["listing_id", "revision_id", "report_id", "user_id"].includes(k) && identifier(v)) ||
        (["version", "revision_version", "deleted", "retry"].includes(k) && Number.isSafeInteger(v) && Number(v) >= 0) ||
        (["reason_present", "replayed"].includes(k) && typeof v === "boolean") ||
        (["role", "actor_role"].includes(k) && typeof v === "string" && roles.includes(v)) ||
        (["status", "from_state"].includes(k) && typeof v === "string" && ["draft", "pending_review", "published", "rejected", "paused", "unavailable", "hidden", "archived", "ready", "removed"].includes(v)) ||
        (k === "report_status" && ["open", "resolved", "dismissed"].includes(String(v))) ||
        (k === "policy_version" && v === "rp-media-v1") ||
        (k === "bucket" && ["listing-media", "listing-media-quarantine"].includes(String(v))) ||
        (k === "category" && ["misleading_description", "incorrect_rent_or_deposit", "incorrect_availability", "misleading_photographs", "unsafe_or_discriminatory_rules", "duplicate_listing", "other_concern"].includes(String(v))) ||
        (k === "operator_context" && typeof v === "string" && /^(local:operator|github:run:[0-9]{1,20})$/.test(v))) result[k] = v;
  }
  return result;
}
export function auditItem(value: unknown) {
  if (!object(value) || !identifier(value.id) || !(value.actor_id === null || identifier(value.actor_id)) ||
      typeof value.actor_role !== "string" || !roles.includes(value.actor_role) || !action(value.action) ||
      typeof value.target_type !== "string" || !targets.includes(value.target_type) || !(value.target_id === null || identifier(value.target_id)) ||
      !(value.revision_id === null || identifier(value.revision_id)) || !date(value.created_at) ||
      !(value.request_id === null || identifier(value.request_id)) || (value.event_version !== 0 && value.event_version !== 1) ||
      (value.event_version === 1 && (value.request_id === null || value.actor_role === "legacy_unknown"))) throw new Error("INVALID_AUDIT_PROJECTION");
  return { id: value.id, actor_id: value.actor_id, actor_role: value.actor_role, action: value.action, target_type: value.target_type,
    target_id: value.target_id, revision_id: value.revision_id, created_at: value.created_at, request_id: value.request_id,
    event_version: value.event_version, metadata: safeMetadata(value.metadata) };
}
