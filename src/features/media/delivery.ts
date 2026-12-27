// Browser-only delivery rules mirror rp-media-v1; the backend remains authoritative.
export type MediaVariant = "display" | "thumbnail";
export type ImageLease = { blob: Blob; expiresAt: number };
export const mediaByteLimits = { display: 393216, thumbnail: 49152 } as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clockNow = () => performance.now();

export class MediaDeliveryError extends Error {
  constructor() { super("The photograph is unavailable."); this.name = "MediaDeliveryError"; }
}

export function localPhotoSource(source: string | undefined, basePath = "") {
  if (!source) return null;
  // Browser-local demo previews remain supported; remote capabilities never use this path.
  if (/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(source) && source.length <= 2100000) return source;
  const base = basePath.replace(/\/$/, "");
  const path = base && source.startsWith(base + "/") ? source.slice(base.length) : source;
  return /^\/images\/[a-z0-9_-]+\.(?:jpg|jpeg|png|webp|svg)$/i.test(path) ? base + path : null;
}

type DeliveryOptions = {
  id: string; variant: MediaVariant; storageBase: string; signal: AbortSignal;
  requestSigned: (path: string, signal: AbortSignal) => Promise<unknown>;
  fetcher?: typeof fetch; now?: () => number;
};

export async function loadMediaImage({ id, variant, storageBase, signal, requestSigned, fetcher = fetch, now = clockNow }: DeliveryOptions): Promise<ImageLease> {
  try {
    if (!uuid.test(id) || (variant !== "display" && variant !== "thumbnail")) throw new MediaDeliveryError();
    const started = now();
    const result = await requestSigned(`/v1/media/${id}?variant=${variant}`, signal);
    if (!result || typeof result !== "object") throw new MediaDeliveryError();
    const data = result as Record<string, unknown>;
    if (data.variant !== variant || data.expires_in !== 60 || typeof data.url !== "string") throw new MediaDeliveryError();
    const url = new URL(data.url), base = new URL(storageBase);
    const loopback = ["localhost", "127.0.0.1"].includes(base.hostname);
    if ((base.protocol !== "https:" && !(loopback && base.protocol === "http:")) || url.origin !== base.origin ||
      url.username || url.password || url.hash || base.username || base.password) throw new MediaDeliveryError();
    const prefix = "/storage/v1/object/sign/listing-media/";
    if (!url.pathname.startsWith(prefix)) throw new MediaDeliveryError();
    const parts = url.pathname.slice(prefix.length).split("/");
    if (parts.length !== 6 || !parts.slice(0, 5).every(part => uuid.test(part)) || parts[3].toLowerCase() !== id.toLowerCase() ||
      parts[5] !== variant + ".jpg" || url.searchParams.getAll("token").length !== 1 ||
      !url.searchParams.get("token") || url.searchParams.get("token")!.length > 8192 || [...url.searchParams.keys()].some(k => k !== "token")) throw new MediaDeliveryError();
    const response = await fetcher(url, { signal, cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" });
    if (!response.ok || response.headers.get("content-type")?.split(";")[0].trim() !== "image/jpeg" || !response.body) throw new MediaDeliveryError();
    const limit = mediaByteLimits[variant], declared = response.headers.get("content-length");
    if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) { await response.body.cancel(); throw new MediaDeliveryError(); }
    const reader = response.body.getReader(), chunks: Uint8Array[] = []; let total = 0;
    try {
      for (;;) { const { value, done } = await reader.read(); if (done) break; total += value.length;
        if (total > limit) { await reader.cancel(); throw new MediaDeliveryError(); } chunks.push(value); }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(total); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const expiresAt = started + 60000;
    if (signal.aborted || expiresAt <= now() || total < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[total - 2] !== 255 || bytes[total - 1] !== 217) throw new MediaDeliveryError();
    return { blob: new Blob([bytes], { type: "image/jpeg" }), expiresAt };
  } catch {
    // Fetch/JSON/SDK errors may contain capability URLs. Never propagate them.
    throw new MediaDeliveryError();
  }
}

type LifecycleOptions = {
  load: (signal: AbortSignal) => Promise<ImageLease>;
  publish: (source: string | null, state: "loading" | "ready" | "unavailable") => void;
  create?: (blob: Blob) => string; revoke?: (url: string) => void; now?: () => number;
  schedule?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  cancel?: (timer: ReturnType<typeof setTimeout>) => void;
};

export function createImageLifecycle({ load, publish, create = URL.createObjectURL, revoke = URL.revokeObjectURL,
  now = clockNow, schedule = setTimeout, cancel = clearTimeout }: LifecycleOptions) {
  let disposed = false, visible = false, generation = 0, objectUrl: string | null = null;
  let controller: AbortController | undefined, refreshTimer: ReturnType<typeof setTimeout> | undefined, timeout: ReturnType<typeof setTimeout> | undefined;
  function clear() {
    generation++; controller?.abort(); if (refreshTimer) cancel(refreshTimer); if (timeout) cancel(timeout);
    refreshTimer = undefined; timeout = undefined;
    if (objectUrl) revoke(objectUrl); objectUrl = null;
  }
  async function refresh() {
    if (disposed || !visible) return;
    clear(); const current = generation; controller = new AbortController(); const signal = controller.signal;
    publish(null, "loading");
    timeout = schedule(() => { if (current === generation && !disposed) { clear(); publish(null, "unavailable"); } }, 15000);
    try {
      const lease = await load(signal);
      if (disposed || !visible || current !== generation) return;
      if (lease.expiresAt <= now()) throw new MediaDeliveryError();
      if (timeout) cancel(timeout); timeout = undefined;
      objectUrl = create(lease.blob); publish(objectUrl, "ready");
      // Remove old pixels before reauthorization, never extend a stale lease.
      refreshTimer = schedule(() => { void refresh(); }, Math.max(1000, lease.expiresAt - now() - 5000));
    } catch {
      if (!disposed && current === generation) { clear(); publish(null, "unavailable"); }
    }
  }
  return {
    refresh,
    fail() { if (!disposed) { clear(); publish(null, "unavailable"); } },
    setVisible(next: boolean) {
      if (disposed || next === visible) return; visible = next;
      if (visible) void refresh(); else { clear(); publish(null, "loading"); }
    },
    dispose() { if (!disposed) { disposed = true; clear(); } },
  };
}
