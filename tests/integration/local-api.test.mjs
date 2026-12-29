import assert from "node:assert/strict";
import test from "node:test";

const gateway = new URL(process.env.ROOM_POINT_TEST_GATEWAY || "http://127.0.0.1:54321");
assert.match(gateway.origin, /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/, "Use only a disposable local gateway.");
const version = new URL("/functions/v1/api/v1/", gateway);
const anonKey = process.env.ROOM_POINT_LOCAL_HEALTH_KEY;
// Send the gateway key without creating a user session.
const request = (path, method = "GET") => fetch(new URL(path, version), {
  method,
  headers: anonKey ? { apikey: anonKey } : undefined,
  redirect: "error",
  signal: AbortSignal.timeout(10000),
});

test("API health identifies the Room Point service", async () => {
  const response = await request("health");
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { status: "ok", service: "room-point-api" });
});

test("browse keeps draft fixtures private and strictly bounds page size", async () => {
  assert.equal((await request("listings?limit=300")).status, 400);
  const response = await request("listings?limit=50");
  assert.equal(response.status, 200);
  const { data, meta } = await response.json();
  assert.deepEqual(data, []);
  assert.equal(meta.limit, 50);
});

test("anonymous requests are denied on a protected route", async () => {
  const response = await request("me/enquiries");
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error.code, "AUTHENTICATION_REQUIRED");
});

test("a synthetic draft cannot be fetched by its public slug", async () => {
  const response = await request("listings/stage1-synthetic-pg");
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error.code, "LISTING_NOT_FOUND");
});

test("retention requires its private credential", async () => {
  const response = await request("/functions/v1/retention", "POST");
  assert.equal(response.status, 404);
});
