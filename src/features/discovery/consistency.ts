// No persistent/shared listing cache. This bounds only a mounted, visible view.
export const publicSnapshotMs = 30_000;
export const publicReadTimeoutMs = 12_000;

const invalidationListeners = new Set<() => void>();
export const publicInvalidationEvent = "room-point:public-views-invalidated";
export function onPublicViewsInvalidated(listener: () => void) {
  const notify = () => {
    try { listener(); } catch { /* Display cleanup cannot block other views or logout. */ }
  };
  if (typeof window !== "undefined") {
    window.addEventListener(publicInvalidationEvent, notify);
    return () => window.removeEventListener(publicInvalidationEvent, notify);
  }
  invalidationListeners.add(notify);
  return () => { invalidationListeners.delete(notify); };
}
/** Call after a committed public mutation or before clearing an actor/session. */
export function invalidatePublicViews() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(publicInvalidationEvent));
  else for (const listener of invalidationListeners) listener();
}

export type PublicViewState<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error"; error: unknown };
type Options<T> = {
  load: (signal: AbortSignal) => Promise<T>;
  publish: (state: PublicViewState<T>) => void;
  now?: () => number;
  schedule?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  cancel?: (timer: ReturnType<typeof setTimeout>) => void;
};

export function createPublicView<T>({ load, publish, now = () => performance.now(), schedule = setTimeout, cancel = clearTimeout }: Options<T>) {
  let disposed = false, visible = false, generation = 0;
  let controller: AbortController | undefined;
  let renewal: ReturnType<typeof setTimeout> | undefined, timeout: ReturnType<typeof setTimeout> | undefined;
  function clear() {
    generation++; controller?.abort(); controller = undefined;
    if (renewal !== undefined) cancel(renewal);
    if (timeout !== undefined) cancel(timeout);
    renewal = undefined; timeout = undefined;
  }
  function refresh() {
    if (disposed || !visible) return;
    clear(); publish({ status: "loading" });
    const current = generation, expiresAt = now() + publicSnapshotMs;
    controller = new AbortController(); const signal = controller.signal;
    timeout = schedule(() => {
      if (!disposed && current === generation) { clear(); publish({ status: "error", error: undefined }); }
    }, publicReadTimeoutMs);
    void (async () => {
      try {
        const data = await load(signal);
        if (disposed || !visible || signal.aborted || current !== generation) return;
        if (now() >= expiresAt) throw new Error("Public view expired");
        if (timeout !== undefined) cancel(timeout); timeout = undefined;
        publish({ status: "ready", data });
        renewal = schedule(refresh, Math.max(0, expiresAt - now()));
      } catch (error) {
        if (!disposed && visible && current === generation) { clear(); publish({ status: "error", error }); }
      }
    })();
  }
  return {
    setVisible(next: boolean) {
      if (disposed || visible === next) return;
      visible = next;
      if (next) refresh(); else { clear(); publish({ status: "loading" }); }
    },
    offline() {
      if (disposed) return;
      visible = false; clear(); publish({ status: "error", error: undefined });
    },
    invalidate() {
      if (disposed) return;
      clear(); publish({ status: "loading" });
      // Auth SDK callbacks hold a lock. Re-fetch only on the next task.
      if (visible) renewal = schedule(refresh, 0);
    },
    dispose() { if (!disposed) { disposed = true; visible = false; clear(); } },
  };
}
