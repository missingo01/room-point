export const mediaPolicy = Object.freeze({
  version: "rp-media-v1", maxInput: 5_242_880, maxPixels: 4_194_304,
  display: { edge: 1280, quality: 80, maxBytes: 393_216 },
  thumbnail: { edge: 320, quality: 75, maxBytes: 49_152 },
});
export class MediaError extends Error {
  code: string;
  constructor(code: string) { super(code); this.code = code; this.name = "MediaError"; }
}
export function dimensions(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 320 || height < 240 ||
    width > 4096 || height > 4096 || width * height > mediaPolicy.maxPixels || width * 4 < height || width > height * 4) {
    throw new MediaError("MEDIA_DIMENSIONS_INVALID");
  }
}
export function uploadInput(mime: unknown, extension: unknown, size: unknown) {
  const types: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
  if (typeof extension !== "string" || types[extension] !== mime || !Number.isSafeInteger(size) || Number(size) < 1 || Number(size) > mediaPolicy.maxInput) {
    throw new MediaError("MEDIA_INPUT_INVALID");
  }
  return { mime: mime as string, extension, size: size as number };
}
// Inspect bounded containers before invoking a general-purpose decoder. All reads
// are bounds checked; the decoder still has to validate the complete bitstream.
export function inspectImage(bytes: Uint8Array, mime: string) {
  if (!bytes.length || bytes.length > mediaPolicy.maxInput) throw new MediaError("MEDIA_INPUT_INVALID");
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (offset: number, length: number) => {
    if (offset < 0 || length < 0 || offset + length > bytes.length) throw new MediaError("MEDIA_MALFORMED");
    return String.fromCharCode(...bytes.subarray(offset, offset + length));
  };
  let width = 0, height = 0, orientation = 1;
  let exifSeen = false;
  const exif = (offset: number, length: number, rawTiff = false) => {
    // Only orientation is read. GPS/identity tags are neither extracted nor returned.
    const prefix = length >= 6 && text(offset, 6) === "Exif\0\0";
    if (!rawTiff && !prefix) return;
    if (exifSeen || length < (prefix ? 14 : 8)) throw new MediaError("MEDIA_MALFORMED");
    exifSeen = true;
    const base = offset + (prefix ? 6 : 0), end = offset + length, little = text(base, 2) === "II";
    if (!little && text(base, 2) !== "MM") throw new MediaError("MEDIA_MALFORMED");
    const u16 = (p: number) => { if (p < base || p + 2 > end) throw new MediaError("MEDIA_MALFORMED"); return v.getUint16(p, little); };
    const u32 = (p: number) => { if (p < base || p + 4 > end) throw new MediaError("MEDIA_MALFORMED"); return v.getUint32(p, little); };
    if (u16(base + 2) !== 42) throw new MediaError("MEDIA_MALFORMED");
    const table = base + u32(base + 4), count = u16(table);
    if (count > 4096 || table + 2 + count * 12 + 4 > end) throw new MediaError("MEDIA_MALFORMED");
    for (let n = 0; n < count; n++) {
      const p = table + 2 + n * 12;
      if (u16(p) === 0x112) {
        if (u16(p + 2) !== 3 || u32(p + 4) !== 1) throw new MediaError("MEDIA_MALFORMED");
        orientation = u16(p + 8);
        if (orientation < 1 || orientation > 8) throw new MediaError("MEDIA_MALFORMED");
      }
    }
  };
  try {
    if (mime === "image/png") {
      if (text(0, 8) !== "\x89PNG\r\n\x1a\n") throw new MediaError("MEDIA_TYPE_MISMATCH");
      let p = 8, headers = 0, ended = false;
      while (p + 12 <= bytes.length) {
        const len = v.getUint32(p), kind = text(p + 4, 4);
        if (len > bytes.length - p - 12) throw new MediaError("MEDIA_MALFORMED");
        if (["acTL", "fcTL", "fdAT"].includes(kind)) throw new MediaError("MEDIA_ANIMATION_FORBIDDEN");
        if (kind === "IHDR") { if (p !== 8 || len !== 13 || headers++) throw new MediaError("MEDIA_MALFORMED"); width = v.getUint32(p + 8); height = v.getUint32(p + 12); }
        if (kind === "eXIf") exif(p + 8, len, true);
        p += len + 12;
        if (kind === "IEND") { if (len || p !== bytes.length) throw new MediaError("MEDIA_MALFORMED"); ended = true; break; }
      }
      if (!headers || !ended) throw new MediaError("MEDIA_MALFORMED");
    } else if (mime === "image/webp") {
      if (text(0, 4) !== "RIFF" || text(8, 4) !== "WEBP" || v.getUint32(4, true) !== bytes.length - 8) throw new MediaError("MEDIA_TYPE_MISMATCH");
      let p = 12, frames = 0, canvasWidth = 0, canvasHeight = 0;
      const u24 = (n: number) => v.getUint8(n) | v.getUint8(n + 1) << 8 | v.getUint8(n + 2) << 16;
      while (p + 8 <= bytes.length) {
        const kind = text(p, 4), len = v.getUint32(p + 4, true), q = p + 8;
        if (len > bytes.length - q) throw new MediaError("MEDIA_MALFORMED");
        if (kind === "ANIM" || kind === "ANMF") throw new MediaError("MEDIA_ANIMATION_FORBIDDEN");
        if (kind === "VP8X") { if (len !== 10 || (v.getUint8(q) & 2)) throw new MediaError("MEDIA_ANIMATION_FORBIDDEN"); canvasWidth = 1 + u24(q + 4); canvasHeight = 1 + u24(q + 7); }
        else if (kind === "VP8 ") { if (++frames !== 1 || len < 10 || text(q + 3, 3) !== "\x9d\x01\x2a") throw new MediaError("MEDIA_MALFORMED"); width = v.getUint16(q + 6, true) & 0x3fff; height = v.getUint16(q + 8, true) & 0x3fff; }
        else if (kind === "VP8L") { if (++frames !== 1 || len < 5 || v.getUint8(q) !== 0x2f) throw new MediaError("MEDIA_MALFORMED"); const bits = v.getUint32(q + 1, true); width = (bits & 0x3fff) + 1; height = ((bits >>> 14) & 0x3fff) + 1; }
        else if (kind === "EXIF") exif(q, len, true);
        else if (!["ALPH", "ICCP", "XMP "].includes(kind)) throw new MediaError("MEDIA_MALFORMED");
        p = q + len + (len & 1);
      }
      if (p !== bytes.length || frames !== 1 || (canvasWidth && (canvasWidth !== width || canvasHeight !== height))) throw new MediaError("MEDIA_MALFORMED");
    } else if (mime === "image/jpeg") {
      if (v.getUint16(0) !== 0xffd8) throw new MediaError("MEDIA_TYPE_MISMATCH");
      let p = 2, headers = 0, scans = 0, ended = false;
      while (p < bytes.length) {
        if (bytes[p++] !== 0xff) throw new MediaError("MEDIA_MALFORMED");
        while (bytes[p] === 0xff) p++;
        const marker = bytes[p++];
        if (marker === 0xd9) { if (p !== bytes.length) throw new MediaError("MEDIA_MALFORMED"); ended = true; break; }
        if (marker === 0xd8 || marker === 0 || marker === undefined) throw new MediaError("MEDIA_MALFORMED");
        const len = v.getUint16(p), q = p + 2;
        if (len < 2 || p + len > bytes.length) throw new MediaError("MEDIA_MALFORMED");
        if ([0xc0, 0xc1, 0xc2].includes(marker)) { if (++headers !== 1 || len < 8) throw new MediaError("MEDIA_MALFORMED"); height = v.getUint16(q + 1); width = v.getUint16(q + 3); }
        else if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) throw new MediaError("MEDIA_MALFORMED");
        if (marker === 0xe1) exif(q, len - 2);
        if (marker === 0xe2 && len >= 6 && text(q, 4) === "MPF\0") throw new MediaError("MEDIA_ANIMATION_FORBIDDEN");
        p += len;
        if (marker === 0xda) {
          scans++;
          while (p < bytes.length) {
            if (bytes[p] !== 0xff) { p++; continue; }
            let q = p + 1; while (bytes[q] === 0xff) q++;
            if (bytes[q] === 0 || (bytes[q] >= 0xd0 && bytes[q] <= 0xd7)) { p = q + 1; continue; }
            break;
          }
        }
      }
      if (!ended || headers !== 1 || !scans) throw new MediaError("MEDIA_MALFORMED");
    } else throw new MediaError("MEDIA_TYPE_MISMATCH");
  } catch (error) { if (error instanceof MediaError) throw error; throw new MediaError("MEDIA_MALFORMED"); }
  if (orientation >= 5) [width, height] = [height, width];
  dimensions(width, height);
  return { width, height, orientation };
}
export async function sha256(bytes: Uint8Array) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), x => x.toString(16).padStart(2, "0")).join("");
}
