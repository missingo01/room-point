"use client";

import Link from "next/link";
import { useCallback } from "react";
import { fetchPublicListings, type PublicListing } from "../../lib/backend/listings";
import { usePublicResource } from "../discovery/use-public-resource";
import ListingImage from "./listing-image";
import styles from "../../../app/(public)/shops/shops.module.css";

export default function PublicShopDirectory() {
  const load = useCallback((signal: AbortSignal) => fetchPublicListings(new URLSearchParams({ category: "shop" }), signal), []);
  const resource = usePublicResource<PublicListing[]>("shops", load);
  const listings = resource.status === "ready" ? resource.data : null, failed = resource.status === "error";
  const money = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
  return <main className={styles.page}>
    <header className={styles.header}><Link className={styles.brand} href="/">Roommx</Link><nav><Link href="/listings">Rooms for rent</Link><Link href="/shops">Shops for rent</Link></nav><Link href="/account">Account</Link></header>
    <section className={styles.results}><div className={styles.resultsHead}><h1>Shops available to explore</h1></div>
      <div className={styles.grid}>{listings?.map(listing => <article className={styles.card} key={listing.id}>
        <div className={styles.photo}><ListingImage src="" mediaId={listing.approved_photo_ids?.[0]} variant="thumbnail" alt={listing.title + " property photograph"} width={640} height={420}/></div>
        <div className={styles.body}><p>{listing.locality}, {listing.city}</p><h2>{listing.title}</h2><strong>{money(listing.rent)} / month</strong><p>{listing.description}</p><Link href={"/listings/view?id=" + encodeURIComponent(listing.slug)}>View details →</Link></div>
      </article>)}</div>
      {failed ? <div role="alert"><p>Commercial listings are temporarily unavailable.</p><button type="button" onClick={resource.retry}>Try again</button></div> : listings === null ? <p role="status">Loading commercial listings…</p> : !listings.length ? <p>No commercial listings are available right now.</p> : null}
    </section>
  </main>;
}
