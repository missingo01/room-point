// Second projection boundary after PostgreSQL's approved-only public view.
// Never spread database records into public responses.
export function publicListing(row: Record<string, unknown>) {
  if (row.reviewed_for_publication !== true || !Array.isArray(row.approved_photo_ids)
    || row.approved_photo_ids.length < 1 || row.approved_photo_ids.length > 5
    || !["pg", "private_room", "whole_apartment", "shop"].includes(String(row.category))
    || row.kind !== (row.category === "shop" ? "shop" : "residential")
    || !["available_now", "available_from"].includes(String(row.availability))
    || !Number.isSafeInteger(row.monthly_rent) || Number(row.monthly_rent) < 1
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
