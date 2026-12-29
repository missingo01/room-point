import assert from "node:assert/strict";
import test from "node:test";
import { publicListing } from "../../supabase/functions/_shared/public-listing.ts";

const row = { id: crypto.randomUUID(), slug: "synthetic-listing", kind: "residential", category: "pg",
  title: "Approved snapshot", city_name: "Synthetic city", locality_name: "Synthetic locality",
  monthly_rent: 5000, security_deposit: 0, amenities: [], house_rules: [], description: "Synthetic approved listing description.", availability: "available_now", reviewed_for_publication: true,
  approved_photo_ids: [crypto.randomUUID()], updated_at: "2026-12-27T04:00:00Z" };

test("public response explicitly projects fields and excludes privileged canaries", () => {
  const result = publicListing({ ...row, owner_id: "PRIVATE", storage_path: "PRIVATE", payload: { title: "PRIVATE" },
    review_reason: "PRIVATE", reviewed_by: "PRIVATE", exact_address: "PRIVATE", report_count: "PRIVATE", broad_landmark: "PRIVATE" });
  assert.equal(result.title, "Approved snapshot");
  assert.equal(result.rent, 5000);
  assert.deepEqual(result.approved_photo_ids, row.approved_photo_ids);
  assert.equal(JSON.stringify(result).includes("PRIVATE"), false);
  assert.equal("payload" in result, false);
});

test("public response fails closed for unreviewed, unavailable, photo-less or mismatched rows", () => {
  for (const invalid of [{ reviewed_for_publication: false }, { availability: "unavailable" },
    { approved_photo_ids: [] }, { approved_photo_ids: ["bad"] }, { id: "bad" }, { title: {} }, { description: null }, { amenities: [42] },
    { category: "shop" }, { monthly_rent: 0 }, { updated_at: null }]) {
    assert.throws(() => publicListing({ ...row, ...invalid }), /INVALID_PUBLIC_PROJECTION/);
  }
  assert.equal(publicListing({ ...row, kind: "shop", category: "shop" }).category, "shop");
  assert.equal(publicListing({ ...row, title: "🙂".repeat(100) }).title, "🙂".repeat(100), "text bounds count PostgreSQL characters, not UTF-16 units");
});
