"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { backendMode, isRealBackend } from "../../src/lib/backend/config";
import { sendPasswordReset, signInWithGoogle, signInWithPassword, signUpWithPassword, updatePassword } from "../../src/lib/backend/auth";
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
  const config = copy[mode];
  const isRegistration = mode === "student" || mode === "owner";
  const isRecovery = mode === "forgot" || mode === "reset";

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
    setBusy(true);
    setNotice("");
    try {
      const email = String(values.get("email") || "").trim();
      const password = String(values.get("password") || "");
      if (mode === "sign-in") {
        const { error } = await signInWithPassword(email, password);
        if (error) throw error;
        const params = new URLSearchParams(window.location.search);
        const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
        let destination = basePath + "/account";
        const requested = params.get("returnTo");
        if (requested) {
          try {
            const target = new URL(requested, window.location.origin);
            if (target.origin === window.location.origin && target.pathname.startsWith(basePath + "/")) destination = target.pathname + target.search + target.hash;
          } catch { /* keep the safe account destination */ }
        }
        window.location.assign(destination);
      } else if (mode === "student" || mode === "owner") {
        const { data, error } = await signUpWithPassword(email, password, String(values.get("name") || "").trim(), mode);
        if (error) throw error;
        setNotice(data.session ? "Your account is ready. You can continue." : "Account created. Check your email to confirm the account before signing in.");
      } else if (mode === "forgot") {
        const { error } = await sendPasswordReset(email);
        if (error) throw error;
        setNotice("If that email is registered, reset instructions have been sent.");
      } else {
        const { error } = await updatePassword(password);
        if (error) throw error;
        setNotice("Password updated. You can return to sign in.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The authentication request could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    if (!isRealBackend) {
      setNotice("Mock mode is active: Google sign-in is disabled.");
      return;
    }
    setBusy(true);
    const { error } = await signInWithGoogle();
    if (error) setNotice(error.message);
    setBusy(false);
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
    let destination = basePath + (isSeller ? "/owner" : "/student");
    const requested = params.get("returnTo");
    if (requested) {
      try {
        const target = new URL(requested, window.location.origin);
        if (target.origin === window.location.origin && target.pathname.startsWith(basePath + "/")) {
          destination = target.pathname + target.search + target.hash;
        }
      } catch {
        // Ignore unsafe or malformed return destinations.
      }
    }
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
          <form className={styles.form} onSubmit={handleSubmit}>
            {isRegistration && <label>Full name<input name="name" autoComplete="name" placeholder="Your full name" required minLength={2} /></label>}
            <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
            {mode !== "forgot" && <label>Password<input name="password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} placeholder={mode === "reset" ? "New password (8+ characters)" : "Enter your password"} required minLength={8} /></label>}
            {mode === "reset" && <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" placeholder="Re-enter your password" required minLength={8} /></label>}
            {mode === "sign-in" && <div className={styles.formMeta}><label className={styles.check}><input type="checkbox" name="remember" /> Remember me</label><Link href="/forgot-password">Forgot password?</Link></div>}
            {isRegistration && <label className={styles.check}><input type="checkbox" required /> I agree to use Roommx responsibly and provide accurate information.</label>}
            <button type="submit" disabled={busy}>{busy ? "Working…" : config.submit}<span aria-hidden="true"> →</span></button>
          </form>
          {mode === "sign-in" && <div className={styles.demoAccess}>
            {isRealBackend && <button className={styles.demoButton} type="button" onClick={handleGoogleSignIn} disabled={busy}>Continue with Google</button>}
            <p>Want to explore the prototype? Use a local-only demo session. The Users link opens a demo student; the Sellers link opens a demo seller.</p>
            {backendMode === "mock" && <button className={styles.demoButton} type="button" onClick={handleDemoSignIn}>Continue as demo account</button>}
          </div>}
          {notice && <p className={styles.notice} role="status">{notice}</p>}
          {mode === "sign-in" && <p className={styles.switch}>New to Roommx? <Link href="/register/student">Create a student account</Link> or <Link href="/register/owner">register as an owner</Link>.</p>}
          {mode === "student" && <p className={styles.switch}>Listing a property? <Link href="/register/owner">Create an owner account</Link>.</p>}
          {mode === "owner" && <p className={styles.switch}>Looking for a place? <Link href="/register/student">Create a student account</Link>.</p>}
          {isRecovery && <p className={styles.switch}><Link href="/sign-in">Return to sign in</Link></p>}
          <div className={styles.disclaimer}><strong>{isRealBackend ? "Backend authentication" : "Prototype notice"}</strong><span>{isRealBackend ? `Connected to ${backendMode}. Use a real account only on the configured environment.` : "Authentication is mock-only. Do not enter a real password or sensitive personal information."}</span></div>
        </section>
      </div>
      <footer className={styles.footer}><span>© Roommx · Prototype</span><nav><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/listings">Browse listings</Link></nav></footer>
    </main>
  );
}
