"use client";

import Link from "next/link";
import { useReducer, useState } from "react";
import { createPreviewState, previewReducer } from "./preview-state";
import styles from "./admin-preview.module.css";

export default function AdminPreview() {
  const [state, dispatch] = useReducer(previewReducer, undefined, createPreviewState);
  const [pendingOnly, setPendingOnly] = useState(false);
  const listings = state.listings.filter(listing => !pendingOnly || listing.status === "pending");

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" prefetch={false}>Roommx <span>/ administration</span></Link>
        <span className={styles.badge}>Public preview · No login</span>
      </header>
      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <p className={styles.eyebrow}>Explore the preview</p>
          <nav aria-label="Admin preview sections">
            <a href="#overview">Overview</a>
            <a href="#owners">Owner accounts</a>
            <a href="#listings">Listing review</a>
            <a href="#availability">Website availability</a>
          </nav>
          <div className={styles.staffNote}>
            <b>Staff access stays protected</b>
            <p>This preview grants no account, identity or staff permissions.</p>
            <Link href="/admin/sign-in" prefetch={false}>Staff sign-in opens at launch →</Link>
          </div>
        </aside>
        <main className={styles.content} id="overview">
          <div className={styles.heading}>
            <div>
              <p className={styles.eyebrow}>A safe place to explore</p>
              <h1>Admin preview</h1>
              <p>Explore sample operations with fictional owners and listings.</p>
            </div>
            <button className={styles.secondary} type="button" onClick={() => { dispatch({ type: "reset" }); setPendingOnly(false); }}>Reset preview</button>
          </div>

          <section className={styles.notice} aria-labelledby="preview-boundary">
            <h2 id="preview-boundary">Synthetic data only</h2>
            <p>Every record and count below is fictional. Actions are simulations held in React memory and reset on reload. Production data and website settings are unchanged.</p>
          </section>

          <div className={styles.metrics} aria-label="Synthetic overview counts">
            <article><span>Fictional owners</span><strong>{state.owners.length}</strong><small>Sample accounts only</small></article>
            <article><span>Pending sample listings</span><strong>{state.listings.filter(listing => listing.status === "pending").length}</strong><small>Simulated review queue</small></article>
            <article><span>Active sample owners</span><strong>{state.owners.filter(owner => owner.status === "active").length}</strong><small>Preview state only</small></article>
          </div>

          <p className={styles.feedback} role="status" aria-live="polite">{state.notice}</p>

          <section className={styles.panel} id="owners" aria-labelledby="owners-heading">
            <div className={styles.panelHeading}>
              <div><p className={styles.eyebrow}>Account operations · Simulated</p><h2 id="owners-heading">Owner accounts</h2></div>
              <span className={styles.tag}>3 fictional records</span>
            </div>
            <p>Try an account status change. These sample accounts have no login or contact details.</p>
            <div className={styles.records}>
              {state.owners.map(owner => (
                <article className={styles.record} key={owner.id} aria-label={owner.name}>
                  <div><h3>{owner.name}</h3><small>{owner.id}</small></div>
                  <span className={styles.status}>Simulated: {owner.status}</span>
                  <button type="button" onClick={() => dispatch({ type: "owner-status", id: owner.id, status: owner.status === "active" ? "suspended" : "active" })}>
                    Simulate {owner.status === "active" ? "suspension" : "reactivation"}
                  </button>
                </article>
              ))}
            </div>
          </section>

          <section className={styles.panel} id="listings" aria-labelledby="listings-heading">
            <div className={styles.panelHeading}>
              <div><p className={styles.eyebrow}>Content review · Simulated</p><h2 id="listings-heading">Listing review</h2></div>
              <label className={styles.filter}><input type="checkbox" checked={pendingOnly} onChange={event => setPendingOnly(event.target.checked)} /> Pending samples only</label>
            </div>
            <p>Sample decisions affect this screen only. Nothing is published to public discovery.</p>
            <div className={styles.records}>
              {listings.map(listing => (
                <article className={styles.record} key={listing.id} aria-label={listing.title}>
                  <div><h3>{listing.title}</h3><small>{listing.category} · {listing.id}</small></div>
                  <span className={styles.status}>Simulated: {listing.status}</span>
                  <div className={styles.actions}>
                    <button type="button" disabled={listing.status !== "pending"} onClick={() => dispatch({ type: "listing-decision", id: listing.id, status: "approved" })}>Simulate approval</button>
                    <button className={styles.secondary} type="button" disabled={listing.status !== "pending"} onClick={() => dispatch({ type: "listing-decision", id: listing.id, status: "rejected" })}>Simulate rejection</button>
                  </div>
                </article>
              ))}
              {listings.length === 0 && <p className={styles.empty}>No pending sample listings. Reset the preview to start again.</p>}
            </div>
          </section>

          <section className={styles.panel} id="availability" aria-labelledby="availability-heading">
            <p className={styles.eyebrow}>Website availability · Simulated</p>
            <h2 id="availability-heading">Maintenance preview</h2>
            <p>Preview mode: <b>{state.maintenance ? "Maintenance" : "Available"}</b>. This does not change public website availability.</p>
            <button type="button" onClick={() => dispatch({ type: "toggle-maintenance" })}>Simulate maintenance {state.maintenance ? "off" : "on"}</button>
          </section>

          <section className={styles.panel} aria-labelledby="protected-heading">
            <h2 id="protected-heading">Protected operations</h2>
            <p>Production changes require authenticated staff and backend authorization. Login and real uploads remain disabled for this release.</p>
            <div className={styles.actions}>
              <button type="button" disabled>Change staff roles (unavailable)</button>
              <button type="button" disabled>Export account data (unavailable)</button>
              <button type="button" disabled>Upload files (unavailable)</button>
            </div>
          </section>
          <footer className={styles.footer}>Roommx · Public admin preview · Fictional data · Temporary simulations</footer>
        </main>
      </div>
    </div>
  );
}
