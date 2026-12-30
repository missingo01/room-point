"use client";

import { useEffect, useMemo, useReducer, useState } from "react";
import { PublicReadError } from "../../lib/backend/public-discovery";
import { createPublicView, onPublicViewsInvalidated } from "./consistency";

type Resource<T> = { token: symbol; status: "loading" } | { token: symbol; status: "ready"; data: T } | { token: symbol; status: "error"; error: PublicReadError };
export function usePublicResource<T>(identity: string, load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, retry] = useReducer((value: number) => value + 1, 0);
  // A→B→A navigation gets a fresh token even if B never finished. An old A
  // result must not be mistaken for the new request while it is loading.
  const token = useMemo(() => Symbol(identity + ":" + attempt), [identity, attempt]);
  const [resource, setResource] = useState<Resource<T> | null>(null);
  useEffect(() => {
    const control = createPublicView({ load, publish: state => {
      setResource(state.status === "error"
        ? { token, status: "error", error: state.error instanceof PublicReadError ? state.error : new PublicReadError() }
        : { ...state, token });
    } });
    const show = () => {
      if (navigator.onLine === false) control.offline();
      else control.setVisible(document.visibilityState !== "hidden");
    };
    const hide = () => control.setVisible(false);
    const restore = () => { control.invalidate(); show(); };
    const pageshow = (event: PageTransitionEvent) => { if (event.persisted) restore(); };
    const stopInvalidation = onPublicViewsInvalidated(() => { control.invalidate(); show(); });
    document.addEventListener("visibilitychange", show);
    window.addEventListener("blur", hide); window.addEventListener("focus", restore);
    window.addEventListener("pagehide", hide); window.addEventListener("pageshow", pageshow);
    window.addEventListener("offline", show); window.addEventListener("online", restore);
    window.addEventListener("popstate", restore);
    show();
    return () => {
      document.removeEventListener("visibilitychange", show);
      window.removeEventListener("blur", hide); window.removeEventListener("focus", restore);
      window.removeEventListener("pagehide", hide); window.removeEventListener("pageshow", pageshow);
      window.removeEventListener("offline", show); window.removeEventListener("online", restore);
      window.removeEventListener("popstate", restore);
      // Router/Activity history can retain React state after effect cleanup.
      // Drop its snapshot before disposal so reactivation starts empty too.
      stopInvalidation(); control.setVisible(false); control.dispose();
    };
  }, [load, token]);
  return resource?.token === token ? { ...resource, retry } : { status: "loading" as const, retry };
}
