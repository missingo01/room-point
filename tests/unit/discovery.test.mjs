import assert from "node:assert/strict";
import test from "node:test";
import { discoveryQuery, discoveryCursor, catalogQuery, catalogCursor, catalogItem, filterChoices } from "../../supabase/functions/_shared/discovery.ts";
const params = value => new URLSearchParams(value), id = crypto.randomUUID();
const row = { id, updated_at: "2026-12-29T04:30:00.123456+00:00", monthly_rent: 5000 };
test("discovery defaults to residential, preserves shop compatibility and normalizes exact names", () => {
  assert.equal(discoveryQuery(params()).kind, "residential");
  assert.equal(discoveryQuery(params("category=shop")).kind, "shop");
  const q = discoveryQuery(params({ city: "  MéeRUT  City ", locality: "  Daurli  North ", min_rent: "0", max_rent: "10000000", limit: "50", meals: "not_included" }));
  assert.equal(q.city, "méerut city"); assert.equal(q.locality, "daurli north"); assert.equal(q.limit, 50);
  assert.deepEqual(filterChoices("shop"), { kind: "shop", categories: ["shop"], meals: [], sorts: ["recent", "rent_asc", "rent_desc"] });
});
test("discovery rejects broadening, ambiguous, unbounded, duplicate and malformed filters", () => {
  for (const input of ["limit=300", "limit=0", "limit=01", "limit=1.5", "limit=", "limit=1&limit=2", "kind=any", "category=Shop", "kind=residential&category=shop",
    "kind=shop&category=pg", "kind=shop&meals=included", "meals=Meals+included", "sort=price-asc", "city_id=bad", "city=", "locality=%00", "city=" + "x".repeat(121),
    "city=Meerut&city_id=" + id, "locality=Daurli&locality_id=" + id, "min_rent=-1", "max_rent=1e4", "min_rent=01", "max_rent=10000001", "min_rent=2&max_rent=1",
    "status=draft", "owner_id=" + id, "cursor=", "cursor=" + "a".repeat(2049)]) assert.throws(() => discoveryQuery(params(input)), /INVALID_DISCOVERY_QUERY/, input);
});
test("every sort has exact, filter-bound keysets with UTF8 and microsecond support", () => {
  for (const sort of ["recent", "rent_asc", "rent_desc"]) {
    const p = params({ city: "Méerut", locality: "Daurli", category: "pg", min_rent: "1", max_rent: "9000", meals: "included", sort });
    p.set("cursor", discoveryCursor(row, discoveryQuery(p)));
    assert.deepEqual(discoveryQuery(p).before, { id, updated_at: sort === "recent" ? row.updated_at : null, rent: sort === "recent" ? null : 5000 });
    for (const key of ["city", "locality", "category", "min_rent", "max_rent", "meals", "sort"]) {
      const other = params(p); other.set(key, key === "sort" ? (sort === "recent" ? "rent_asc" : "recent") : "different");
      assert.throws(() => discoveryQuery(other), /INVALID_DISCOVERY_QUERY/);
    }
    p.set("limit", "1"); assert.ok(discoveryQuery(p).before);
    const value = JSON.parse(Buffer.from(p.get("cursor"), "base64url"));
    for (const bad of [{ ...value, id: "bad" }, { ...value, v: 2 }, { ...value, extra: true }, { ...value, updated_at: "infinity" }, { ...value, rent: -1 }]) {
      const other = params(p); other.set("cursor", Buffer.from(JSON.stringify(bad)).toString("base64url"));
      assert.throws(() => discoveryQuery(other), /INVALID_DISCOVERY_QUERY/);
    }
  }
});
test("metadata has separate city/locality cursors, safe items and domain choices", () => {
  for (const input of [{}, { city: "Méerut" }, { city_id: id, kind: "shop" }]) {
    const p = params(input), q = catalogQuery(p);
    const item = { id, name: "Méerut", sort_name: "méerut", city_id: q.mode === "cities" ? null : id, state: q.mode === "cities" ? "Synthetic" : null, private: "CANARY" };
    p.set("cursor", catalogCursor(item, q)); assert.deepEqual(catalogQuery(p).after, { sort_name: "méerut", id });
    assert.equal(JSON.stringify(catalogItem(item, q)).includes("CANARY"), false);
    p.set("kind", q.kind === "shop" ? "residential" : "shop"); assert.throws(() => catalogQuery(p), /INVALID_DISCOVERY_QUERY/);
    assert.throws(() => catalogItem({ ...item, id: "bad" }, q), /INVALID_PUBLIC_PROJECTION/);
  }
  for (const input of ["kind=all", "limit=51", "city_id=bad", "city=", "city=x&city_id=" + id, "meals=included", "city=a&city=b", "cursor=!!"]) assert.throws(() => catalogQuery(params(input)), /INVALID_DISCOVERY_QUERY/);
});
