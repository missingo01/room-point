// Browser URL compatibility only. The API validates the canonical query again.
export type DiscoveryKind = "residential" | "shop";
export function browseSearch(input: URLSearchParams): URLSearchParams { return directorySearch(input, "residential"); }
export function shopSearch(input: URLSearchParams): URLSearchParams { return directorySearch(input, "shop"); }
function directorySearch(input: URLSearchParams, kind: DiscoveryKind): URLSearchParams {
  const allowed = ["kind", "category", "type", "city", "city_id", "locality", "locality_id", "min_rent", "minRent", "max_rent", "maxRent", "sort", "limit", "cursor", "page", ...(kind === "residential" ? ["meals"] : [])];
  const fail = (): never => { throw new Error("INVALID_BROWSE_LINK"); };
  for (const key of input.keys()) if (!allowed.includes(key) || input.getAll(key).length !== 1) fail();
  const query = new URLSearchParams({ kind });
  if (input.has("kind") && input.get("kind") !== kind) fail();
  const alias = (name: string, legacy: string) => {
    if (input.has(name) && input.has(legacy)) fail();
    return input.get(name) ?? input.get(legacy);
  };
  const categories: Record<string, string> = { PG: "pg", Room: "private_room", "Private room": "private_room", Apartment: "whole_apartment", "Whole apartment": "whole_apartment" };
  const rawCategory = alias("category", "type");
  if (kind === "shop") {
    if (rawCategory && !["shop", "Shop"].includes(rawCategory)) fail();
    query.set("category", "shop");
  } else if (rawCategory && !["All", "All stays"].includes(rawCategory)) {
    const category = categories[rawCategory] ?? rawCategory;
    if (!["pg", "private_room", "whole_apartment"].includes(category)) fail(); query.set("category", category);
  }
  for (const dimension of ["city", "locality"]) {
    const id = input.get(dimension + "_id"), name = input.get(dimension)?.trim().replace(/ +/g, " ");
    if (id && name) fail();
    if (id) { if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) fail(); query.set(dimension + "_id", id.toLowerCase()); }
    else if (name && name !== "All localities") { if (name.length > 120 || /[\x00-\x1f\x7f]/.test(name)) fail(); query.set(dimension, name); }
  }
  for (const [name, legacy] of [["min_rent", "minRent"], ["max_rent", "maxRent"]]) {
    const value = alias(name, legacy);
    if (value) { if (!/^(0|[1-9]\d{0,7})$/.test(value) || Number(value) > 10000000) fail(); query.set(name, value); }
  }
  if (query.has("min_rent") && query.has("max_rent") && Number(query.get("min_rent")) > Number(query.get("max_rent"))) fail();
  const meals = input.get("meals");
  if (meals) { const value = meals === "true" ? "included" : meals === "false" ? "not_included" : meals; if (!["included", "available", "not_included"].includes(value)) fail(); query.set("meals", value); }
  const sorts: Record<string, string> = { "price-asc": "rent_asc", "rent-low": "rent_asc", "price-desc": "rent_desc", "rent-high": "rent_desc" };
  const sort = sorts[input.get("sort") ?? ""] ?? input.get("sort") ?? "recent";
  if (!["recent", "rent_asc", "rent_desc"].includes(sort)) fail(); query.set("sort", sort);
  const limit = input.get("limit") ?? "12";
  if (!/^[1-9]\d?$/.test(limit) || Number(limit) > 50) fail(); query.set("limit", limit);
  if (input.has("page") && input.get("page") !== "1") fail();
  if (input.has("cursor")) { const cursor = input.get("cursor")!; if (!/^[A-Za-z0-9_-]{1,2048}$/.test(cursor)) fail(); query.set("cursor", cursor); }
  return query;
}
export function browseHref(query: URLSearchParams, cursor?: string | null) {
  const params = new URLSearchParams(query);
  if (cursor) params.set("cursor", cursor); else params.delete("cursor");
  return (params.get("kind") === "shop" ? "/shops/?" : "/listings/?") + params;
}
export function listingHref(slug: string, kind: DiscoveryKind = "residential") {
  return (kind === "shop" ? "/shops/view/?id=" : "/listings/view/?id=") + encodeURIComponent(slug);
}
