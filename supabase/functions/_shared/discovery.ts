const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isoTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
export const discoverySorts = ["recent", "rent_asc", "rent_desc"] as const;
export const discoveryMeals = ["included", "available", "not_included"] as const;
const residential = ["pg", "private_room", "whole_apartment"];
type Sort = typeof discoverySorts[number];
type Filters = { kind: string; category: string | null; city_id: string | null; city: string | null; locality_id: string | null;
  locality: string | null; min_rent: number | null; max_rent: number | null; meals: string | null; sort: Sort };
type Position = { updated_at: string | null; rent: number | null; id: string };
type Query = Filters & { limit: number; before: Position | null };
type Catalog = { kind: string; city_id: string | null; city: string | null; limit: number; mode: "cities" | "localities";
  after: { sort_name: string; id: string } | null };
const invalid = () => new Error("INVALID_DISCOVERY_QUERY");
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === "string" && uuid.test(v);
const time = (v: unknown): v is string => typeof v === "string" && isoTime.test(v) && Number.isFinite(Date.parse(v));
function params(p: URLSearchParams, allowed: string[]) {
  if ([...p.keys()].some(k => !allowed.includes(k) || p.getAll(k).length !== 1)) throw invalid();
}
function limit(p: URLSearchParams) { const v = p.get("limit") ?? "20"; if (!/^[1-9]\d?$/.test(v) || Number(v) > 50) throw invalid(); return Number(v); }
function identifier(v: string | null) { if (v !== null && !id(v)) throw invalid(); return v?.toLowerCase() ?? null; }
function name(v: string | null) {
  if (v === null) return null;
  if (/[\x00-\x1f\x7f]/.test(v) || !v.trim() || v.trim().length > 120) throw invalid();
  return v.trim().replace(/ +/g, " ").toLowerCase();
}
function amount(v: string | null) { if (v === null) return null; if (!/^(0|[1-9]\d{0,7})$/.test(v) || Number(v) > 10000000) throw invalid(); return Number(v); }
function encode(value: unknown) {
  return btoa(Array.from(new TextEncoder().encode(JSON.stringify(value)), b => String.fromCharCode(b)).join(""))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decode(v: string): Record<string, unknown> {
  try {
    if (!/^[A-Za-z0-9_-]{1,2048}$/.test(v)) throw invalid();
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(v.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))));
    if (!object(value)) throw invalid(); return value;
  } catch { throw invalid(); }
}
function filters(q: Filters) {
  return { kind: q.kind, category: q.category, city_id: q.city_id, city: q.city, locality_id: q.locality_id, locality: q.locality,
    min_rent: q.min_rent, max_rent: q.max_rent, meals: q.meals, sort: q.sort };
}
export function discoveryQuery(p: URLSearchParams): Query {
  params(p, ["limit", "cursor", "kind", "category", "city_id", "city", "locality_id", "locality", "min_rent", "max_rent", "meals", "sort"]);
  const category = p.get("category"), kind = p.get("kind") ?? (category === "shop" ? "shop" : "residential");
  const sort = p.get("sort") ?? "recent", meals = p.get("meals");
  const q: Query = { limit: limit(p), kind, category, city_id: identifier(p.get("city_id")), city: name(p.get("city")),
    locality_id: identifier(p.get("locality_id")), locality: name(p.get("locality")), min_rent: amount(p.get("min_rent")), max_rent: amount(p.get("max_rent")),
    meals, sort: sort as Sort, before: null };
  if (!["residential", "shop"].includes(kind) || (category !== null && !(kind === "shop" ? ["shop"] : residential).includes(category)) ||
      !discoverySorts.includes(sort as Sort) || (meals !== null && (kind === "shop" || !discoveryMeals.includes(meals as typeof discoveryMeals[number]))) ||
      (q.city_id && q.city) || (q.locality_id && q.locality) || (q.min_rent !== null && q.max_rent !== null && q.min_rent > q.max_rent)) throw invalid();
  if (p.has("cursor")) {
    const c = decode(p.get("cursor")!);
    if (Object.keys(c).sort().join() !== "filters,id,rent,updated_at,v" || c.v !== 1 || !id(c.id) || !object(c.filters) ||
      Object.keys(c.filters).sort().join() !== Object.keys(filters(q)).sort().join() || Object.entries(filters(q)).some(([k,v]) => c.filters && (c.filters as Record<string, unknown>)[k] !== v) ||
      (sort === "recent" ? !time(c.updated_at) || c.rent !== null : c.updated_at !== null || !Number.isSafeInteger(c.rent) || Number(c.rent) < 1 || Number(c.rent) > 10000000)) throw invalid();
    q.before = { id: c.id, updated_at: c.updated_at as string | null, rent: c.rent as number | null };
  }
  return q;
}
export function discoveryCursor(row: Record<string, unknown>, q: Query) {
  return encode({ v: 1, filters: filters(q), id: row.id, updated_at: q.sort === "recent" ? row.updated_at : null, rent: q.sort === "recent" ? null : row.monthly_rent });
}
export function catalogQuery(p: URLSearchParams): Catalog {
  params(p, ["kind", "city_id", "city", "limit", "cursor"]);
  const q: Catalog = { kind: p.get("kind") ?? "residential", city_id: identifier(p.get("city_id")), city: name(p.get("city")), limit: limit(p), mode: "cities", after: null };
  if (!["residential", "shop"].includes(q.kind) || (q.city_id && q.city)) throw invalid();
  q.mode = q.city_id || q.city ? "localities" : "cities";
  if (p.has("cursor")) {
    const c = decode(p.get("cursor")!);
    if (Object.keys(c).sort().join() !== "city,city_id,id,kind,mode,sort_name,v" || c.v !== 1 || !id(c.id) ||
      typeof c.sort_name !== "string" || name(c.sort_name) !== c.sort_name || c.mode !== q.mode || c.kind !== q.kind || c.city_id !== q.city_id || c.city !== q.city) throw invalid();
    q.after = { sort_name: c.sort_name, id: c.id };
  }
  return q;
}
export function catalogCursor(row: Record<string, unknown>, q: Catalog) {
  return encode({ v: 1, mode: q.mode, kind: q.kind, city_id: q.city_id, city: q.city, sort_name: row.sort_name, id: row.id });
}
export function catalogItem(row: Record<string, unknown>, q: Catalog) {
  const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= 120;
  if (!id(row.id) || !text(row.name) || typeof row.sort_name !== "string" || name(row.sort_name) !== row.sort_name ||
    (q.mode === "cities" ? row.city_id !== null || !text(row.state) : !id(row.city_id) || row.state !== null || (q.city_id !== null && row.city_id !== q.city_id))) throw new Error("INVALID_PUBLIC_PROJECTION");
  return q.mode === "cities" ? { id: row.id, name: row.name, state: row.state } : { id: row.id, name: row.name, city_id: row.city_id };
}
export function filterChoices(kind: string) {
  return { kind, categories: kind === "shop" ? ["shop"] : residential, meals: kind === "shop" ? [] : discoveryMeals, sorts: discoverySorts };
}
