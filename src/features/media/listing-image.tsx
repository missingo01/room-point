"use client";

import NextImage, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/backend/api";
import { supabaseUrl } from "../../lib/backend/config";
import { getSupabaseBrowserClient } from "../../lib/backend/client";
import { createImageLifecycle, loadMediaImage, localPhotoSource, type MediaVariant } from "./delivery";

type Props = Omit<ImageProps, "src" | "loader" | "onError" | "overrideSrc" | "blurDataURL"> & { src?: string; mediaId?: string; variant?: MediaVariant };
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function ListingImage({ src, mediaId, variant = "display", alt, ...props }: Props) {
  const identity = mediaId ? mediaId + ":" + variant : src || "";
  const [image, setImage] = useState<{ identity: string; source: string | null; state: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const lifecycle = useRef<ReturnType<typeof createImageLifecycle> | null>(null);
  useEffect(() => {
    if (!mediaId) return;
    const control = createImageLifecycle({
      load: signal => loadMediaImage({ id: mediaId, variant, storageBase: supabaseUrl, signal,
        requestSigned: (path, signal) => apiFetch(path, { signal, referrerPolicy: "no-referrer" }) }),
      publish: (source, state) => setImage({ identity, source, state }),
    });
    lifecycle.current = control;
    const show = () => control.setVisible(document.visibilityState !== "hidden");
    const hide = () => control.setVisible(false);
    const restore = (event: PageTransitionEvent) => { if (event.persisted) show(); };
    let authTimer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe = () => {};
    try {
      const { data: { subscription } } = getSupabaseBrowserClient().auth.onAuthStateChange(event => {
        if (event === "INITIAL_SESSION") return;
        // Drop the previous actor's pixels immediately. Fetch outside the SDK's
        // auth callback lock; this does not enable any login provider.
        hide(); if (authTimer) clearTimeout(authTimer); authTimer = setTimeout(show, 0);
      });
      unsubscribe = () => subscription.unsubscribe();
    } catch { /* The guarded loader reports missing configuration as unavailable. */ }
    document.addEventListener("visibilitychange", show); window.addEventListener("focus", show); window.addEventListener("blur", hide);
    window.addEventListener("pagehide", hide); window.addEventListener("pageshow", restore); show();
    return () => {
      document.removeEventListener("visibilitychange", show); window.removeEventListener("focus", show); window.removeEventListener("blur", hide);
      window.removeEventListener("pagehide", hide); window.removeEventListener("pageshow", restore); unsubscribe(); if (authTimer) clearTimeout(authTimer); control.dispose(); lifecycle.current = null;
    };
  }, [identity, mediaId, variant]);
  const local = mediaId ? null : localPhotoSource(src, basePath);
  const ready = mediaId ? image?.identity === identity && image.state === "ready" : Boolean(local);
  const source = mediaId ? image?.identity === identity ? image.source : null : local;
  const available = ready && source && failed !== source;
  return <NextImage {...props} src={available ? source : basePath + "/images/photo-unavailable.svg"}
    alt={available ? alt : "Photograph unavailable"} unoptimized referrerPolicy="no-referrer"
    data-media-state={available ? "ready" : mediaId && image?.identity === identity ? image.state === "ready" ? "unavailable" : image.state : "unavailable"}
    onError={() => { if (source && failed !== source) { setFailed(source); lifecycle.current?.fail(); } }} />;
}
