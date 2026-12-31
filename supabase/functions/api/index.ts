import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { publicListing as mapListing } from "../_shared/public-listing.ts";
import { stringField } from "../_shared/validation.ts";
import { authorizationContext, bearerCredential, expectedVersion, type AuthorizationContext } from "../_shared/authorization.ts";
import { mediaJson } from "../_shared/media/io.ts";
import { uploadInput } from "../_shared/media/policy.ts";
import { moderationCursor, moderationQuery, moderationQueueItem } from "../_shared/moderation-queue.ts";
import { decisionKeys, moderationDecisionInput, moderationDecisionResult } from "../_shared/moderation-decision.ts";
import { auditCursor, auditItem, auditQuery, correlationId } from "../_shared/audit-history.ts";
import { catalogCursor, catalogItem, catalogQuery, discoveryCursor, discoveryQuery, filterChoices } from "../_shared/discovery.ts";
import { applicationBody, applicationRoute, privatePage } from "../_shared/application.ts";
import { requestMetric } from "../_shared/observability.ts";
import { privateRateBucket } from "../_shared/request-policy.ts";

const jsonHeaders = { "Content-Type": "application/json; charset=utf-8", "Vary": "Origin" };
const apiVersion = "v1";
const noStore = { "Cache-Control": "private, no-store" };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bucket = Deno.env.get("SUPABASE_PRIVATE_PHOTO_BUCKET") || "listing-media";
const publicStorageBase = Deno.env.get("ROOM_POINT_PUBLIC_SUPABASE_URL") || Deno.env.get("SUPABASE_URL")!;
const allowedOrigins = new Set((Deno.env.get("CORS_ALLOWED_ORIGINS") || "http://localhost:3000,http://127.0.0.1:3000,https://missingo01.github.io").split(",").map((value) => value.trim()).filter(Boolean));

type User = AuthorizationContext;
function requestOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin && allowedOrigins.has(origin) ? origin : null;
}

function responseHeaders(request: Request, extra?: HeadersInit) {
  const headers = new Headers(jsonHeaders);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("x-request-id", request.headers.get("x-request-id") || crypto.randomUUID());
  headers.set("Access-Control-Expose-Headers", "x-request-id, Retry-After");
  const origin = requestOrigin(request);
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, idempotency-key, if-match, x-request-id");
    headers.set("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
    headers.set("Access-Control-Max-Age", "600");
  }
  new Headers(extra).forEach((value, key) => headers.set(key, value));
  // Include denials and failures: staff queue responses must never be cached.
  if (/^\/(?:api\/)?v1\/moderation(?:\/|$)/.test(new URL(request.url).pathname)) headers.set("Cache-Control", "private, no-store");
  if (/^\/(?:api\/)?v1\/(?:listings|listing-filters)(?:\/|$)/.test(new URL(request.url).pathname) && request.method === "GET") headers.set("Cache-Control", "no-store");
  return headers;
}

function ok(request: Request, data: unknown, status = 200, extra?: HeadersInit, metadata: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ data, meta: { request_id: request.headers.get("x-request-id") || crypto.randomUUID(), version: apiVersion, ...metadata } }), { status, headers: responseHeaders(request, extra) });
}

function fail(request: Request, status: number, code: string, message: string, details: Record<string, unknown> = {}, extra?: HeadersInit) {
  const requestId = request.headers.get("x-request-id") || crypto.randomUUID();
  return new Response(JSON.stringify({ error: { code, message, details, request_id: requestId } }), { status, headers: responseHeaders(request, extra) });
}

function clients(request: Request) {
  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  return { admin: createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-request-id": request.headers.get("x-request-id")! } } }) };
}

// A verified user reads through their own JWT/RLS, never the service bypass.
function database(request?: Request) {
  const token = request ? bearerCredential(request.headers.get("authorization")).token : null;
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(request ? { global: { headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), "x-request-id": request.headers.get("x-request-id")! } } } : {}),
  });
}

async function authenticated(request: Request, admin: SupabaseClient, required = true): Promise<User | null | Response> {
  const { token, malformed } = bearerCredential(request.headers.get("authorization"));
  if (malformed) return fail(request, 401, "SESSION_EXPIRED", "Your session has expired. Please sign in again.");
  if (!token) return required ? fail(request, 401, "AUTHENTICATION_REQUIRED", "Sign in is required for this action.") : null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return fail(request, 401, "SESSION_EXPIRED", "Your session has expired. Please sign in again.");
  const account = data.user as typeof data.user & { deleted_at?: string | null; banned_until?: string | null };
  if (account.deleted_at || (account.banned_until && Date.parse(account.banned_until) > Date.now())) {
    return fail(request, 403, "ACCOUNT_DISABLED", "This account is unavailable.");
  }
  const resolved = await admin.rpc("authorization_context", { p_actor_id: data.user.id });
  if (resolved.error) return fail(request, 503, "AUTHORIZATION_UNAVAILABLE", "Account authorization is temporarily unavailable.");
  if (!resolved.data) return fail(request, 403, "ACCOUNT_DISABLED", "This account is unavailable.");
  const context = authorizationContext(resolved.data, data.user.id);
  return context || fail(request, 503, "AUTHORIZATION_UNAVAILABLE", "Account authorization is temporarily unavailable.");
}

async function checkRateLimit(request: Request, admin: SupabaseClient, userId?: string) {
  // Account quotas need no raw IP storage or caller-controlled forwarding data.
  const bucketKey = privateRateBucket(userId || "anon",new URL(request.url).pathname,request.method);
  const { data, error } = await admin.rpc("consume_rate_limit", { p_bucket_key: bucketKey, p_limit: userId ? 60 : 120, p_window_seconds: 60 }).maybeSingle();
  if (error || !data) return fail(request, 503, "BACKEND_UNAVAILABLE", "Request limits are temporarily unavailable.");
  const result = data as { allowed: boolean; retry_after_seconds: number };
  return result.allowed ? null : fail(request, 429, "RATE_LIMITED", "Too many requests. Please try again shortly.", {}, { "Retry-After": String(result.retry_after_seconds) });
}

async function body(request: Request) {
  // Legacy commands ignore submitted actor IDs; the verified identity always wins.
  return applicationBody(request, ["message", "idempotency_key", "category", "explanation", "expected_version", "owner_id", "student_id", "reporter_id", "role"]);
}

async function hash(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function discoveryFailure(request: Request, error: { code?: string }) {
  return ["22023", "22P02", "22007", "22008"].includes(error.code || "")
    ? fail(request, 400, "INVALID_DISCOVERY_QUERY", "Choose valid listing filters or a cursor.")
    : fail(request, 503, "LISTINGS_UNAVAILABLE", "Listings are temporarily unavailable.");
}
async function publicListings(request: Request) {
  let q;
  try { q = discoveryQuery(new URL(request.url).searchParams); }
  catch { return fail(request, 400, "INVALID_DISCOVERY_QUERY", "Choose valid listing filters or a cursor."); }
  const { data, error } = await database().rpc("discover_listings", { p_limit: q.limit + 1, p_kind: q.kind, p_category: q.category,
    p_city_id: q.city_id, p_locality_id: q.locality_id, p_city_name: q.city, p_locality_name: q.locality,
    p_min_rent: q.min_rent, p_max_rent: q.max_rent, p_meals: q.meals, p_sort: q.sort,
    p_before_time: q.before?.updated_at || null, p_before_rent: q.before?.rent ?? null, p_before_id: q.before?.id || null });
  if (error) return discoveryFailure(request, error);
  try {
    if (!Array.isArray(data) || data.length > q.limit + 1) throw new Error();
    const rows = data as Record<string, unknown>[], items = rows.map(mapListing), more = items.length > q.limit;
    if (items.some(row => row.kind !== q.kind || (q.category !== null && row.category !== q.category))) throw new Error();
    return ok(request, items.slice(0, q.limit), 200, undefined, { limit: q.limit, has_more: more,
      next_cursor: more ? discoveryCursor(rows[q.limit - 1], q) : null });
  } catch { return fail(request, 503, "LISTINGS_UNAVAILABLE", "Listings are temporarily unavailable."); }
}
async function publicFilters(request: Request) {
  let q;
  try { q = catalogQuery(new URL(request.url).searchParams); }
  catch { return fail(request, 400, "INVALID_DISCOVERY_QUERY", "Choose valid location filters or a cursor."); }
  const { data, error } = await database().rpc("listing_filter_options", { p_kind: q.kind, p_city_id: q.city_id, p_city_name: q.city,
    p_limit: q.limit + 1, p_after_name: q.after?.sort_name || null, p_after_id: q.after?.id || null });
  if (error) return discoveryFailure(request, error);
  try {
    if (!Array.isArray(data) || data.length > q.limit + 1) throw new Error();
    const rows = data as Record<string, unknown>[], items = rows.map(row => catalogItem(row, q)), more = items.length > q.limit;
    return ok(request, { ...filterChoices(q.kind), cities: q.mode === "cities" ? items.slice(0, q.limit) : [],
      localities: q.mode === "localities" ? items.slice(0, q.limit) : [] }, 200, undefined,
    { mode: q.mode, limit: q.limit, has_more: more, next_cursor: more ? catalogCursor(rows[q.limit - 1], q) : null });
  } catch { return fail(request, 503, "LISTINGS_UNAVAILABLE", "Listings are temporarily unavailable."); }
}

async function listingBySlug(request: Request, slug: string) {
  if (!slug || /[\x00-\x1f\x7f]/.test(slug) || new URL(request.url).search) return fail(request, 400, "INVALID_DISCOVERY_QUERY", "Choose a valid listing URL.");
  const { data, error } = await database().rpc("browse_listings", { p_slug: slug, p_limit: 1 });
  if (error) return fail(request, 503, "LISTINGS_UNAVAILABLE", "Listings are temporarily unavailable.");
  if (!Array.isArray(data) || data.length > 1) return fail(request, 503, "LISTINGS_UNAVAILABLE", "Listings are temporarily unavailable.");
  if (!data.length) return fail(request, 404, "LISTING_NOT_FOUND", "The listing could not be found.");
  try { const item = mapListing(data[0] as Record<string, unknown>); if (item.slug !== slug) throw new Error(); return ok(request, item); }
  catch { return fail(request, 503, "LISTINGS_UNAVAILABLE", "Listings are temporarily unavailable."); }
}

async function requireRole(request: Request, _admin: SupabaseClient, user: User, role: "student" | "owner") {
  return user.account_type === role ? null : fail(request, 403, "ROLE_NOT_ALLOWED", "This account cannot perform that action.");
}

async function createEnquiry(request: Request, admin: SupabaseClient, user: User, listingId: string) {
  const roleError = await requireRole(request, admin, user, "student");
  if (roleError) return roleError;
  const limited = await checkRateLimit(request, admin, user.id);
  if (limited) return limited;
  const input = await body(request);
  const message = stringField(input?.message, 1, 1200);
  const idempotencyKey = request.headers.get("idempotency-key") || stringField(input?.idempotency_key, 8, 160);
  if (!message || !idempotencyKey) return fail(request, 400, "VALIDATION_ERROR", "A message and idempotency key are required.");
  const requestHash = await hash({ listingId, message });
  const { data, error } = await admin.rpc("create_enquiry", { p_listing_id: listingId, p_student_id: user.id, p_message: message, p_idempotency_key: idempotencyKey, p_request_hash: requestHash });
  if (error) return databaseError(request, error);
  const result = data as { status: number; data: unknown; replayed: boolean };
  await admin.from("audit_events").insert({ actor_id: user.id, action: "enquiry.created", target_type: "enquiry", target_id: (result.data as Record<string, unknown>)?.id, request_id: request.headers.get("x-request-id") || crypto.randomUUID(), metadata: { replayed: result.replayed } });
  return ok(request, result.data, result.status || 201);
}

async function listMyEnquiries(request: Request, admin: SupabaseClient, user: User) {
  const roleError = await requireRole(request, admin, user, "student");
  if (roleError) return roleError;
  const limited = await checkRateLimit(request, admin, user.id);
  if (limited) return limited;
  const page = privatePage(new URL(request.url).searchParams);
  if (!page) return fail(request, 400, "VALIDATION_ERROR", "Choose a valid enquiry page.");
  const { data, error } = await database(request).from("enquiries").select("id,listing_id,owner_id,message,state,version,created_at,updated_at,closed_at,enquiry_replies(id,message,created_at)").eq("student_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(page.offset, page.offset + page.limit);
  if (error) return fail(request, 500, "ENQUIRIES_UNAVAILABLE", "Enquiries are temporarily unavailable.");
  return ok(request, (data || []).slice(0,page.limit), 200, noStore, {...page,has_more:(data?.length || 0)>page.limit});
}

async function enquiryDetail(request: Request, _admin: SupabaseClient, user: User, id: string) {
  if (!uuidPattern.test(id)) return fail(request, 404, "ENQUIRY_NOT_FOUND", "The enquiry could not be found.");
  const { data, error } = await database(request).from("enquiries").select("id,listing_id,student_id,owner_id,message,state,version,created_at,updated_at,closed_at,enquiry_replies(id,message,created_at)").eq("id", id).or(`student_id.eq.${user.id},owner_id.eq.${user.id}`).maybeSingle();
  if (error || !data) return fail(request, 404, "ENQUIRY_NOT_FOUND", "The enquiry could not be found.");
  return ok(request, data);
}

async function closeEnquiry(request: Request, admin: SupabaseClient, user: User, id: string) {
  const roleError = await requireRole(request, admin, user, "student");
  if (roleError) return roleError;
  const input = await body(request);
  const version = expectedVersion(request.headers.get("if-match"), input?.expected_version);
  if (version === null) return fail(request, 400, "VERSION_REQUIRED", "A current enquiry version is required.");
  const { data, error } = await admin.rpc("close_enquiry", { p_enquiry_id: id, p_student_id: user.id, p_expected_version: version });
  if (error) return databaseError(request, error);
  await admin.from("audit_events").insert({ actor_id: user.id, action: "enquiry.closed", target_type: "enquiry", target_id: id, request_id: request.headers.get("x-request-id") || crypto.randomUUID() });
  return ok(request, data);
}

async function ownerEnquiries(request: Request, admin: SupabaseClient, user: User) {
  const roleError = await requireRole(request, admin, user, "owner");
  if (roleError) return roleError;
  const page = privatePage(new URL(request.url).searchParams);
  if (!page) return fail(request, 400, "VALIDATION_ERROR", "Choose a valid enquiry page.");
  const { data, error } = await database(request).from("enquiries").select("id,listing_id,student_id,message,state,version,created_at,updated_at,closed_at,enquiry_replies(id,message,created_at)").eq("owner_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(page.offset, page.offset + page.limit);
  if (error) return fail(request, 500, "ENQUIRIES_UNAVAILABLE", "Enquiries are temporarily unavailable.");
  return ok(request, (data || []).slice(0,page.limit), 200, noStore, {...page,has_more:(data?.length || 0)>page.limit});
}

async function ownerReply(request: Request, admin: SupabaseClient, user: User, id: string) {
  const roleError = await requireRole(request, admin, user, "owner");
  if (roleError) return roleError;
  const input = await body(request);
  const message = stringField(input?.message, 1, 1200);
  if (!message) return fail(request, 400, "VALIDATION_ERROR", "A reply of 1–1,200 characters is required.");
  const version = expectedVersion(request.headers.get("if-match"), input?.expected_version);
  if (version === null) return fail(request, 400, "VERSION_REQUIRED", "A current enquiry version is required.");
  const { data, error } = await admin.rpc("reply_to_enquiry", { p_enquiry_id: id, p_owner_id: user.id, p_message: message, p_expected_version: version });
  if (error) return databaseError(request, error);
  await admin.from("audit_events").insert({ actor_id: user.id, action: "enquiry.replied", target_type: "enquiry", target_id: id, request_id: request.headers.get("x-request-id") || crypto.randomUUID() });
  return ok(request, data, 201);
}

async function createReport(request: Request, admin: SupabaseClient, user: User, listingId: string) {
  const roleError = await requireRole(request, admin, user, "student");
  if (roleError) return roleError;
  const input = await body(request);
  const category = stringField(input?.category, 3, 80);
  const explanation = input?.explanation === undefined ? "" : stringField(input.explanation, 0, 500);
  const idempotencyKey = request.headers.get("idempotency-key") || stringField(input?.idempotency_key, 8, 160);
  if (!category || !idempotencyKey) return fail(request, 400, "VALIDATION_ERROR", "A report category and idempotency key are required.");
  const requestHash = await hash({ listingId, category, explanation });
  const { data, error } = await admin.rpc("create_listing_report", { p_listing_id: listingId, p_reporter_id: user.id, p_category: category, p_explanation: explanation || "", p_idempotency_key: idempotencyKey, p_request_hash: requestHash });
  if (error) return databaseError(request, error);
  const result = data as { status: number; data: unknown };
  // The report INSERT trigger records its event atomically, once on first write.
  return ok(request, result.data, result.status || 201);
}

async function signedMedia(request: Request, admin: SupabaseClient, user: User | null, mediaId: string) {
  const params = new URL(request.url).searchParams, variant = params.get("variant") || "display";
  if (!uuidPattern.test(mediaId) || !["display", "thumbnail"].includes(variant) || [...params.keys()].some(k => k !== "variant") || params.getAll("variant").length > 1) {
    return fail(request, 400, "MEDIA_INPUT_INVALID", "Choose a supported media variant.", {}, noStore);
  }
  const { data: path, error: accessError } = await admin.rpc("authorized_media_variant", { p_actor: user?.id || null, p_media: mediaId, p_variant: variant });
  if (accessError) return fail(request, 503, "MEDIA_UNAVAILABLE", "The media item is temporarily unavailable.", {}, noStore);
  if (!path) return fail(request, 404, "MEDIA_NOT_FOUND", "The media item could not be found.", {}, noStore);
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(path as string, 60);
  if (error || !data?.signedUrl) return fail(request, 503, "MEDIA_UNAVAILABLE", "The media item is temporarily unavailable.", {}, noStore);
  const signed = new URL(data.signedUrl);
  const publicUrl = new URL(signed.pathname + signed.search, publicStorageBase).href;
  return ok(request, { url: publicUrl, expires_in: 60, variant }, 200, noStore);
}

function mediaFailure(request: Request, error: { code?: string; message?: string }) {
  const known = (error.message || "").match(/(?:MEDIA_[A-Z_]+|VERSION_CONFLICT|REQUEST_VERSION_REQUIRED|IDEMPOTENCY_KEY_REUSED|STATE_NOT_ALLOWED|AUTHORIZATION_DENIED)/)?.[0];
  const code = known || "MEDIA_UNAVAILABLE";
  let status = 422;
  if (error.code === "42501") status = 403;
  else if (error.code === "40001" || error.code === "23505" || ["MEDIA_BUSY", "MEDIA_SOURCE_NOT_READY", "MEDIA_PHOTO_LIMIT", "STATE_NOT_ALLOWED"].includes(code)) status = 409;
  else if (code === "MEDIA_TICKET_EXPIRED") status = 410;
  else if (code.includes("UNAVAILABLE") || code === "MEDIA_CAPACITY_EXCEEDED") status = 503;
  else if (error.code === "22023") status = 400;
  return fail(request, status, code, "The media request could not be completed. Check its state and try again.", {},
    { ...noStore, ...(status === 503 || code === "MEDIA_BUSY" ? { "Retry-After": "60" } : {}) });
}
async function mediaOwner(request: Request, admin: SupabaseClient, user: User) {
  if (user.account_type !== "owner") return fail(request, 403, "ROLE_NOT_ALLOWED", "An active owner account is required.", {}, noStore);
  // Fail closed for new upload work if the rate-limit store is unavailable.
  const limited = await admin.rpc("consume_rate_limit", { p_bucket_key: `media:${user.id}`, p_limit: 30, p_window_seconds: 60 }).maybeSingle();
  if (limited.error || !limited.data) return fail(request, 503, "MEDIA_UNAVAILABLE", "Media requests are temporarily unavailable.", {}, noStore);
  if (!limited.data.allowed) return fail(request, 429, "RATE_LIMITED", "Try again shortly.", {}, { ...noStore, "Retry-After": String(limited.data.retry_after_seconds) });
  return null;
}
async function reserveMedia(request: Request, admin: SupabaseClient, user: User, revision: string) {
  const denied = await mediaOwner(request, admin, user); if (denied) return denied;
  const input = await mediaJson(request, ["listing_version", "revision_version", "mime_type", "extension", "byte_size", "sort_order"]);
  const key = stringField(request.headers.get("idempotency-key"), 8, 160);
  const listingVersion = expectedVersion(null, input?.listing_version), revisionVersion = expectedVersion(null, input?.revision_version);
  try { uploadInput(input?.mime_type, input?.extension, input?.byte_size); }
  catch { return fail(request, 400, "MEDIA_INPUT_INVALID", "Choose a supported static image within the size limit.", {}, noStore); }
  if (!key || listingVersion === null || revisionVersion === null || !Number.isInteger(input?.sort_order) || Number(input?.sort_order) < 0 || Number(input?.sort_order) > 4) {
    return fail(request, 400, "MEDIA_INPUT_INVALID", "Current versions, photo order and an idempotency key are required.", {}, noStore);
  }
  const { data, error } = await admin.rpc("reserve_media_upload", { p_actor: user.id, p_revision: revision,
    p_listing_version: listingVersion, p_revision_version: revisionVersion, p_mime: input!.mime_type,
    p_extension: input!.extension, p_size: input!.byte_size, p_sort: input!.sort_order, p_key: key });
  if (error) return mediaFailure(request, error);
  const { raw_path: path, ...result } = data;
  return ok(request, { ...result, ...(path ? { upload: { bucket: "listing-media-quarantine", path, method: "POST", upsert: false,
    authorization: "existing-owner-bearer", url: `${publicStorageBase}/storage/v1/object/listing-media-quarantine/${path}` } } : {}) }, 201, noStore);
}
async function finalizeMedia(request: Request, admin: SupabaseClient, user: User, id: string) {
  const denied = await mediaOwner(request, admin, user); if (denied) return denied;
  const workerSecret = Deno.env.get("RETENTION_CRON_SECRET");
  if (!workerSecret) return fail(request, 503, "MEDIA_PROCESSING_UNAVAILABLE", "Media processing is temporarily unavailable.", {}, noStore);
  const input = await mediaJson(request, ["listing_version", "revision_version"]);
  const lv = expectedVersion(null, input?.listing_version), rv = expectedVersion(null, input?.revision_version);
  if (lv === null || rv === null) return fail(request, 400, "VERSION_REQUIRED", "Current listing and revision versions are required.", {}, noStore);
  const begun = await admin.rpc("begin_media_processing", { p_actor: user.id, p_upload: id, p_listing_version: lv, p_revision_version: rv });
  if (begun.error) return mediaFailure(request, begun.error);
  if (begun.data.status === "ready") return ok(request, begun.data, 200, noStore);
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  let response: Response;
  try {
    response = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/media-processor`, { method: "POST",
      headers: { Authorization: `Bearer ${service}`, apikey: service, "x-media-processor-secret": workerSecret, "Content-Type": "application/json", "x-request-id": request.headers.get("x-request-id")! },
      body: JSON.stringify({ id, lease_id: begun.data.lease_id }), signal: AbortSignal.timeout(110000) });
  } catch { return fail(request, 503, "MEDIA_PROCESSING_PENDING", "Check the upload status before retrying finalization.", {}, noStore); }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.data) return mediaFailure(request, { message: result?.error?.code || "MEDIA_PROCESSING_UNAVAILABLE" });
  return ok(request, result.data, 200, noStore);
}
async function mediaStatus(request: Request, admin: SupabaseClient, user: User, id: string) {
  if (user.account_type !== "owner") return fail(request, 403, "ROLE_NOT_ALLOWED", "An owner account is required.", {}, noStore);
  const { data, error } = await admin.rpc("media_upload_status", { p_actor: user.id, p_upload: id });
  if (error) return mediaFailure(request, error);
  return data ? ok(request, data, 200, noStore) : fail(request, 404, "MEDIA_NOT_FOUND", "The upload could not be found.", {}, noStore);
}
async function removeMedia(request: Request, admin: SupabaseClient, user: User, id: string) {
  const denied = await mediaOwner(request, admin, user); if (denied) return denied;
  const input = await mediaJson(request, ["listing_version", "revision_version"]);
  const lv = expectedVersion(null, input?.listing_version), rv = expectedVersion(null, input?.revision_version);
  if (lv === null || rv === null) return fail(request, 400, "VERSION_REQUIRED", "Current listing and revision versions are required.", {}, noStore);
  const { data, error } = await admin.rpc("remove_draft_media", { p_actor: user.id, p_media: id, p_listing_version: lv, p_revision_version: rv });
  return error ? mediaFailure(request, error) : ok(request, data, 200, noStore);
}

async function requireStaff(request: Request, _admin: SupabaseClient, user: User) {
  return user.staff_role
    ? null : fail(request, 403, "STAFF_REQUIRED", "Staff authorization is required for this action.");
}

async function moderationQueue(request: Request, admin: SupabaseClient, user: User) {
  let query;
  try { query = moderationQuery(new URL(request.url).searchParams); }
  catch { return fail(request, 400, "INVALID_MODERATION_QUERY", "Choose a valid queue filter or cursor."); }
  const limited = await admin.rpc("consume_rate_limit", { p_bucket_key: `moderation-queue:${user.id}`, p_limit: 60, p_window_seconds: 60 }).maybeSingle();
  if (limited.error || !limited.data) return fail(request, 503, "MODERATION_UNAVAILABLE", "Moderation data is temporarily unavailable.");
  if (!limited.data.allowed) return fail(request, 429, "RATE_LIMITED", "Try again shortly.", {}, { "Retry-After": String(limited.data.retry_after_seconds) });
  // Recheck live staff authority inside the RPC with the caller's verified JWT.
  const { data, error } = await database(request).rpc("moderation_queue", {
    p_limit: query.limit + 1, p_category: query.category, p_locality_id: query.locality_id,
    p_after_time: query.after?.submitted_at || null, p_after_id: query.after?.revision_id || null,
  });
  if (error) {
    if (error.code === "42501") return fail(request, 403, "STAFF_REQUIRED", "Staff authorization is required for this action.");
    if (["22023", "22007", "22008"].includes(error.code)) return fail(request, 400, "INVALID_MODERATION_QUERY", "Choose a valid queue filter or cursor.");
    return fail(request, 503, "MODERATION_UNAVAILABLE", "Moderation data is temporarily unavailable.");
  }
  try {
    if (!Array.isArray(data) || data.length > query.limit + 1) throw new Error("INVALID_MODERATION_PROJECTION");
    const items = data.map(moderationQueueItem), visible = items.slice(0, query.limit), more = items.length > query.limit;
    return ok(request, visible, 200, noStore, { limit: query.limit, has_more: more,
      next_cursor: more ? moderationCursor(data[query.limit - 1], query) : null });
  } catch { return fail(request, 503, "MODERATION_UNAVAILABLE", "Moderation data is temporarily unavailable."); }
}

async function moderationDecision(request: Request, admin: SupabaseClient, user: User, listingId: string) {
  if (new URL(request.url).search) return fail(request, 400, "INVALID_MODERATION_DECISION", "Decision query parameters are not supported.");
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return fail(request, 400, "INVALID_MODERATION_DECISION", "A JSON decision is required.");
  }
  let command;
  try { command = moderationDecisionInput(await mediaJson(request, decisionKeys)); }
  catch { return fail(request, 400, "INVALID_MODERATION_DECISION", "Provide a supported decision and current state, revision and versions."); }
  const limited = await admin.rpc("consume_rate_limit", { p_bucket_key: `moderation-decision:${user.id}`, p_limit: 30, p_window_seconds: 60 }).maybeSingle();
  if (limited.error || !limited.data) return fail(request, 503, "MODERATION_UNAVAILABLE", "Moderation is temporarily unavailable.");
  if (!limited.data.allowed) return fail(request, 429, "RATE_LIMITED", "Try again shortly.", {}, { "Retry-After": String(limited.data.retry_after_seconds) });
  const incoming = request.headers.get("x-request-id"), requestId = incoming && uuidPattern.test(incoming) ? incoming : crypto.randomUUID();
  const { data, error } = await database(request).rpc("moderation_decision", {
    p_listing_id: listingId, p_revision_id: command.revision_id, p_expected_listing_version: command.listing_version,
    p_expected_revision_version: command.revision_version, p_expected_state: command.expected_state, p_action: command.action,
    p_reason: command.reason, p_report_id: command.report_id, p_expected_report_version: command.report_version,
    p_report_outcome: command.report_outcome, p_request_id: requestId,
  });
  if (error) {
    if (error.code === "42501") return fail(request, 403, "AUTHORIZATION_DENIED", "This account cannot perform that decision.");
    if (error.code === "40001") return fail(request, 409, "VERSION_CONFLICT", "This record changed. Reload it before deciding.");
    if (error.code === "55000") return fail(request, 409, "STATE_NOT_ALLOWED", "This state no longer permits that decision.");
    if (["22023", "22P02"].includes(error.code)) return fail(request, 400, "INVALID_MODERATION_DECISION", "Check the decision and its preconditions.");
    if (["23514", "23503"].includes(error.code)) return fail(request, 422, "INVALID_APPROVAL", "The revision does not meet publication requirements.");
    return fail(request, 503, "MODERATION_UNAVAILABLE", "Moderation is temporarily unavailable.");
  }
  try { return ok(request, moderationDecisionResult(data), 200, noStore, { request_id: requestId }); }
  catch { return fail(request, 503, "MODERATION_UNAVAILABLE", "Reload the record to confirm its decision state."); }
}

async function auditHistory(request: Request, admin: SupabaseClient, user: User) {
  let query;
  try { query = auditQuery(new URL(request.url).searchParams); }
  catch { return fail(request, 400, "INVALID_AUDIT_QUERY", "Choose a valid history filter or cursor."); }
  const limited = await admin.rpc("consume_rate_limit", { p_bucket_key: `audit-history:${user.id}`, p_limit: 60, p_window_seconds: 60 }).maybeSingle();
  if (limited.error || !limited.data) return fail(request, 503, "AUDIT_UNAVAILABLE", "Audit history is temporarily unavailable.");
  if (!limited.data.allowed) return fail(request, 429, "RATE_LIMITED", "Try again shortly.", {}, { "Retry-After": String(limited.data.retry_after_seconds) });
  const { data, error } = await database(request).rpc("audit_history", { p_limit: query.limit + 1, p_target_type: query.target_type,
    p_target_id: query.target_id, p_action: query.action, p_request_id: query.request_id,
    p_before_time: query.before?.created_at || null, p_before_id: query.before?.id || null });
  if (error) {
    if (error.code === "42501") return fail(request, 403, "STAFF_REQUIRED", "Staff authorization is required for this action.");
    if (["22023", "22007", "22008"].includes(error.code)) return fail(request, 400, "INVALID_AUDIT_QUERY", "Choose a valid history filter or cursor.");
    return fail(request, 503, "AUDIT_UNAVAILABLE", "Audit history is temporarily unavailable.");
  }
  try {
    if (!Array.isArray(data) || data.length > query.limit + 1) throw new Error();
    const items = data.map(auditItem), more = items.length > query.limit;
    return ok(request, items.slice(0, query.limit), 200, noStore, { limit: query.limit, has_more: more,
      next_cursor: more ? auditCursor(data[query.limit - 1], query) : null });
  } catch { return fail(request, 503, "AUDIT_UNAVAILABLE", "Audit history is temporarily unavailable."); }
}

function databaseError(request: Request, error: { message?: string; code?: string }) {
  const code = error.message || "";
  if (error.code === "54000" || code.includes("RATE_LIMITED")) return fail(request, 429, "RATE_LIMITED", "Too many requests. Try again later.", {}, { "Retry-After": "60" });
  if (error.code === "55000") return fail(request, 409, "STATE_NOT_ALLOWED", "This record no longer allows that action.");
  if (["22023", "22P02", "22007", "22008"].includes(error.code || "") && !code.includes("IDEMPOTENCY_KEY_REUSED")) return fail(request, 400, "VALIDATION_ERROR", "Check the submitted fields and current versions.");
  if (error.code === "42501") return fail(request, 403, "AUTHORIZATION_DENIED", "This account cannot perform that action.");
  if (error.code === "40001") return fail(request, 409, "VERSION_CONFLICT", "This record changed. Reload it before trying again.");
  if (code.includes("REQUEST_VERSION_REQUIRED")) return fail(request, 400, "VERSION_REQUIRED", "A current record version is required.");
  if (code.includes("STATE_NOT_ALLOWED")) return fail(request, 409, "STATE_NOT_ALLOWED", "This record no longer allows that action.");
  if (code.includes("LISTING_NOT_FOUND")) return fail(request, 404, "LISTING_NOT_FOUND", "The listing could not be found.");
  if (code.includes("ACTIVE_ENQUIRY_EXISTS")) return fail(request, 409, "ACTIVE_ENQUIRY_EXISTS", "You already have an active enquiry for this listing.");
  if (code.includes("OPEN_REPORT_EXISTS")) return fail(request, 409, "OPEN_REPORT_EXISTS", "You already reported this listing.");
  if (code.includes("IDEMPOTENCY_KEY_REUSED")) return fail(request, 409, "IDEMPOTENCY_KEY_REUSED", "This idempotency key was already used for another request.");
  if (code.includes("OWNER_REPLY_ALREADY_SENT")) return fail(request, 409, "OWNER_REPLY_ALREADY_SENT", "The owner response has already been sent.");
  if (code.includes("OWNER_CANNOT_ENQUIRE")) return fail(request, 422, "OWNER_CANNOT_ENQUIRE", "Owners cannot enquire about their own listing.");
  if (code.includes("ENQUIRY_NOT_AVAILABLE")) return fail(request, 409, "ENQUIRY_NOT_AVAILABLE", "This enquiry is no longer available for that action.");
  if (!error.code || /^(08|53|57|PGRST)/.test(error.code)) return fail(request, 503, "BACKEND_UNAVAILABLE", "The service is temporarily unavailable.");
  return fail(request, 422, "BUSINESS_RULE_FAILED", "The request could not be completed.");
}

async function handleRequest(request: Request) {
  const headers = new Headers(request.headers);
  headers.set("x-request-id", correlationId(headers.get("x-request-id")));
  request = new Request(request, { headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: responseHeaders(request) });
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, "").replace(/\/$/, "") || "/";
  if (path === `/${apiVersion}/health` && request.method === "GET") return ok(request, { status: "ok", service: "room-point-api" });
  try {
    if (path === "/v1/status" || path === "/v1/listing-filters" || path === "/v1/listings" || path.startsWith("/v1/listings/")) {
      const availability = await database().rpc("platform_availability");
      if (availability.error || typeof availability.data?.maintenance !== "boolean") return fail(request, 503, "LISTINGS_UNAVAILABLE", "Listings are temporarily unavailable.");
      if (path === "/v1/status" && request.method === "GET") return ok(request, availability.data, 200, noStore);
      if (availability.data.maintenance) return fail(request, 503, "MAINTENANCE", "Room Point is undergoing maintenance.", {}, {"Retry-After":"60"});
    }
    // Public discovery never resolves a session or uses the service credential.
    if (path === `/${apiVersion}/listings` && request.method === "GET") return await publicListings(request);
    if (path === `/${apiVersion}/listing-filters` && request.method === "GET") return await publicFilters(request);
    const detail = path.match(/^\/v1\/listings\/([^/]+)$/);
    if (detail && request.method === "GET") {
      let slug: string;
      try { slug = decodeURIComponent(detail[1]); } catch { return fail(request, 400, "INVALID_DISCOVERY_QUERY", "Choose a valid listing URL."); }
      return await listingBySlug(request, slug);
    }
    if (path.startsWith(`/${apiVersion}/listings/`) && request.method === "GET") return fail(request, 404, "NOT_FOUND", "The requested API resource was not found.");
    const { admin } = clients(request);
    const maybeUser = await authenticated(request, admin, false);
    if (maybeUser instanceof Response) return maybeUser;
    if (path.startsWith(`/${apiVersion}/media/`) && request.method === "GET") return signedMedia(request, admin, maybeUser, path.split("/")[3] || "");
    const protectedUser = maybeUser || await authenticated(request, admin, true);
    if (protectedUser instanceof Response) return protectedUser;
    if (!protectedUser) return fail(request, 401, "AUTHENTICATION_REQUIRED", "Sign in is required for this action.");

    if (["POST","PATCH"].includes(request.method) && !path.startsWith("/v1/admin/") && !path.startsWith("/v1/moderation/")) {
      const availability = await database(request).rpc("platform_availability");
      if (availability.error) return fail(request, 503, "BACKEND_UNAVAILABLE", "The service is temporarily unavailable.");
      if (availability.data?.maintenance !== false) return fail(request, 503, "MAINTENANCE", "Room Point is undergoing maintenance.", {}, {"Retry-After":"60"});
    }

    const domainQuota = path === "/v1/moderation/listings" || path === "/v1/moderation/audit-events"
      || /^\/v1\/moderation\/listings\/[0-9a-f-]{36}\/decisions$/i.test(path)
      || /^\/v1\/listings\/[0-9a-f-]{36}\/(?:enquiries|reports)$/i.test(path)
      || path.startsWith("/v1/owner/media-uploads/") || path.startsWith("/v1/owner/revisions/");
    if (!domainQuota) {
      const requestLimit = await checkRateLimit(request, admin, protectedUser.id);
      if (requestLimit) return requestLimit;
    }
    const applicationResponse = await applicationRoute({ request, path, user: protectedUser, db: database(request), admin,
      ok: (data, status = 200, meta = {}) => ok(request, data, status, noStore, meta),
      fail: (status, code, message) => fail(request, status, code, message, {}, noStore),
      databaseError: error => databaseError(request, error) });
    if (applicationResponse) return applicationResponse;
    const reserve = path.match(/^\/v1\/owner\/revisions\/([0-9a-f-]{36})\/media-uploads$/i);
    if (reserve && uuidPattern.test(reserve[1]) && request.method === "POST") return reserveMedia(request, admin, protectedUser, reserve[1]);
    const upload = path.match(/^\/v1\/owner\/media-uploads\/([0-9a-f-]{36})(?:\/(finalize|remove))?$/i);
    if (upload && uuidPattern.test(upload[1])) {
      if (!upload[2] && request.method === "GET") return mediaStatus(request, admin, protectedUser, upload[1]);
      if (upload[2] === "finalize" && request.method === "POST") return finalizeMedia(request, admin, protectedUser, upload[1]);
      if (upload[2] === "remove" && request.method === "POST") return removeMedia(request, admin, protectedUser, upload[1]);
    }
    if (path === `/${apiVersion}/me/enquiries` && request.method === "GET") return listMyEnquiries(request, admin, protectedUser);
    if (path.startsWith(`/${apiVersion}/me/enquiries/`) && request.method === "GET") return enquiryDetail(request, admin, protectedUser, path.split("/")[4] || "");
    if (path.startsWith(`/${apiVersion}/me/enquiries/`) && path.endsWith("/close") && request.method === "POST") return closeEnquiry(request, admin, protectedUser, path.split("/")[4] || "");
    if (path.startsWith(`/${apiVersion}/listings/`) && path.endsWith("/enquiries") && request.method === "POST") return createEnquiry(request, admin, protectedUser, path.split("/")[3] || "");
    if (path.startsWith(`/${apiVersion}/listings/`) && path.endsWith("/reports") && request.method === "POST") return createReport(request, admin, protectedUser, path.split("/")[3] || "");
    if (path === `/${apiVersion}/owner/enquiries` && request.method === "GET") return ownerEnquiries(request, admin, protectedUser);
    if (/^\/v1\/owner\/enquiries\/[0-9a-f-]{36}$/i.test(path) && request.method === "GET") {
      const roleError = await requireRole(request, admin, protectedUser, "owner");
      return roleError || enquiryDetail(request, admin, protectedUser, path.split("/")[4]);
    }
    if (path.startsWith(`/${apiVersion}/owner/enquiries/`) && path.endsWith("/reply") && request.method === "POST") return ownerReply(request, admin, protectedUser, path.split("/")[4] || "");
    if (path.startsWith(`/${apiVersion}/moderation/`)) {
      const staffError = await requireStaff(request, admin, protectedUser);
      if (staffError) return staffError;
      if (path === `/${apiVersion}/moderation/audit-events` && request.method === "GET") return await auditHistory(request, admin, protectedUser);
      if (path === `/${apiVersion}/moderation/listings` && request.method === "GET") {
        return moderationQueue(request, admin, protectedUser);
      }
      const decision = path.match(/^\/v1\/moderation\/listings\/([0-9a-f-]{36})\/decisions$/i);
      if (decision && uuidPattern.test(decision[1]) && request.method === "POST") {
        return moderationDecision(request, admin, protectedUser, decision[1]);
      }
    }
    return fail(request, 404, "NOT_FOUND", "The requested API resource was not found.");
  } catch {
    console.error("room-point-api", { event: "request_failed" });
    return fail(request, 500, "INTERNAL_ERROR", "The backend could not complete the request.");
  }
}

Deno.serve(async request => {
  const started = performance.now();
  const response = await handleRequest(request);
  console.log(JSON.stringify(requestMetric({method:request.method,pathname:new URL(request.url).pathname,
    status:response.status,elapsedMs:performance.now()-started,requestId:response.headers.get("x-request-id")})));
  return response;
});

