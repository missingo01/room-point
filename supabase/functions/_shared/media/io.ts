import { MediaError } from "./policy.ts";

export async function boundedBytes(stream: ReadableStream<Uint8Array> | null, limit: number) {
  if (!stream) throw new MediaError("MEDIA_INPUT_INVALID");
  const reader = stream.getReader(), chunks: Uint8Array[] = [];
  let total = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => { void reader.cancel(); reject(new MediaError("MEDIA_READ_TIMEOUT")); }, 20000); });
  try {
    while (true) {
      const { done, value } = await Promise.race([reader.read(), timeout]);
      if (done) break;
      total += value.length;
      if (total > limit) throw new MediaError("MEDIA_INPUT_INVALID");
      chunks.push(value);
    }
    const bytes = new Uint8Array(total); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return bytes;
  } finally { if (timer) clearTimeout(timer); await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
export async function mediaJson(request: Request, keys: string[]) {
  try {
    const value = JSON.parse(new TextDecoder().decode(await boundedBytes(request.body, 4096)));
    if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some(k => !keys.includes(k))) return null;
    return value as Record<string, unknown>;
  } catch { return null; }
}
