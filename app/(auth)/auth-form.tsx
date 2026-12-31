"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { backendMode, isRealBackend } from "../../src/lib/backend/config";
import { realLoginEnabled, safeReturnTo } from "../../src/features/auth/provider";
import { getAccountAuth } from "../../src/lib/backend/auth";
import { useAccountSession } from "../../src/features/auth/session-provider";
import styles from "./auth.module.css";

type Mode = "sign-in" | "student" | "owner" | "forgot" | "reset";

const copy: Record<Mode, { eyebrow: string; title: string; description: string; submit: string }> = {
  "sign-in": { eyebrow: "WELCOME BACK", title: "Sign in to Roommx", description: "Access your enquiries and rental workspace.", submit: "Continue" },
  student: { eyebrow: "STUDENT ACCOUNT", title: "Create your student account", description: "Keep your rental enquiries and owner replies together.", submit: "Create student account" },
  owner: { eyebrow: "OWNER ACCOUNT", title: "Create your owner account", description: "Prepare rental listings and manage incoming enquiries.", submit: "Create owner account" },
  forgot: { eyebrow: "ACCOUNT RECOVERY", title: "Reset your password", description: "Enter the email associated with your account.", submit: "Send reset instructions" },
  reset: { eyebrow: "ACCOUNT RECOVERY", title: "Choose a new password", description: "Set a new password to regain access to your account.", submit: "Save new password" },
};

export default function AuthForm({ mode }: { mode: Mode }) {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const callbackStarted = useRef(false);
  const router = useRouter();
  const account = useAccountSession();
  const config = copy[mode];
  const isRegistration = mode === "student" || mode === "owner";
  const isRecovery = mode === "forgot" || mode === "reset";

  useEffect(() => {
    if (mode !== "reset" || !isRealBackend || !realLoginEnabled || callbackStarted.current) return;
    callbackStarted.current = true;
    if (!new URL(window.location.href).searchParams.has("code")) return;
    void getAccountAuth().completeCallback(window.location.href).then(() => setRecoveryReady(true))
      .catch(() => setNotice("This password recovery link is invalid or expired. Request a new one."))
      .finally(() => { window.history.replaceState(null, "", window.location.pathname); });
  }, [mode]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (mode === "reset" && values.get("password") !== values.get("confirmPassword")) {
      setNotice("The passwords do not match. Please check both fields.");
      return;
    }
    if (!isRealBackend) {
      setNotice("Mock mode is active: no account was created, no email was sent, and no password was changed.");
      return;
    }
    if (!realLoginEnabled || busy) return;
    setBusy(true); setNotice("");
    try {
      const auth = getAccountAuth(), email = String(values.get("email") || ""), password = String(values.get("password") || "");
      if (isRegistration) {
        await auth.signUp({ email, password, displayName: String(values.get("name") || ""), accountType: mode as "student" | "owner" });
        setNotice("If this address is eligible, check your email to confirm your account. Then return to sign in.");
      } else if (mode === "forgot") {
        const result = await auth.requestPasswordRecovery(email); setNotice(result.message);
      } else if (mode === "reset") {
        await auth.updateRecoveredPassword(password); setRecoveryReady(false); setNotice("Your password was changed. Sign in with your new password.");
      } else {
        await auth.signIn(email, password);
        const current = await account.refresh();
        if (!current) throw new Error("Account details could not be verified. Try signing in again.");
        const fallback = current.staff_role ? "/moderation" : current.account_type === "owner" ? "/owner" : "/student";
        const destination = safeReturnTo(new URL(window.location.href).searchParams.get("returnTo"), window.location.origin + (process.env.NEXT_PUBLIC_BASE_PATH || ""), fallback);
        const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
        router.replace(base && destination.startsWith(base + "/") ? destination.slice(base.length) : destination);
      }
    } catch (error) { setNotice(error instanceof Error ? error.message : "Account services are temporarily unavailable."); }
    finally { setBusy(false); }
  }

  function handleDemoSignIn() {
    const params = new URLSearchParams(window.location.search);
    const isSeller = params.get("role") === "seller";
    const role = isSeller ? "owner" : "student";
    const session = {
      role,
      name: isSeller ? "Demo Seller" : "Demo Student",
      email: isSeller ? "demo-seller@example.test" : "demo-student@example.test",
    };
    localStorage.setItem("roommx-demo-session-v1", JSON.stringify(session));
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    const requested = params.get("returnTo");
    const destination = safeReturnTo(requested, window.location.origin + basePath, isSeller ? "/owner" : "/student");
    window.location.assign(destination);
  }

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <Link href="/" className={styles.brand}><span className={styles.mark}>r.</span> roommx</Link>
        <Link href="/listings" className={styles.back}>Explore stays <span aria-hidden="true">↗</span></Link>
      </header>
      <div className={styles.layout}>
        <aside className={styles.aside}>
          <p className={styles.eyebrow}>ROOM POINT · RENTAL DISCOVERY</p>
          <h1>Find a place that feels like <em>your next chapter.</em></h1>
          <p>Explore PGs, private rooms and apartments around your campus area.</p>
          <div className={styles.asideFoot}><span>01</span><span>Discover · Enquire · Connect</span></div>
        </aside>
        <section className={styles.panel} aria-labelledby="auth-title">
          <p className={styles.eyebrow}>{config.eyebrow}</p>
          <h2 id="auth-title">{config.title}</h2>
          <p className={styles.description}>{config.description}</p>
          {isRealBackend && !realLoginEnabled ? <p className={styles.notice} role="status">Account access opens at launch.</p> : <form className={styles.form} onSubmit={handleSubmit} aria-busy={busy}>
            {isRegistration && <label>Full name<input name="name" autoComplete="name" placeholder="Your full name" required minLength={2} /></label>}
            {mode !== "reset" && <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>}
            {mode !== "forgot" && <label>Password<input name="password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} placeholder={mode === "reset" ? "New password (8+ characters)" : "Enter your password"} required minLength={8} /></label>}
            {mode === "reset" && <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" placeholder="Re-enter your password" required minLength={8} /></label>}
            {mode === "sign-in" && <div className={styles.formMeta}>{!isRealBackend && <label className={styles.check}><input type="checkbox" name="remember" /> Remember me</label>}<Link href="/forgot-password">Forgot password?</Link></div>}
            {isRegistration && <label className={styles.check}><input type="checkbox" required /> I agree to use Roommx responsibly and provide accurate information.</label>}
            <button type="submit" disabled={busy || (isRealBackend && mode === "reset" && !recoveryReady)}>{busy ? "Please wait…" : config.submit}<span aria-hidden="true"> →</span></button>
            {isRealBackend && <p>Your session stays in this page&apos;s memory. Reloading or closing the tab signs you out.</p>}
          </form>}
          {mode === "sign-in" && backendMode === "mock" && <div className={styles.demoAccess}>
            <p>Want to explore the prototype? Use a local-only demo session. The Users link opens a demo student; the Sellers link opens a demo seller.</p>
            <button className={styles.demoButton} type="button" onClick={handleDemoSignIn}>Continue as demo account</button>
          </div>}
          {notice && <p className={styles.notice} role="status">{notice}</p>}
          {mode === "sign-in" && <p className={styles.switch}>New to Roommx? <Link href="/register/student">Create a student account</Link> or <Link href="/register/owner">register as an owner</Link>.</p>}
          {mode === "student" && <p className={styles.switch}>Listing a property? <Link href="/register/owner">Create an owner account</Link>.</p>}
          {mode === "owner" && <p className={styles.switch}>Looking for a place? <Link href="/register/student">Create a student account</Link>.</p>}
          {isRecovery && <p className={styles.switch}><Link href="/sign-in">Return to sign in</Link></p>}
          {!isRealBackend && <div className={styles.disclaimer}><strong>Prototype notice</strong><span>Authentication is mock-only. Do not enter a real password or sensitive personal information.</span></div>}
        </section>
      </div>
      <footer className={styles.footer}><span>© Roommx · Prototype</span><nav><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/listings">Browse listings</Link></nav></footer>
    </main>
  );
}
