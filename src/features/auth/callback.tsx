"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getAccountAuth } from "../../lib/backend/auth";
import { realLoginEnabled } from "./provider";

export default function AccountCallback() {
  const [message, setMessage] = useState(realLoginEnabled ? "Confirming your account…" : "Account access opens at launch.");
  const started = useRef(false);
  useEffect(() => {
    if (!realLoginEnabled || started.current) return;
    started.current = true;
    void getAccountAuth().completeCallback(window.location.href)
      .then(() => setMessage("Your email is confirmed. Continue to sign in."))
      .catch(() => setMessage("This account link is invalid or expired. Return to sign in or request a new recovery link."))
      .finally(() => window.history.replaceState(null, "", window.location.pathname));
  }, []);
  return <main style={{maxWidth:600,margin:"10vh auto",padding:24}}><h1>{realLoginEnabled?"Account verification":"Account access opens at launch"}</h1><p role="status">{message}</p>
    <Link href="/sign-in">Continue to sign in</Link> · <Link href="/listings">Browse listings</Link></main>;
}
