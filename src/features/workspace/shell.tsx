"use client";
import Link from "next/link";
import { useCallback, useEffect, useReducer, useState, type ReactNode } from "react";
import { useAccountSession } from "../auth/session-provider";
import { apiRequest, BackendApiError, shouldClearPrivateData } from "../../lib/backend/api";
import styles from "./workspace.module.css";
export { styles };

export function Workspace({ children, role, title }: { children: ReactNode; role: "student" | "owner" | "staff" | "admin" | "account"; title: string }) {
  const account = useAccountSession();
  const allowed = account.profile && (role === "account" ? true : role === "admin" ? account.profile.staff_role === "admin" : role === "staff" ? !!account.profile.staff_role : account.profile.account_type === role);
  return <main className={styles.shell}><header className={styles.header}><Link href="/">Roommx</Link><nav aria-label="Workspace navigation">
    <Link href="/listings">Find a stay</Link><Link href="/shops">Shops</Link>{account.profile?.account_type === "owner" && <><Link href="/owner/listings">My listings</Link><Link href="/owner/enquiries">Enquiries</Link></>}
    {account.profile?.account_type === "student" && <><Link href="/student/enquiries">My enquiries</Link><Link href="/student/reports">My reports</Link></>}
    {account.profile?.staff_role && <><Link href="/moderation/listings">Review queue</Link><Link href="/moderation/reports">Reports</Link><Link href="/moderation/audit">Audit</Link></>}
    {account.profile?.staff_role === "admin" && <Link href="/admin">Admin</Link>}<Link href="/account">My account</Link></nav>
    {account.profile && <button type="button" onClick={() => { void account.signOut().catch(() => {}); }}>Sign out</button>}</header>
    <div className={styles.main}><h1>{title}</h1>{account.phase === "loading" ? <p role="status">Verifying your session…</p>
      : account.phase === "unavailable" ? <div className={styles.error} role="alert">Account services are unavailable. <button onClick={() => void account.refresh()}>Retry</button></div>
      : !account.profile ? <section className={styles.panel}><h2>Sign in required</h2><p>Use your account to access this private workspace.</p><Link href="/sign-in">Sign in</Link></section>
      : !allowed ? <section className={styles.error} role="alert"><h2>Access restricted</h2><p>This account does not have the required role or active staff membership.</p><Link href="/account">Account options</Link></section>
      : <div key={account.profile.id}>{children}</div>}</div></main>;
}

export function usePrivateResource<T>(path: string | null, read: (value: unknown) => T) {
  const { profile } = useAccountSession();
  const [revision, reload] = useReducer((n: number) => n + 1, 0);
  const scope = `${profile?.id}:${path}`;
  const identity = `${scope}:${revision}`;
  const [state, setState] = useState<{ identity: string; scope: string; data?: T; error?: unknown; meta?: Record<string, unknown> }>();
  useEffect(() => {
    if (!path || !profile) return;
    const controller = new AbortController();
    void apiRequest(path, { signal: controller.signal }, read).then(result => {
      if (!controller.signal.aborted) setState({identity,scope,data:result.data,meta:result.meta});
    }).catch(error => { if (!controller.signal.aborted) setState(previous=>({identity,scope,error,
      data:!shouldClearPrivateData(error)&&previous?.scope===scope?previous.data:undefined,meta:!shouldClearPrivateData(error)&&previous?.scope===scope?previous.meta:undefined})); });
    return () => controller.abort();
  }, [identity, scope, path, profile, read]);
  return { data: state?.scope === scope ? state.data : undefined, error: state?.identity === identity ? state.error : undefined,
    meta: state?.scope === scope ? state.meta : undefined, reload, loading: !!path && state?.identity !== identity };
}

export function ApiFailure({ error, retry }: { error: unknown; retry?: () => void }) {
  return <div role="alert" className={styles.error}><p>{error instanceof Error ? error.message : "The service is unavailable."}</p>
    {error instanceof BackendApiError && error.requestId && <p className={styles.muted}>Support reference: {error.requestId}</p>}
    {retry && <button onClick={retry}>Retry</button>}</div>;
}
export function useCommand() {
  const [busy, setBusy] = useState(false), [error, setError] = useState<unknown>(null), [notice, setNotice] = useState("");
  const run = useCallback(async (operation: () => Promise<unknown>, message: string, after?: () => void) => {
    setBusy(true); setError(null); setNotice("");
    try { await operation(); setNotice(message); after?.(); return true; } catch (failure) { setError(failure); return false; }
    finally { setBusy(false); }
  }, []);
  return {busy,error,notice,run};
}
