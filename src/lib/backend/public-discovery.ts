import type { PublicListing } from "../../shared/contracts/listings";

export type PublicFailure = "unavailable" | "not-found" | "invalid";
import { browserPublicKey } from "./public-key.ts";

export class PublicReadError extends Error {
  kind: PublicFailure;
  constructor(kind: PublicFailure = "unavailable") {
    super(kind === "not-found" ? "This listing is no longer available." : kind === "invalid" ? "Check the filters in this link." : "Public listings are temporarily unavailable.");
    this.name = "PublicReadError";
    this.kind = kind;
  }
}
export type PageMeta = { limit: number; has_more: boolean; next_cursor: string | null };
export type ListingPage = { data: PublicListing[]; meta: PageMeta };
export type LocationChoice = { id: string; name: string; city_id?: string; state?: string };
export type LocationPage = { data: { cities: LocationChoice[]; localities: LocationChoice[] }; meta: PageMeta & { mode: "cities" | "localities" } };
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const text = (v: unknown, min: number, max: number): v is string => typeof v === "string" && Array.from(v.trim()).length >= min && Array.from(v.trim()).length <= max;
const list = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 30 && v.every(item => text(item, 1, 120));
const invalid = (): never => { throw new PublicReadError(); };

// Validate and rebuild the public DTO. Unknown fields never enter component state.
export function readPublicListing(value: unknown): PublicListing {
  if (!object(value)) return invalid();
  const { id, slug, kind, category, title, city, locality, rent, deposit, description, amenities, availability, approved_photo_ids: photos, updated_at } = value;
  if (!uuid(id) || (kind !== "residential" && kind !== "shop") || typeof slug !== "string" || !slug.trim() || /[\x00-\x1f\x7f]/.test(slug)
    || (category !== "pg" && category !== "private_room" && category !== "whole_apartment" && category !== "shop")
    || kind !== (category === "shop" ? "shop" : "residential") || value.reviewed_for_publication !== true
    || !text(title, 5, 120) || !text(city, 1, 120) || !text(locality, 1, 120) || !text(description, 20, 3000)
    || typeof rent !== "number" || !Number.isSafeInteger(rent) || rent < 1 || rent > 10000000
    || typeof deposit !== "number" || !Number.isSafeInteger(deposit) || deposit < 0 || !list(amenities)
    || (availability !== "available_now" && availability !== "available_from")
    || !Array.isArray(photos) || photos.length < 1 || photos.length > 5 || !photos.every(uuid) || new Set(photos).size !== photos.length
    || typeof updated_at !== "string" || !Number.isFinite(Date.parse(updated_at))) return invalid();
  const optional = (key: string, max = 120): string | null => {
    const v = value[key]; if (v === null || v === undefined) return null;
    if (!text(v, 0, max)) return invalid(); return v;
  };
  const rules = value.house_rules ?? [];
  if (!list(rules)) return invalid();
  const shopCategory = kind === "shop" ? optional("shop_category") : null;
  const businessHours = kind === "shop" ? optional("business_hours", 500) : null;
  if (kind === "shop" && (!shopCategory?.trim() || !businessHours?.trim() || Array.from(shopCategory).length > 120 || Array.from(businessHours).length > 500)) return invalid();
  return { id, slug, kind, category, title, city, locality, rent, deposit, description,
    amenities: [...amenities], availability, approved_photo_ids: [...photos], reviewed_for_publication: true, updated_at,
    occupancy: kind === "shop" ? null : optional("occupancy"), bedrooms: kind === "shop" ? null : optional("bedrooms"), meals: kind === "shop" ? null : optional("meals"), furnishing: optional("furnishing"),
    house_rules: [...rules], available_from: optional("available_from"), shop_category: shopCategory, business_hours: businessHours };
}
function meta(value: unknown): PageMeta {
  if (!object(value) || typeof value.limit !== "number" || !Number.isInteger(value.limit) || value.limit < 1 || value.limit > 50
    || typeof value.has_more !== "boolean" || (value.has_more
      ? typeof value.next_cursor !== "string" || !/^[A-Za-z0-9_-]{1,2048}$/.test(value.next_cursor)
      : value.next_cursor !== null)) return invalid();
  return { limit: value.limit, has_more: value.has_more, next_cursor: value.next_cursor as string | null };
}

// No Auth client, session lookup, cookies, storage or fallback fixtures. Tests
// inject transport/configuration; the browser adapter supplies only public config.
export function createPublicDiscoveryClient(options: { baseUrl: string; publishableKey: string; timeoutMs?: number; fetcher?: typeof fetch; configure?: () => void }) {
  const fetcher = options.fetcher ?? fetch;
  async function get(path: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    const controller = new AbortController(), abort = () => controller.abort();
    if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(abort, options.timeoutMs ?? 12000);
    try {
      options.configure?.();
      const url = new URL(options.baseUrl);
      if ((url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
        || url.username || url.password || url.search || url.hash || !browserPublicKey(options.publishableKey, options.baseUrl)) return invalid();
      const response = await fetcher(options.baseUrl.replace(/\/$/, "") + path, {
        method: "GET", headers: { Accept: "application/json", apikey: options.publishableKey },
        signal: controller.signal, cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
      });
      // Cache-Control is CORS-safelisted. A gateway advertising reusable data
      // violates the public contract; never display it as current information.
      if (!response.headers.get("cache-control")?.split(",").some(value => value.trim().toLowerCase() === "no-store")) return invalid();
      const json: unknown = await response.json();
      if (controller.signal.aborted) return invalid();
      if (!response.ok || !object(json) || json.error) {
        if (response.status === 404 && object(json) && object(json.error) && json.error.code === "LISTING_NOT_FOUND") throw new PublicReadError("not-found");
        if (response.status === 400 && object(json) && object(json.error) && json.error.code === "INVALID_DISCOVERY_QUERY") throw new PublicReadError("invalid");
        return invalid();
      }
      return json;
    } catch (error) { throw error instanceof PublicReadError ? error : new PublicReadError(); }
    finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
  }
  return {
    async browse(params = new URLSearchParams(), signal?: AbortSignal): Promise<ListingPage> {
      const payload = await get("/v1/listings?" + params, signal), pagination = meta(payload.meta);
      if (pagination.limit !== Number(params.get("limit") ?? 20)) return invalid();
      const kind = params.get("kind") ?? (params.get("category") === "shop" ? "shop" : "residential");
      if (!Array.isArray(payload.data) || payload.data.length > pagination.limit) return invalid();
      const data = payload.data.map(readPublicListing);
      if (data.some(row => row.kind !== kind) || new Set(data.map(row => row.id)).size !== data.length
        || (pagination.has_more && (data.length !== pagination.limit || pagination.next_cursor === params.get("cursor")))) return invalid();
      return { data, meta: pagination };
    },
    async detail(slug: string, signal?: AbortSignal) {
      if (!slug.trim() || /[\x00-\x1f\x7f]/.test(slug)) throw new PublicReadError("invalid");
      const payload = await get("/v1/listings/" + encodeURIComponent(slug), signal), row = readPublicListing(payload.data);
      if (row.slug !== slug) return invalid(); return row;
    },
    async locations(params = new URLSearchParams(), signal?: AbortSignal): Promise<LocationPage> {
      const payload = await get("/v1/listing-filters?" + params, signal), pagination = meta(payload.meta);
      if (pagination.limit !== Number(params.get("limit") ?? 20)) return invalid();
      if (!object(payload.meta) || !object(payload.data) || (payload.meta.mode !== "cities" && payload.meta.mode !== "localities")) return invalid();
      const mode = payload.meta.mode;
      if (mode !== (params.has("city") || params.has("city_id") ? "localities" : "cities") || payload.data.kind !== (params.get("kind") ?? "residential")) return invalid();
      const read = (v: unknown, local: boolean): LocationChoice[] => {
        if (!Array.isArray(v) || v.length > pagination.limit) return invalid();
        const rows = v.map(item => {
          if (!object(item) || !uuid(item.id) || !text(item.name, 1, 120) || (local ? !uuid(item.city_id) : !text(item.state, 1, 120))) return invalid();
          return { id: item.id, name: item.name, ...(local ? { city_id: item.city_id as string } : { state: item.state as string }) };
        });
        if (new Set(rows.map(row => row.id)).size !== rows.length) return invalid(); return rows;
      };
      const cities = read(payload.data.cities, false), localities = read(payload.data.localities, true);
      if ((mode === "cities" && localities.length) || (mode === "localities" && cities.length)
        || (pagination.has_more && ((mode === "cities" ? cities : localities).length !== pagination.limit || pagination.next_cursor === params.get("cursor")))) return invalid();
      return { data: { cities, localities }, meta: { ...pagination, mode } };
    },
  };
}
