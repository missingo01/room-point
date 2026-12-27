const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const categories = ["pg", "private_room", "whole_apartment", "shop"];
const states = ["draft", "pending_review", "published", "rejected", "paused", "unavailable", "hidden"];
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
type Cursor = { v: 1; submitted_at: string; revision_id: string; category: string | null; locality_id: string | null };
type Query = { limit: number; category: string | null; locality_id: string | null; after: Cursor | null };

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function date(value: unknown): value is string {
  return typeof value === "string" && timestamp.test(value) && Number.isFinite(Date.parse(value));
}
function decode(value: string): unknown {
  if (!/^[A-Za-z0-9_-]{1,512}$/.test(value)) throw new Error("INVALID_MODERATION_QUERY");
  return JSON.parse(atob(value.replace(/-/g, "+").replace(/_/g, "/")));
}

export function moderationQuery(params: URLSearchParams): Query {
  const allowed = ["limit", "cursor", "category", "locality_id"];
  if ([...params.keys()].some(k => !allowed.includes(k) || params.getAll(k).length !== 1)) throw new Error("INVALID_MODERATION_QUERY");
  const limit = params.get("limit") ?? "20";
  const category = params.get("category"), locality = params.get("locality_id");
  if (!/^[1-9][0-9]?$/.test(limit) || Number(limit) > 50 ||
      (category !== null && !categories.includes(category)) || (locality !== null && !uuid.test(locality))) throw new Error("INVALID_MODERATION_QUERY");
  let after: Cursor | null = null;
  if (params.has("cursor")) {
    let value: unknown;
    try { value = decode(params.get("cursor")!); } catch { throw new Error("INVALID_MODERATION_QUERY"); }
    if (!object(value) || Object.keys(value).sort().join() !== "category,locality_id,revision_id,submitted_at,v" || value.v !== 1 ||
        !date(value.submitted_at) || typeof value.revision_id !== "string" || !uuid.test(value.revision_id) ||
        value.category !== category || value.locality_id !== locality) throw new Error("INVALID_MODERATION_QUERY");
    after = value as Cursor;
  }
  return { limit: Number(limit), category, locality_id: locality, after };
}

export function moderationCursor(row: Record<string, unknown>, query: Query) {
  const value: Cursor = { v: 1, submitted_at: String(row.submitted_at), revision_id: String(row.revision_id),
    category: query.category, locality_id: query.locality_id };
  return btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function moderationQueueItem(row: Record<string, unknown>) {
  const counts = [row.photo_total, row.photo_ready, row.photo_pending, row.photo_failed];
  const positive = (n: unknown) => Number.isSafeInteger(n) && (n as number) > 0;
  if (typeof row.listing_id !== "string" || !uuid.test(row.listing_id) || typeof row.revision_id !== "string" || !uuid.test(row.revision_id) ||
      !positive(row.listing_version) || !positive(row.revision_version) || !date(row.submitted_at) ||
      row.owner_label !== "Property owner" || typeof row.is_own_listing !== "boolean" ||
      typeof row.title !== "string" || row.title.length < 5 || row.title.length > 120 ||
      typeof row.category !== "string" || !categories.includes(row.category) ||
      typeof row.city !== "string" || !row.city || typeof row.locality !== "string" || !row.locality ||
      !positive(row.rent) || (row.rent as number) > 10000000 || typeof row.listing_status !== "string" || !states.includes(row.listing_status) ||
      counts.some(n => !Number.isInteger(n) || (n as number) < 0 || (n as number) > 5) ||
      row.photo_total !== (row.photo_ready as number) + (row.photo_pending as number) + (row.photo_failed as number)) throw new Error("INVALID_MODERATION_PROJECTION");
  return {
    listing_id: row.listing_id, revision_id: row.revision_id, listing_version: row.listing_version, revision_version: row.revision_version,
    title: row.title, owner_label: row.owner_label, is_own_listing: row.is_own_listing, submitted_at: row.submitted_at,
    category: row.category, city: row.city, locality: row.locality, rent: row.rent, listing_status: row.listing_status,
    photo_processing: { status: row.photo_failed ? "failed" : row.photo_pending ? "pending" : row.photo_total ? "ready" : "missing",
      total: row.photo_total, ready: row.photo_ready, pending: row.photo_pending, failed: row.photo_failed },
  };
}
