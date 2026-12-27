import assert from "node:assert/strict";
import test from "node:test";
import { ImageMagick, MagickFormat, ColorSpace, Interlace } from "@imagemagick/magick-wasm";
import { initFixtureCodec, syntheticImage, jpegWithExif } from "../integration/media-fixtures.mjs";
import { animatedPng, animatedWebp } from "../integration/media-security-fixtures.mjs";
import { constrainDecoder, normalizePhoto } from "../../supabase/functions/_shared/media/normalize.ts";
import { inspectImage } from "../../supabase/functions/_shared/media/policy.ts";
await initFixtureCodec();
constrainDecoder();

test("security fixtures contain decodable animation frames and a progressive still positive control", async () => {
  const png = animatedPng();
  // Decode APNG's default PNG frame without invoking an external APNG delegate.
  ImageMagick.read(png, MagickFormat.Png, image => {
    assert.equal(image.width, 640); assert.equal(image.height, 480);
  });
  const chunks = []; const view = new DataView(png.buffer);
  for (let at = 8; at < png.length;) {
    const size = view.getUint32(at), name = new TextDecoder().decode(png.subarray(at + 4, at + 8));
    chunks.push(name);
    if (name === "acTL") assert.equal(view.getUint32(at + 8), 2);
    at += size + 12;
  }
  assert.equal(chunks.filter(name => name === "fcTL").length, 2);
  assert.ok(chunks.includes("fdAT"));
  const webp = animatedWebp();
  ImageMagick.readCollection(webp, MagickFormat.WebP, images => assert.equal(images.length, 2));
  await assert.rejects(normalizePhoto(png, "image/png"));
  await assert.rejects(normalizePhoto(webp, "image/webp"));
  const progressive = syntheticImage("pjpeg");
  ImageMagick.read(progressive, MagickFormat.Jpeg, image => assert.equal(image.interlace, Interlace.Jpeg));
  assert.ok((await normalizePhoto(progressive, "image/jpeg")).display.bytes.length > 0);
});

test("actual JPEG/PNG/WebP bytes become two bounded metadata-free static JPEGs", async t => {
  for (const format of ["jpeg", "png", "webp"]) {
    await t.test(format, async () => {
      const source = syntheticImage(format, 640, 480, { profile: true });
      if (format === "jpeg") ImageMagick.read(source, image => {
        for (const profile of ["icc","xmp","iptc"]) assert.equal(image.hasProfile(profile),true);
        assert.equal(image.comment,"PRIVATE_METADATA_CANARY");
      });
      const result = await normalizePhoto(source, "image/" + format);
      for (const [variant, edge, limit] of [["display", 1280, 393216], ["thumbnail", 320, 49152]]) {
        const x = result[variant]; assert.ok(x.bytes.length <= limit); assert.ok(Math.max(x.width, x.height) <= edge);
        assert.match(x.checksum, /^[0-9a-f]{64}$/);
        ImageMagick.read(x.bytes, MagickFormat.Jpeg, image => {
          assert.equal(image.colorSpace, ColorSpace.sRGB); assert.equal(image.hasAlpha, false);
          for (const profile of ["icc", "exif", "xmp", "iptc"]) assert.equal(image.hasProfile(profile), false);
          assert.ok(!image.comment);
        });
      }
    });
  }
});
test("orientation is applied before metadata removal, transparency is white, CMYK converts to RGB", async () => {
  const source = jpegWithExif(syntheticImage("jpeg", 640, 480));
  ImageMagick.read(source, image => assert.equal(image.hasProfile("exif"),true));
  assert.deepEqual(inspectImage(source, "image/jpeg"), { width: 480, height: 640, orientation: 6 });
  const x = await normalizePhoto(source, "image/jpeg"); assert.equal(x.display.width, 480); assert.equal(x.display.height, 640);
  assert.equal(new TextDecoder().decode(x.display.bytes).includes("PRIVATE_METADATA_CANARY"), false);
  const alpha = await normalizePhoto(syntheticImage("png", 640, 480, { transparent: true }), "image/png");
  ImageMagick.read(alpha.display.bytes, image => {
    assert.equal(image.hasAlpha, false);
    // A fully transparent source becomes white; JPEG may losslessly label that
    // monochrome result Gray. Its decoded samples must still be white.
    assert.ok([ColorSpace.sRGB, ColorSpace.Gray].includes(image.colorSpace));
    image.getPixels(pixels => {
      const pixel = pixels.getPixel(0, 0);
      assert.ok(pixel.every(value => value >= 250));
    });
  });
  const cmyk = await normalizePhoto(syntheticImage("jpeg", 640, 480, { cmyk: true }), "image/jpeg");
  ImageMagick.read(cmyk.display.bytes, image => assert.equal(image.colorSpace, ColorSpace.sRGB));
});
test("spoofed, truncated, concatenated, animated and pixel-bomb containers are rejected", async () => {
  const jpeg = syntheticImage("jpeg");
  await assert.rejects(normalizePhoto(jpeg, "image/png"));
  await assert.rejects(normalizePhoto(jpeg.subarray(0, jpeg.length - 2), "image/jpeg"));
  const concat = new Uint8Array(jpeg.length * 2); concat.set(jpeg); concat.set(jpeg, jpeg.length);
  await assert.rejects(normalizePhoto(concat, "image/jpeg"));
  const png = syntheticImage("png"), bomb = png.slice(); new DataView(bomb.buffer).setUint32(16, 100000);
  assert.throws(() => inspectImage(bomb, "image/png"), /MEDIA_DIMENSIONS_INVALID/);
  const animation = png.slice(); animation.set(new TextEncoder().encode("acTL"), 37);
  await assert.rejects(normalizePhoto(animation, "image/png"));
  const webp = syntheticImage("webp"), animated = webp.slice(); animated.set(new TextEncoder().encode("ANIM"), 12);
  await assert.rejects(normalizePhoto(animated, "image/webp"));
});
test("4-megapixel boundaries, 16-bit input and output cap use bounded actual processing", async () => {
  for (const [format, width, height, depth] of [["jpeg", 4096, 1024, 8], ["png", 2048, 2048, 16], ["webp", 1024, 4096, 8]]) {
    const source = syntheticImage(format, width, height, { depth });
    const before = process.cpuUsage(), start = performance.now();
    const result = await normalizePhoto(source, "image/" + format);
    const cpu = process.cpuUsage(before);
    assert.ok(result.display.bytes.length <= 393216);
    console.log(JSON.stringify({ format, width, height, depth, wall_ms: performance.now() - start, cpu_ms: (cpu.user + cpu.system) / 1000 }));
    assert.ok((cpu.user + cpu.system) < 2000000, "Normalization must fit the 2-second CPU budget");
  }
  await assert.rejects(normalizePhoto(syntheticImage("png", 1280, 1280, { noise: true }), "image/png"), /MEDIA_OUTPUT_TOO_LARGE/);
});
