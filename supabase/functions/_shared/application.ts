import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import type { AuthorizationContext } from "./authorization.ts";
import { expectedVersion } from "./authorization.ts";
import { boundedBytes } from "./media/io.ts";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ownerFields = "id,slug,title,kind,category,status,version,published_revision_id,created_at,updated_at";
const revisionFields = "id,listing_id,payload,schema_version,status,version,revision_number,review_reason,created_at,submitted_at";
type Context = {
  request: Request; path: string; user: AuthorizationContext; db: SupabaseClient; admin: SupabaseClient;
  ok: (data: unknown, status?: number, meta?: Record<string, unknown>) => Response;
  fail: (status: number, code: string, message: string) => Response;
  databaseError: (error: { code?: string; message?: string }) => Response;
};
export async function applicationBody(request: Request, keys: string[]) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) return null;
  try {
    const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await boundedBytes(request.body, 16384)));
    return value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).every(k => keys.includes(k))
      ? value as Record<string, unknown> : null;
  } catch { return null; }
}
export function privatePage(params: URLSearchParams, extras: string[] = []) {
  if ([...params.keys()].some(k => !["limit", "offset", ...extras].includes(k) || params.getAll(k).length !== 1)) return null;
  const limit = params.get("limit") || "20", offset = params.get("offset") || "0";
  if (!/^[1-9][0-9]?$/.test(limit) || +limit > 50 || !/^(0|[1-9][0-9]{0,5})$/.test(offset)) return null;
  return { limit: +limit, offset: +offset };
}

/** RLS reads use the actor JWT; service-only writers receive only verified identity. */
export async function applicationRoute(c: Context): Promise<Response | null> {
  const { request, path, user, db, admin, ok, fail, databaseError } = c;
  const method = request.method, params = new URL(request.url).searchParams;
  if (path === "/v1/me" && method === "GET") {
    const { data, error } = await db.from("profiles").select("id,display_name,account_type,status,created_at,updated_at").eq("id", user.id).single();
    return error ? fail(503, "PROFILE_UNAVAILABLE", "Account data is temporarily unavailable.") : ok({ ...data, staff_role: user.staff_role });
  }
  if (path === "/v1/me" && method === "PATCH") {
    const input = await applicationBody(request, ["display_name"]);
    if (typeof input?.display_name !== "string" || input.display_name.trim().length < 2 || input.display_name.trim().length > 80) {
      return fail(400, "VALIDATION_ERROR", "Use a display name of 2–80 characters.");
    }
    const { data, error } = await db.from("profiles").update({ display_name: input.display_name.trim() }).eq("id", user.id)
      .select("id,display_name,account_type,status,created_at,updated_at").single();
    return error ? databaseError(error) : ok({ ...data, staff_role: user.staff_role });
  }
  if(path==="/v1/me/deletion-request"&&method==="POST"){
    try{
      const token=request.headers.get("authorization")!.split(/ +/)[1],claims=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
      if(claims.sub!==user.id||!Array.isArray(claims.amr)||!claims.amr.some((entry:{method?:string;timestamp?:number})=>entry.method==="password"&&typeof entry.timestamp==="number"&&entry.timestamp>=Date.now()/1000-900&&entry.timestamp<=Date.now()/1000+60))
        return fail(403,"REAUTHENTICATION_REQUIRED","Sign in again with your password before requesting deletion.");
    }catch{return fail(403,"REAUTHENTICATION_REQUIRED","Sign in again before requesting deletion.");}
    const input=await applicationBody(request,["confirm","expected_updated_at"]);
    if(input?.confirm!==true||typeof input.expected_updated_at!=="string")return fail(400,"VALIDATION_ERROR","Confirm the request using current account details.");
    const {data,error}=await admin.rpc("request_account_deletion",{p_actor:user.id,p_expected_updated_at:input.expected_updated_at});
    return error?databaseError(error):ok(data,202);
  }
  if (path.startsWith("/v1/owner/listings") || path === "/v1/owner/locations") {
    if (user.account_type !== "owner") return fail(403, "ROLE_NOT_ALLOWED", "An owner account is required.");
    if (path === "/v1/owner/locations" && method === "GET") {
      const city = params.get("city_id");
      if ([...params.keys()].some(k => k !== "city_id") || (city && !uuid.test(city))) return fail(400, "VALIDATION_ERROR", "Choose a valid city.");
      const cities = await db.from("cities").select("id,name,state").eq("active", true).order("name").limit(100);
      const localities = city ? await db.from("localities").select("id,city_id,name").eq("active", true).eq("city_id", city).order("name").limit(500) : { data: [], error: null };
      return cities.error || localities.error ? fail(503, "LOCATIONS_UNAVAILABLE", "Locations are unavailable.") : ok({ cities: cities.data, localities: localities.data });
    }
    if (path === "/v1/owner/listings" && method === "GET") {
      const page = privatePage(params,["status"]);
      if (!page) return fail(400, "VALIDATION_ERROR", "Choose a valid page.");
      let query = db.from("listings").select(ownerFields).eq("owner_id", user.id).is("deleted_at", null);
      if (params.has("status")) query = query.eq("status", params.get("status"));
      const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).range(page.offset, page.offset + page.limit);
      return error ? databaseError(error) : ok(data.slice(0, page.limit), 200, { ...page, has_more: data.length > page.limit });
    }
    if (path === "/v1/owner/listings" && method === "POST") {
      const input = await applicationBody(request, ["snapshot"]), key = request.headers.get("idempotency-key");
      if (!input?.snapshot || !key || key.length < 8 || key.length > 160) return fail(400, "VALIDATION_ERROR", "A listing and retry key are required.");
      const { data, error } = await admin.rpc("create_owner_listing", { p_actor: user.id, p_snapshot: input.snapshot, p_key: key });
      return error ? databaseError(error) : ok(data, 201);
    }
    const match = /^\/v1\/owner\/listings\/([0-9a-f-]{36})(\/commands)?$/i.exec(path);
    if (match && uuid.test(match[1])) {
      if (!match[2] && method === "GET") {
        const listing = await db.from("listings").select(ownerFields).eq("id", match[1]).eq("owner_id", user.id).is("deleted_at", null).maybeSingle();
        if (listing.error) return databaseError(listing.error);
        if (!listing.data) return fail(404, "LISTING_NOT_FOUND", "The listing could not be found.");
        const revisions = await db.from("listing_revisions").select(revisionFields).eq("listing_id", match[1]).order("revision_number", { ascending: false });
        const photos = await db.from("listing_media").select("id,revision_id,sort_order,processing_state,moderation_state").eq("listing_id", match[1]).is("deleted_at", null).order("sort_order");
        return revisions.error || photos.error ? fail(503, "LISTING_UNAVAILABLE", "The listing is temporarily unavailable.")
          : ok({ ...listing.data, revisions: revisions.data, photos: photos.data });
      }
      if (match[2] && method === "POST") {
        const input = await applicationBody(request, ["action", "listing_version", "revision_id", "revision_version", "snapshot"]);
        const version = expectedVersion(null, input?.listing_version);
        if (!input || !["save_revision", "submit", "pause", "unavailable", "archive"].includes(String(input.action)) || !version
          || (input.revision_id != null && (typeof input.revision_id !== "string" || !uuid.test(input.revision_id)))) {
          return fail(400, "VALIDATION_ERROR", "Use a supported owner action and current versions.");
        }
        const { data, error } = await admin.rpc("transition_listing", { p_actor_id: user.id, p_listing_id: match[1], p_expected_version: version,
          p_action: input.action, p_snapshot: input.snapshot || null, p_revision_id: input.revision_id || null,
          p_expected_revision_version: input.revision_version || null });
        return error ? databaseError(error) : ok(data);
      }
    }
  }
  const review = /^\/v1\/moderation\/listings\/([0-9a-f-]{36})$/i.exec(path);
  if (review && uuid.test(review[1]) && method === "GET") {
    if (!user.staff_role) return fail(403, "STAFF_REQUIRED", "Active staff membership is required.");
    const listing = await db.from("listings").select(ownerFields).eq("id", review[1]).is("deleted_at", null).maybeSingle();
    if (listing.error) return databaseError(listing.error);
    if (!listing.data) return fail(404, "LISTING_NOT_FOUND", "The listing could not be found.");
    const revisions = await db.from("listing_revisions").select(revisionFields).eq("listing_id", review[1]).order("revision_number", { ascending: false });
    const photos = await db.from("listing_media").select("id,revision_id,sort_order,processing_state,moderation_state").eq("listing_id", review[1]).is("deleted_at", null).order("sort_order");
    return revisions.error || photos.error ? fail(503, "MODERATION_UNAVAILABLE", "Review data is unavailable.")
      : ok({ ...listing.data, revisions: revisions.data, photos: photos.data });
  }
  if(path==="/v1/me/reports"&&method==="GET"){
    if(user.account_type!=="student")return fail(403,"ROLE_NOT_ALLOWED","A student account is required.");
    const page=privatePage(params);if(!page)return fail(400,"VALIDATION_ERROR","Choose a valid report page.");
    const {data,error}=await db.from("listing_reports").select("id,listing_id,category,explanation,status,version,resolution_reason,created_at,resolved_at")
      .eq("reporter_id",user.id).order("created_at",{ascending:false}).order("id",{ascending:false}).range(page.offset,page.offset+page.limit);
    return error?databaseError(error):ok(data.slice(0,page.limit),200,{...page,has_more:data.length>page.limit});
  }
  if (path === "/v1/moderation/reports" && method === "GET") {
    if (!user.staff_role) return fail(403, "STAFF_REQUIRED", "Active staff membership is required.");
    const page = privatePage(params,["status","escalated"]);
    if (!page || (params.has("status") && !["open", "resolved", "dismissed"].includes(params.get("status")!))) return fail(400, "VALIDATION_ERROR", "Choose a valid report filter.");
    if(params.has("escalated")&&!['true','false'].includes(params.get('escalated')!))return fail(400,"VALIDATION_ERROR","Choose a valid escalation filter.");
    const {data,error}=await db.rpc('staff_reports',{p_status:params.get('status'),p_escalated:params.has('escalated')?params.get('escalated')==='true':null,p_limit:page.limit+1,p_offset:page.offset});
    return error ? databaseError(error) : ok(data.slice(0, page.limit), 200, { ...page, has_more: data.length > page.limit });
  }
  const report = /^\/v1\/moderation\/reports\/([0-9a-f-]{36})$/i.exec(path);
  if (report && uuid.test(report[1]) && method === "GET") {
    if (!user.staff_role) return fail(403, "STAFF_REQUIRED", "Active staff membership is required.");
    const {data,error}=await db.rpc('staff_reports',{p_report:report[1],p_limit:1});
    return error ? databaseError(error) : data?.[0] ? ok(data[0]) : fail(404, "REPORT_NOT_FOUND", "The report could not be found.");
  }
  const escalate=/^\/v1\/moderation\/reports\/([0-9a-f-]{36})\/escalate$/i.exec(path);
  if(escalate&&uuid.test(escalate[1])&&method==="POST"){
    if(!user.staff_role)return fail(403,"STAFF_REQUIRED","Active staff membership is required.");
    const input=await applicationBody(request,["expected_version","reason"]);
    if(!input||!expectedVersion(null,input.expected_version)||typeof input.reason!=="string"||!input.reason.trim()||input.reason.length>500)return fail(400,"VALIDATION_ERROR","A current report version and shared reason are required.");
    const {data,error}=await db.rpc('escalate_listing_report',{p_report_id:escalate[1],p_expected_version:input.expected_version,p_reason:input.reason});
    return error?databaseError(error):ok(data);
  }
  if (path === "/v1/admin/overview" || path === "/v1/admin/settings" || /^\/v1\/admin\/accounts\/[0-9a-f-]{36}\/status$/i.test(path)) {
    if (user.staff_role !== "admin") return fail(403, "ADMIN_REQUIRED", "An active administrator membership is required.");
    if (path === "/v1/admin/overview" && method === "GET") {
      const page=privatePage(params);if(!page)return fail(400,"VALIDATION_ERROR","Choose a valid account page.");
      const { data, error } = await db.rpc("admin_workspace",{p_limit:page.limit,p_offset:page.offset});
      return error ? databaseError(error) : ok(data);
    }
    if (path === "/v1/admin/settings" && method === "PATCH") {
      const input = await applicationBody(request, ["maintenance", "expected_version", "reason"]);
      if (!input || typeof input.maintenance !== "boolean" || !expectedVersion(null, input.expected_version)
        || typeof input.reason !== "string" || input.reason.trim().length < 5 || input.reason.length > 500) return fail(400, "VALIDATION_ERROR", "Current settings and a reason are required.");
      const { data, error } = await db.rpc("set_platform_maintenance", { p_enabled: input.maintenance, p_expected_version: input.expected_version, p_reason: input.reason });
      return error ? databaseError(error) : ok(data);
    }
    const status = /^\/v1\/admin\/accounts\/([0-9a-f-]{36})\/status$/i.exec(path);
    if (status && uuid.test(status[1]) && method === "POST") {
      const input = await applicationBody(request, ["status", "expected_updated_at", "reason"]);
      if (!input || !["active", "suspended"].includes(String(input.status)) || typeof input.expected_updated_at !== "string"
        || typeof input.reason !== "string" || input.reason.trim().length < 5 || input.reason.length > 500) return fail(400, "VALIDATION_ERROR", "Current account state and a reason are required.");
      const { data, error } = await db.rpc("set_owner_account_status", { p_target: status[1], p_status: input.status, p_expected_updated_at: input.expected_updated_at, p_reason: input.reason });
      return error ? databaseError(error) : ok(data);
    }
  }
  return null;
}
