"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchPublicListing, type PublicListing } from "../../lib/backend/listings";
import Gallery from "../../../app/(public)/listings/[slug]/gallery";
import styles from "../../../app/(public)/listings/[slug]/detail.module.css";

export default function PublicListingDetail({ slug }: { slug: string }) {
  const [result, setResult] = useState<{ slug: string; listing: PublicListing | null } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetchPublicListing(slug, controller.signal).then(listing => { if (!controller.signal.aborted) setResult({ slug, listing }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ slug, listing: null }); });
    return () => controller.abort();
  }, [slug]);
  const listing = result?.slug === slug ? result.listing : null, loading = result?.slug !== slug;
  const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
  return <main className={styles.page}>
    <header className={styles.header}><Link className={styles.brand} href="/">Roommx</Link><nav className={styles.nav}><Link href="/listings">Rooms for rent</Link><Link href="/shops">Shops for rent</Link></nav><Link href="/account">Account</Link></header>
    <section className={styles.content}>
      {listing ? <>
        <div className={styles.heading}><div><p className={styles.kicker}>{listing.kind === "shop" ? "COMMERCIAL SPACE" : "RESIDENTIAL LISTING"}</p><h1>{listing.title}</h1><p className={styles.locality}>{listing.locality}, {listing.city}</p></div></div>
        <Gallery key={listing.id} images={(listing.approved_photo_ids || []).slice(0, 5).map((mediaId, i) => ({ mediaId, alt: `${listing.title} photograph ${i + 1}` }))} />
        <div className={styles.layout}><section className={styles.panel}><h2>About this property</h2><p className={styles.description}>{listing.description}</p><h2>Amenities</h2><ul className={styles.pills}>{listing.amenities.map(item => <li key={item}>{item}</li>)}</ul><p>{listing.availability === "available_now" ? "Available now" : listing.availability}</p></section><aside className={styles.priceCard}><p>Monthly rent</p><strong className={styles.rent}>{money(listing.rent)}</strong><p>Deposit: {money(listing.deposit)}</p><p className={styles.priceNote}>Reviewed for publication. Confirm current availability and terms with the property operator. Account access opens at launch.</p></aside></div>
      </> : <><h1>{loading ? "Loading listing…" : "Listing unavailable"}</h1><p>{loading ? "Loading published property details." : "This listing cannot be displayed right now."}</p></>}
      <Link href={listing?.kind === "shop" ? "/shops" : "/listings"}>Back to listings →</Link>
    </section>
  </main>;
}
