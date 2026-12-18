"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "./owner.module.css";

type ListingStatus = "Published" | "Pending review" | "Rejected" | "Unavailable";

const listingSummary: { name: string; locality: string; type: string; rent: string; status: ListingStatus }[] = [
  { name: "Sunrise Girls PG", locality: "Shastri Nagar", type: "PG", rent: "₹6,500", status: "Published" },
  { name: "Bright private room", locality: "Pallavpuram", type: "Private room", rent: "₹4,800", status: "Published" },
  { name: "2 BHK near campus", locality: "Modipuram", type: "Apartment", rent: "₹10,500", status: "Pending review" },
  { name: "Campus Corner PG", locality: "Daurli", type: "PG", rent: "₹7,200", status: "Rejected" },
  { name: "Quiet room for students", locality: "Shastri Nagar", type: "Private room", rent: "₹5,500", status: "Unavailable" },
];

const enquiries = [
  { initials: "AK", name: "Aarav K.", property: "Sunrise Girls PG", message: "Is a room available from next month?", time: "Today · 10:42 AM", status: "New" },
  { initials: "NS", name: "Nisha S.", property: "Bright private room", message: "Could you share the furnishing details?", time: "Yesterday · 4:18 PM", status: "Awaiting reply" },
  { initials: "RM", name: "Rohan M.", property: "2 BHK near campus", message: "Is the apartment suitable for two students?", time: "17 Dec · 12:05 PM", status: "New" },
];

const stats = [
  { label: "Total listings", value: "8", detail: "Across all statuses", icon: "▦", tone: "green" },
  { label: "Published", value: "4", detail: "Visible in the demo", icon: "↗", tone: "blue" },
  { label: "Pending review", value: "1", detail: "Awaiting a decision", icon: "◷", tone: "amber" },
  { label: "Rejected", value: "1", detail: "Needs owner revision", icon: "!", tone: "rose" },
  { label: "Unavailable", value: "2", detail: "Not currently available", icon: "—", tone: "slate" },
] as const;

function StatusPill({ status }: { status: ListingStatus }) {
  const className = status === "Published" ? styles.published
    : status === "Pending review" ? styles.pending
      : status === "Rejected" ? styles.rejected : styles.unavailable;
  return <span className={`${styles.status} ${className}`}>{status}</span>;
}

export default function OwnerDashboardPage() {
  const [createInfoOpen, setCreateInfoOpen] = useState(false);

  return (
    <main className={styles.dashboard}>
      <aside className={styles.sidebar}>
        <Link href="/" className={styles.brand} aria-label="Roommx home">
          <span className={styles.brandMark}>r.</span><span>room<span>mx</span></span>
        </Link>
        <div className={styles.workspaceLabel}>OWNER WORKSPACE</div>
        <nav className={styles.sideNav} aria-label="Owner navigation">
          <a className={styles.navActive} href="#overview"><span>⌂</span> Overview</a>
          <a href="#listings"><span>▤</span> My listings <small>8</small></a>
          <a href="#enquiries"><span>✉</span> Enquiries <small>3</small></a>
        </nav>
        <div className={styles.sideBottom}>
          <div className={styles.helpCard}>
            <span>NEED A HAND?</span>
            <p>Questions about this prototype?</p>
            <Link href="/contact">Visit support ↗</Link>
          </div>
          <Link href="/" className={styles.backLink}>← Back to marketplace</Link>
          <div className={styles.profile}>
            <div className={styles.avatar}>DO</div>
            <div><strong>Demo Owner</strong><span>Sample workspace</span></div>
            <span className={styles.more}>···</span>
          </div>
        </div>
      </aside>

      <section className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.breadcrumb}>Workspace <span>/</span> <strong>Overview</strong></div>
          <div className={styles.topActions}>
            <span className={styles.demoTag}><i /> DEMO DATA</span>
            <Link href="/listings" className={styles.viewMarket}>View marketplace ↗</Link>
          </div>
        </header>

        <div className={styles.content} id="overview">
          <div className={styles.welcome}>
            <div>
              <p className={styles.eyebrow}>FRIDAY, 18 DECEMBER 2026 <span>·</span> OWNER OVERVIEW</p>
              <h1>Good evening, Demo Owner <span>✳</span></h1>
              <p className={styles.subtitle}>Here&apos;s what&apos;s happening with your rental listings.</p>
            </div>
            <button className={styles.createButton} onClick={() => setCreateInfoOpen(true)}>
              <span>＋</span> Create a listing
            </button>
          </div>

          <div className={styles.notice} role="note">
            <span className={styles.noticeIcon}>i</span>
            <p><strong>Frontend demonstration only.</strong> These figures and enquiries are synthetic examples. Owner sign-in, private data access and listing actions are not connected or enabled.</p>
            <span className={styles.noticeLabel}>NOT LIVE</span>
          </div>

          <section className={styles.statsGrid} aria-label="Listing statistics">
            {stats.map((stat) => (
              <article className={styles.statCard} key={stat.label}>
                <div className={styles.statTop}><span>{stat.label}</span><span className={`${styles.statIcon} ${styles[stat.tone]}`}>{stat.icon}</span></div>
                <strong>{stat.value}</strong>
                <small>{stat.detail}</small>
              </article>
            ))}
          </section>

          <div className={styles.sectionGrid}>
            <section className={styles.panel} id="listings">
              <div className={styles.panelHeader}>
                <div><p className={styles.eyebrow}>YOUR PORTFOLIO</p><h2>Listing overview</h2></div>
                <span className={styles.countLabel}>8 TOTAL</span>
              </div>
              <div className={styles.tableWrap}>
                <table className={styles.listingTable}>
                  <thead><tr><th>PROPERTY</th><th>MONTHLY RENT</th><th>STATUS</th></tr></thead>
                  <tbody>
                    {listingSummary.map((listing) => (
                      <tr key={listing.name}>
                        <td><strong>{listing.name}</strong><span>{listing.locality} · {listing.type}</span></td>
                        <td className={styles.rent}>{listing.rent}<small>/ month</small></td>
                        <td><StatusPill status={listing.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={styles.tableFoot}>Showing 5 sample listings from a synthetic portfolio of 8.</p>
            </section>

            <section className={styles.panel} id="enquiries">
              <div className={styles.panelHeader}>
                <div><p className={styles.eyebrow}>INCOMING INTEREST</p><h2>Recent enquiries</h2></div>
                <span className={styles.countLabel}>3 EXAMPLES</span>
              </div>
              <div className={styles.enquiryList}>
                {enquiries.map((enquiry) => (
                  <article className={styles.enquiry} key={enquiry.initials}>
                    <div className={styles.enquiryAvatar}>{enquiry.initials}</div>
                    <div className={styles.enquiryBody}>
                      <div className={styles.enquiryTitle}><strong>{enquiry.name}</strong><time>{enquiry.time}</time></div>
                      <span className={styles.propertyName}>{enquiry.property}</span>
                      <p>{enquiry.message}</p>
                      <span className={styles.enquiryStatus}>{enquiry.status}</span>
                    </div>
                  </article>
                ))}
              </div>
              <p className={styles.tableFoot}>Sample messages only. No real enquiries have been received.</p>
            </section>
          </div>
          <footer className={styles.footer}>
            <span>© Room Point · Roommx</span>
            <span>Owner dashboard prototype <i /> Synthetic data</span>
          </footer>
        </div>
      </section>

      {createInfoOpen && (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCreateInfoOpen(false);
        }}>
          <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="create-title">
            <button className={styles.modalClose} onClick={() => setCreateInfoOpen(false)} aria-label="Close dialog">×</button>
            <span className={styles.modalIcon}>＋</span>
            <p className={styles.eyebrow}>OWNER LISTINGS</p>
            <h2 id="create-title">Create a new listing</h2>
            <p>The listing creation workflow is the next owner-dashboard step. This overview is a frontend demo, so no property details are collected or saved here.</p>
            <button className={styles.createButton} onClick={() => setCreateInfoOpen(false)}>Got it</button>
          </section>
        </div>
      )}
    </main>
  );
}
