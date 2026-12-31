"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { isRealBackend } from "../../lib/backend/config";
import { apiFetch } from "../../lib/backend/api";
import { getAccountAuth } from "../../lib/backend/auth";
import { realLoginEnabled } from "./provider";

export type AccountProfile = { id: string; display_name: string; account_type: "student" | "owner"; status: "active";
  staff_role: "moderator" | "admin" | null; created_at: string; updated_at: string };
type Phase = "loading" | "signed-out" | "ready" | "unavailable" | "disabled";
type Value = { profile: AccountProfile | null; phase: Phase; refresh: () => Promise<AccountProfile | null>; signOut: () => Promise<void> };
const Context = createContext<Value | null>(null);

export function readAccountProfile(value: unknown): AccountProfile {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid account response");
  const p = value as Record<string, unknown>;
  if (typeof p.id !== "string" || !/^[0-9a-f-]{36}$/i.test(p.id) || typeof p.display_name !== "string"
    || !["student", "owner"].includes(String(p.account_type)) || p.status !== "active"
    || (p.staff_role !== null && !["admin", "moderator"].includes(String(p.staff_role)))
    || typeof p.created_at !== "string" || typeof p.updated_at !== "string") throw new Error("Invalid account response");
  return { id: p.id, display_name: p.display_name, account_type: p.account_type as AccountProfile["account_type"],
    status: "active", staff_role: p.staff_role as AccountProfile["staff_role"], created_at: p.created_at, updated_at: p.updated_at };
}

export function AccountSessionProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [phase, setPhase] = useState<Phase>(isRealBackend && realLoginEnabled ? "loading" : "disabled");
  const epoch = useRef(0);
  const refresh = useCallback(async () => {
    if (!isRealBackend || !realLoginEnabled) return null;
    const generation = ++epoch.current;
    try {
      const session = await getAccountAuth().getSession();
      if (!session) {
        if (generation === epoch.current) { setProfile(null); setPhase("signed-out"); }
        return null;
      }
      const current = await apiFetch("/v1/me", {}, readAccountProfile);
      if (generation !== epoch.current) return null;
      setProfile(current); setPhase("ready"); return current;
    } catch (error) {
      if (generation === epoch.current) {
        setProfile(null);
        const code = error && typeof error === "object" && "code" in error ? error.code : "";
        setPhase(["SESSION_EXPIRED", "AUTHENTICATION_REQUIRED", "ACCOUNT_DISABLED"].includes(String(code)) ? "signed-out" : "unavailable");
      }
      return null;
    }
  }, []);
  const signOut = useCallback(async () => {
    ++epoch.current; setProfile(null); setPhase("signed-out");
    try { await getAccountAuth().signOut(); }
    finally { window.dispatchEvent(new Event("room-point:private-data-cleared")); }
  }, []);
  useEffect(() => {
    if (!isRealBackend || !realLoginEnabled) return;
    let disposed = false;
    const scheduled = () => { queueMicrotask(() => { if (!disposed) void refresh(); }); };
    const stop = getAccountAuth().onSessionChange(event => {
      if (event === "SIGNED_OUT") { ++epoch.current; setProfile(null); setPhase("signed-out"); }
      else scheduled();
    });
    const expired = () => { void signOut().catch(() => {}); };
    const visible = () => { if (document.visibilityState === "visible") scheduled(); };
    window.addEventListener("room-point:session-expired", expired);
    window.addEventListener("focus", scheduled);
    document.addEventListener("visibilitychange", visible);
    scheduled();
    return () => { disposed = true; stop(); window.removeEventListener("room-point:session-expired", expired);
      window.removeEventListener("focus", scheduled); document.removeEventListener("visibilitychange", visible); };
  }, [refresh, signOut]);
  return <Context value={{ profile, phase, refresh, signOut }}>{children}</Context>;
}

export function useAccountSession() {
  const session = useContext(Context);
  if (!session) throw new Error("AccountSessionProvider is required");
  return session;
}
