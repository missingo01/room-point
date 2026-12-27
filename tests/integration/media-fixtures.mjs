// Synthetic pixels only. This helper is not imported by the browser or deployed code.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initializeImageMagick, ImageMagick, MagickFormat, MagickColors, ColorSpace } from "@imagemagick/magick-wasm";
import { srgbProfile } from "../../supabase/functions/_shared/media/srgb-profile.ts";
let initialized;
export async function initFixtureCodec() {
  initialized ||= initializeImageMagick(readFileSync(fileURLToPath(import.meta.resolve("@imagemagick/magick-wasm/magick.wasm"))));
  await initialized;
}
export function syntheticImage(format = "png", width = 640, height = 480, options = {}) {
  const formats = { png: MagickFormat.Png, jpeg: MagickFormat.Jpeg, pjpeg: MagickFormat.Pjpeg, webp: MagickFormat.WebP };
  const header = new TextEncoder().encode(`P6\n${width} ${height}\n255\n`);
  const ppm = new Uint8Array(header.length + width * height * 3); ppm.set(header);
  let seed = 12345;
  for (let y = 0, p = header.length; y < height; y++) for (let x = 0; x < width; x++, p += 3) {
    if (options.noise) { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; ppm[p] = seed & 255; ppm[p + 1] = (seed >>> 8) & 255; ppm[p + 2] = (seed >>> 16) & 255; }
    else { ppm[p] = (x >> 3) & 255; ppm[p + 1] = (y >> 3) & 255; ppm[p + 2] = ((x + y) >> 4) & 255; }
  }
  const encode = image => {
    if (options.profile) {
      image.setProfile("icc", srgbProfile);
      image.setProfile("xmp", new TextEncoder().encode('<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" dc:description="PRIVATE_METADATA_CANARY"/></rdf:RDF></x:xmpmeta>'));
      const caption = new TextEncoder().encode("PRIVATE_METADATA_CANARY");
      const iptc = new Uint8Array(5 + caption.length); iptc.set([0x1c,2,120,0,caption.length]); iptc.set(caption,5);
      image.setProfile("iptc", iptc); image.comment = "PRIVATE_METADATA_CANARY";
    }
    if (options.cmyk) image.colorSpace = ColorSpace.CMYK;
    if (options.depth) image.depth = options.depth;
    image.quality = 85;
    return image.write(formats[format], bytes => new Uint8Array(bytes));
  };
  return options.transparent ? ImageMagick.read(MagickColors.Transparent, width, height, encode) : ImageMagick.read(ppm, MagickFormat.Ppm, encode);
}
export function jpegWithExif(source, orientation = 6) {
  // Little-endian IFD0, orientation, description canary and synthetic GPS IFD.
  const canary = new TextEncoder().encode("PRIVATE_METADATA_CANARY\0");
  const gpsOffset = 50 + canary.length;
  const tiff = new Uint8Array(gpsOffset + 18), v = new DataView(tiff.buffer);
  tiff.set([73, 73, 42, 0, 8, 0, 0, 0]); v.setUint16(8, 3, true);
  v.setUint16(10, 0x112, true); v.setUint16(12, 3, true); v.setUint32(14, 1, true); v.setUint16(18, orientation, true);
  v.setUint16(22, 0x10e, true); v.setUint16(24, 2, true); v.setUint32(26, canary.length, true); v.setUint32(30, 50, true);
  v.setUint16(34, 0x8825, true); v.setUint16(36, 4, true); v.setUint32(38, 1, true); v.setUint32(42, gpsOffset, true);
  tiff.set(canary, 50); v.setUint16(gpsOffset,1,true); v.setUint16(gpsOffset+2,1,true);
  v.setUint16(gpsOffset+4,2,true); v.setUint32(gpsOffset+6,2,true); tiff[gpsOffset+10]=78;
  const app = new Uint8Array(10 + tiff.length); app.set([255, 225]); new DataView(app.buffer).setUint16(2, app.length - 2);
  app.set(new TextEncoder().encode("Exif\0\0"), 4); app.set(tiff, 10);
  const result = new Uint8Array(source.length + app.length); result.set(source.subarray(0, 2)); result.set(app, 2); result.set(source.subarray(2), 2 + app.length);
  return result;
}
