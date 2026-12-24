"use client";
/* eslint-disable react-hooks/set-state-in-effect -- Hydrate the local demo session from browser storage after mount. */

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "../../../src/lib/backend/api";
import { getSupabaseBrowserClient } from "../../../src/lib/backend/client";
import { isRealBackend } from "../../../src/lib/backend/config";
import styles from "./student.module.css";

type DemoSession = { role: "student" | "owner"; name: string; email: string };
type StudentEnquiry = { id: string; listingId: string; createdAt: string; message: string; state: "Open" | "Replied" | "Closed" };

const OWNER_KEY = "roommx-owner-prototype-v1";
const STUDENT_KEY = "roommx-student-prototype-v1";
const SESSION_KEY = "roommx-demo-session-v1";
const fallbackEnquiries: StudentEnquiry[] = [
  { id: "enq-201", listingId: "rmx-101", createdAt: "18 Dec 2026 · 10:42 AM", message: "Sample enquiry", state: "Open" },
  { id: "enq-202", listingId: "rmx-102", createdAt: "17 Dec 2026 · 4:18 PM", message: "Sample enquiry", state: "Open" },
  { id: "enq-203", listingId: "rmx-107", createdAt: "17 Dec 2026 · 12:05 PM", message: "Sample enquiry", state: "Replied" },
];

export default function EnquiryComposer({ listingId, title, returnTo }: { listingId: string; title: string; returnTo: string }) {
  const [session, setSession] = useState<DemoSession | null>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (isRealBackend) {
      getSupabaseBrowserClient().auth.getUser().then(({ data }) => {
        const user = data.user;
        setSession(user ? { role: user.user_metadata?.role === "owner" ? "owner" : "student", name: user.user_metadata?.full_name || user.email?.split("@")[0] || "Room Point user", email: user.email || "" } : null);
        setReady(true);
      }).catch(() => { setSession(null); setReady(true); });
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || "null") as DemoSession | null;
      setSession(saved);
    } catch {
      setSession(null);
    }
    setReady(true);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || text.length > 1200) {
      setError("Write a message of 1–1,200 characters.");
      return;
    }
    if (!session || session.role !== "student") {
      setError(isRealBackend ? "Sign in with a student account before sending an enquiry." : "Continue as a demo student before sending an enquiry.");
      return;
    }

    if (isRealBackend) {
      try {
        await apiFetch(`/v1/listings/${encodeURIComponent(listingId)}/enquiries`, {
          method: "POST",
          headers: { "Idempotency-Key": typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `enquiry-${Date.now()}` },
          body: JSON.stringify({ message: text }),
        });
        setSent(true);
        setError("");
        setMessage("");
      } catch (error) {
        setError(error instanceof Error ? error.message : "The enquiry could not be sent.");
      }
      return;
    }

    let studentData: Record<string, unknown> = {};
    let ownerData: Record<string, unknown> = {};
    try { studentData = JSON.parse(localStorage.getItem(STUDENT_KEY) || "{}"); } catch {}
    try { ownerData = JSON.parse(localStorage.getItem(OWNER_KEY) || "{}"); } catch {}
    const existing = Array.isArray(studentData.enquiries) ? studentData.enquiries as StudentEnquiry[] : fallbackEnquiries;
    if (existing.some((item) => item.listingId === listingId && item.state !== "Closed")) {
      setError("You already have an active enquiry for this listing. Open your enquiry history to continue that conversation.");
      return;
    }

    const id = "enq-" + Date.now().toString(36);
    const createdAt = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
    const studentRecord: StudentEnquiry = { id, listingId, createdAt, message: text, state: "Open" };
    const ownerRecords = Array.isArray(ownerData.enquiries) ? ownerData.enquiries as Array<Record<string, unknown>> : [];
    const initials = session.name.split(/\s+/).map((part) => part[0] || "").join("").slice(0, 2).toUpperCase();
    const ownerRecord = { id, name: session.name, initials: initials || "DS", propertyId: listingId, date: createdAt, message: text, status: "New" as const };
    try {
      localStorage.setItem(STUDENT_KEY, JSON.stringify({ ...studentData, enquiries: [...existing, studentRecord] }));
      localStorage.setItem(OWNER_KEY, JSON.stringify({ ...ownerData, enquiries: [...ownerRecords, ownerRecord] }));
      setSent(true);
      setError("");
      setMessage("");
    } catch {
      setError("The enquiry could not be saved in this browser. Check available browser storage and try again.");
    }
  }

  if (!ready) return <p className={styles.notice}>Checking the local demo session…</p>;
  if (sent) return <section className={styles.panel}><p className={styles.kicker}>ENQUIRY SENT</p><h2>{isRealBackend ? "Message sent securely." : "Message sent in the demo."}</h2><p className={styles.success}>{isRealBackend ? `Your enquiry about ${title} was saved in the backend and is visible only to the enquiry participants.` : `Your enquiry about ${title} is now in the local student and owner workspaces. No real message was delivered.`}</p><Link className={styles.primary} href="/student/enquiries">View my enquiries →</Link></section>;
  if (!session || session.role !== "student") return <section className={styles.panel}><p className={styles.kicker}>STUDENT ENQUIRY</p><h2>Interested in this stay?</h2><p className={styles.storageNote}>{isRealBackend ? "Sign in with a student account to send a private enquiry." : "Sign in to enquire. For this static prototype, use the clearly labelled demo-student option; it creates only a local browser session."}</p><Link className={styles.primary} href={"/sign-in?returnTo=" + encodeURIComponent(returnTo)}>Sign in to enquire →</Link></section>;
  return <section className={styles.panel}><p className={styles.kicker}>SEND AN ENQUIRY</p><h2>Ask the owner about this stay.</h2><p className={styles.storageNote}>Continuing as {session.name}{isRealBackend ? " · authenticated student" : " · Demo student"}</p><form onSubmit={submit}><label className={styles.field}>Your message<textarea rows={4} maxLength={1200} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask about availability, move-in dates or property details." required /></label><div className={styles.counter}>{message.length}/1200</div>{error && <p className={styles.error} role="alert">{error}</p>}<button className={styles.primary} type="submit" disabled={!message.trim()}>Send enquiry</button></form><p className={styles.storageNote}>One active enquiry per student and listing. {isRealBackend ? "The API enforces one active enquiry, rate limits and idempotency." : "This is local demo data, not a real delivery."}</p></section>;
}
