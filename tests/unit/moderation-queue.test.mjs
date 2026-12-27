import assert from "node:assert/strict";
import test from "node:test";
import { moderationCursor, moderationQuery, moderationQueueItem } from "../../supabase/functions/_shared/moderation-queue.ts";

const row = { listing_id: crypto.randomUUID(), revision_id: crypto.randomUUID(), listing_version: 7, revision_version: 2,
  title: "Submitted candidate", owner_label: "Property owner", is_own_listing: false,
  submitted_at: "2026-12-27T01:02:03.123456+00:00", category: "pg", city: "Meerut", locality: "Daurli", rent: 5000,
  listing_status: "published", photo_total: 1, photo_ready: 1, photo_pending: 0, photo_failed: 0 };
const query = (s = "") => moderationQuery(new URLSearchParams(s));

test("queue queries enforce bounded pages and reject ambiguous/privileged filters", () => {
  assert.equal(query().limit, 20);
  assert.equal(query("limit=50&category=shop").limit, 50);
  for (const value of ["limit=0", "limit=51", "limit=-1", "limit=1.2", "limit=01", "limit=", "limit=1&limit=2",
    "category=other", "category=", "category=pg&category=shop", "locality_id=invalid", "owner_id=private", "priority=high", "reports=true", "status=published", "cursor="]) {
    assert.throws(() => query(value), /INVALID_MODERATION_QUERY/, value);
  }
});

test("queue cursors preserve microseconds, validate shape and bind filters", () => {
  const q = query("category=pg&locality_id=" + crypto.randomUUID());
  const cursor = moderationCursor(row, q);
  const params = new URLSearchParams({ category: q.category, locality_id: q.locality_id, cursor });
  assert.equal(moderationQuery(params).after.submitted_at, row.submitted_at);
  params.set("category", "shop");
  assert.throws(() => moderationQuery(params), /INVALID_MODERATION_QUERY/);
  for (const value of ["!!", "a".repeat(513), btoa("null"), btoa("{}"), btoa(JSON.stringify({ v: 1, submitted_at: "infinity", revision_id: row.revision_id, category: null, locality_id: null }))]) {
    assert.throws(() => query("cursor=" + encodeURIComponent(value)), /INVALID_MODERATION_QUERY/);
  }
});

test("queue response projects safe fields and photo status, never private canaries", () => {
  const item = moderationQueueItem({ ...row, owner_id: "PRIVATE", payload: { email: "PRIVATE" }, reports: ["PRIVATE"], storage_path: "PRIVATE", display_name: "PRIVATE" });
  assert.equal(item.rent, 5000);
  assert.equal(item.listing_status, "published");
  assert.equal(item.photo_processing.status, "ready");
  assert.equal(JSON.stringify(item).includes("PRIVATE"), false);
  assert.equal(moderationQueueItem({ ...row, photo_total: 0, photo_ready: 0 }).photo_processing.status, "missing");
  assert.equal(moderationQueueItem({ ...row, photo_ready: 0, photo_pending: 1 }).photo_processing.status, "pending");
  assert.equal(moderationQueueItem({ ...row, photo_ready: 0, photo_failed: 1 }).photo_processing.status, "failed");
});

test("malformed queue projections fail closed instead of emitting partial private data", () => {
  for (const patch of [{ owner_label: "Private name" }, { listing_id: "invalid" }, { revision_version: 0 }, { listing_version: 1.5 },
    { rent: 0 }, { category: "other" }, { submitted_at: null }, { photo_ready: 2 }, { photo_total: 6 },
    { photo_failed: -1 }, { is_own_listing: "false" }, { listing_status: "archived" }]) {
    assert.throws(() => moderationQueueItem({ ...row, ...patch }), /INVALID_MODERATION_PROJECTION/);
  }
});
