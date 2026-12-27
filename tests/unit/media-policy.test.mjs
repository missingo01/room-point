import assert from "node:assert/strict";
import test from "node:test";
import { dimensions, uploadInput, inspectImage } from "../../supabase/functions/_shared/media/policy.ts";
import { boundedBytes, mediaJson } from "../../supabase/functions/_shared/media/io.ts";

test("media request allowlist, actual byte bounds and dimension/pixel bounds fail closed", () => {
  for (const [mime, ext] of [["image/jpeg", "jpg"], ["image/jpeg", "jpeg"], ["image/png", "png"], ["image/webp", "webp"]]) {
    assert.equal(uploadInput(mime, ext, 5242880).size, 5242880);
  }
  for (const args of [["image/svg+xml", "svg", 1], ["image/png", "jpg", 1], ["image/jpeg", "jpg", 0], ["image/jpeg", "jpg", 5242881], ["image/png", "png", 1.5]]) assert.throws(() => uploadInput(...args));
  for (const args of [[319, 240], [320, 239], [4096, 4096], [4097, 320], [1600, 320]]) assert.throws(() => dimensions(...args));
  for (const args of [[320, 240], [4096, 1024], [1024, 4096], [2048, 2048]]) assert.doesNotThrow(() => dimensions(...args));
  for (const data of ["<svg onload='alert(1)'/>", "%PDF-1.7", "GIF89a"]) assert.throws(() => inspectImage(new TextEncoder().encode(data), "image/jpeg"));
});
test("bounded reads and metadata JSON reject hidden fields and oversized actual streams", async () => {
  const stream = new Response(new Uint8Array(100)).body;
  await assert.rejects(boundedBytes(stream, 99));
  assert.equal(await mediaJson(new Request("https://example.test", { method: "POST", body: JSON.stringify({ raw_path: "forged" }) }), ["byte_size"]), null);
  assert.deepEqual(await mediaJson(new Request("https://example.test", { method: "POST", body: '{"byte_size":1}' }), ["byte_size"]), { byte_size: 1 });
});
