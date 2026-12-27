import { AlphaAction, ColorProfile, ColorSpace, ColorType, FilterType, ImageMagick, MagickColors, MagickFormat, ResourceLimits } from "@imagemagick/magick-wasm";
import { dimensions, inspectImage, MediaError, mediaPolicy, sha256 } from "./policy.ts";
import { srgbProfile } from "./srgb-profile.ts";

export function constrainDecoder() {
  ResourceLimits.memory = 100_663_296n;
  ResourceLimits.disk = 0n;
  ResourceLimits.maxMemoryRequest = 67_108_864n;
  ResourceLimits.maxProfileSize = 1_048_576n;
  ResourceLimits.width = 4096n; ResourceLimits.height = 4096n;
  ResourceLimits.listLength = 16n; // Internal resize caches, not permission for multiple input frames.
}
export async function normalizePhoto(input: Uint8Array, mime: string) {
  const header = inspectImage(input, mime);
  const format = mime === "image/jpeg" ? MagickFormat.Jpeg : mime === "image/png" ? MagickFormat.Png : MagickFormat.WebP;
  let outputs;
  try {
    outputs = ImageMagick.read(input, format, image => {
      image.autoOrient();
      if (image.width !== header.width || image.height !== header.height) throw new MediaError("MEDIA_DIMENSIONS_INVALID");
      dimensions(image.width, image.height);
      if (image.hasProfile("icc") || image.hasProfile("icm")) {
        if (!image.transformColorSpace(new ColorProfile(srgbProfile))) throw new MediaError("MEDIA_COLOR_INVALID");
      }
      image.colorSpace = ColorSpace.sRGB;
      image.backgroundColor = MagickColors.White; image.alpha(AlphaAction.Remove);
      image.depth = 8; image.colorType = ColorType.TrueColor; image.strip();
      const encode = (variant: "display" | "thumbnail") => {
        const p = mediaPolicy[variant], edge = Math.max(image.width, image.height);
        if (edge > p.edge) image.resize(Math.round(image.width * p.edge / edge), Math.round(image.height * p.edge / edge), FilterType.Triangle);
        image.quality = p.quality; image.strip();
        const width = image.width, height = image.height;
        const bytes = image.write(MagickFormat.Jpeg, data => new Uint8Array(data));
        if (!bytes.length || bytes.length > p.maxBytes) throw new MediaError("MEDIA_OUTPUT_TOO_LARGE");
        return { width, height, bytes };
      };
      return { display: encode("display"), thumbnail: encode("thumbnail") };
    });
  } catch (error) { if (error instanceof MediaError) throw error; throw new MediaError("MEDIA_DECODE_FAILED"); }
  return { display: { ...outputs.display, checksum: await sha256(outputs.display.bytes) },
    thumbnail: { ...outputs.thumbnail, checksum: await sha256(outputs.thumbnail.bytes) } };
}
