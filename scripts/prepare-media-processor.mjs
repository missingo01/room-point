import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const source = fileURLToPath(import.meta.resolve("@imagemagick/magick-wasm/magick.wasm"));
const data = readFileSync(source);
const digest = createHash("sha256").update(data).digest("hex");
if (data.length !== 15647232 || digest !== "c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157") throw new Error("Processor WASM integrity mismatch");
const target = join(root, "supabase/functions/media-processor/vendor");
mkdirSync(target, { recursive: true });
if (relative(root, realpathSync(target)) !== relative(root, target)) throw new Error("Media asset target escapes the repository");
const expected = JSON.parse(readFileSync(join(dirname(source), "../../package.json"), "utf8"));
if (expected.version !== "0.0.47") throw new Error("Processor package version is not pinned");
writeFileSync(join(target, "magick.wasm"), data);
console.log(JSON.stringify({ package: "@imagemagick/magick-wasm@0.0.47", bytes: data.length, sha256: digest }));
