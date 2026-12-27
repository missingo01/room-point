import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";

export function containsPrivateMedia(content) {
  content = content.replace(/\\u002f|\\\//gi, "/");
  for (let n = 0; n < 2; n++) content = content.replace(/(?:%[0-9a-f]{2})+/gi, chunk => { try { return decodeURIComponent(chunk); } catch { return chunk; } });
  return /https?:[^\s<>"']{0,250}\/storage\/v1\/(?:object|render)\//i.test(content) ||
    /(?:[?&]|&amp;)token=[a-z0-9_.%-]{8,}/i.test(content) ||
    /listing-media(?:-quarantine)?\/[0-9a-f-]{36}\//i.test(content);
}

export function verifyStaticMedia(root = resolve("out")) {
  let count = 0;
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.(?:html|txt|json|rsc)$/i.test(entry.name)) continue;
    const path = join(entry.parentPath, entry.name);
    if (containsPrivateMedia(readFileSync(path, "utf8"))) throw new Error(`Private media embedded in static output: ${relative(root, path)}`);
    count++;
  }
  if (!count) throw new Error("No static media documents were checked.");
  console.log(`Private media export check passed across ${count} static documents.`);
}
if (import.meta.main) { try { verifyStaticMedia(); } catch (error) { console.error(error.message); process.exitCode = 1; } }
