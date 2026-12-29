// Second projection boundary after PostgreSQL's approved-only public view.
// Never spread database records into public responses.
export function publicListing(row: Record<string, unknown>) {
  const uuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  const text = (value: unknown, min: number, max: number): value is string => typeof value === "string" && Array.from(value.trim()).length >= min && Array.from(value.trim()).length <= max;
  if (row.reviewed_for_publication !== true || !Array.isArray(row.approved_photo_ids)
    || row.approved_photo_ids.length < 1 || row.approved_photo_ids.length > 5
    || !row.approved_photo_ids.every(uuid) || new Set(row.approved_photo_ids).size !== row.approved_photo_ids.length
    || !uuid(row.id) || typeof row.slug !== "string" || !row.slug.trim() || /[\x00-\x1f\x7f]/.test(row.slug)
    || !text(row.title, 5, 120) || !text(row.city_name, 1, 120) || !text(row.locality_name, 1, 120)
    || !text(row.description, 20, 3000)
    || [row.amenities, row.house_rules].some(v => !Array.isArray(v) || v.length > 30 || !v.every(item => text(item, 1, 120)))
    || !["pg", "private_room", "whole_apartment", "shop"].includes(String(row.category))
    || row.kind !== (row.category === "shop" ? "shop" : "residential")
    || !["available_now", "available_from"].includes(String(row.availability))
    || !Number.isSafeInteger(row.monthly_rent) || Number(row.monthly_rent) < 1 || Number(row.monthly_rent) > 10000000
    || !Number.isSafeInteger(row.security_deposit) || Number(row.security_deposit) < 0
    || typeof row.updated_at !== "string" || !Number.isFinite(Date.parse(row.updated_at))) {
    throw new Error("INVALID_PUBLIC_PROJECTION");
  }
  return {
    id: row.id, slug: row.slug, kind: row.kind, category: row.category,
    title: row.title, city: row.city_name, locality: row.locality_name,
    rent: row.monthly_rent, deposit: row.security_deposit,
    occupancy: row.occupancy, bedrooms: row.bedrooms, meals: row.meals,
    furnishing: row.furnishing, amenities: row.amenities, house_rules: row.house_rules,
    availability: row.availability, available_from: row.available_from,
    description: row.description, shop_category: row.shop_category, business_hours: row.business_hours,
    reviewed_for_publication: true, approved_photo_ids: row.approved_photo_ids, updated_at: row.updated_at,
  };
}
