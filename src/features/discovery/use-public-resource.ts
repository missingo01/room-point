"use client";

import { useEffect, useMemo, useReducer, useState } from "react";
import { PublicReadError } from "../../lib/backend/public-discovery";

type Resource<T> = { token: symbol; status: "ready"; data: T } | { token: symbol; status: "error"; error: PublicReadError };
export function usePublicResource<T>(identity: string, load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, retry] = useReducer((value: number) => value + 1, 0);
  // A→B→A navigation gets a fresh token even if B never finished. An old A
  // result must not be mistaken for the new request while it is loading.
  const token = useMemo(() => Symbol(identity + ":" + attempt), [identity, attempt]);
  const [resource, setResource] = useState<Resource<T> | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => load(controller.signal)).then(data => {
      if (!controller.signal.aborted) setResource({ token, status: "ready", data });
    }).catch(error => {
      if (!controller.signal.aborted) setResource({ token, status: "error", error: error instanceof PublicReadError ? error : new PublicReadError() });
    });
    return () => controller.abort();
  }, [load, token]);
  return resource?.token === token ? { ...resource, retry } : { status: "loading" as const, retry };
}
