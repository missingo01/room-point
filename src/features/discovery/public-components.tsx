"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { PublicListing } from "../../shared/contracts/listings";
import { backendMode } from "../../lib/backend/config";
import ListingImage from "../media/listing-image";
import { realLoginEnabled } from "../auth/provider";
import { listingHref, type DiscoveryKind } from "./search";
import styles from "./public-discovery.module.css";

export const money = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
export function PublicShell({ children }: { children: ReactNode }) {
  return <main className={styles.page} data-public-mode={backendMode}>
    <header className={styles.header}><Link className={styles.brand} href="/">Roommx</Link><nav className={styles.nav} aria-label="Main navigation"><Link href="/listings/">Rooms for rent</Link><Link href="/shops/">Shops for rent</Link></nav><Link href="/account/">Account</Link></header>
    <div className={styles.content}>{backendMode === "staging" && <p className={styles.preview}>{realLoginEnabled?"Staging preview · Synthetic accounts only.":"Staging preview · Account access opens at launch."}</p>}{children}</div>
    <footer className={styles.footer}>Reviewed for publication. Confirm current availability and terms before making a decision. {!realLoginEnabled&&"Account access opens at launch."}<nav aria-label="Footer policies"><Link href="/privacy/">Privacy</Link>{" · "}<Link href="/terms/">Use and safety</Link>{" · "}<Link href="/contact/">Project support</Link>{" · "}<Link href="/admin/preview/" prefetch={false}>Admin preview</Link></nav></footer>
  </main>;
}
export function PublicStatus({ loading, notFound, invalid, retry, kind = "residential" }: { loading?: boolean; notFound?: boolean; invalid?: boolean; retry?: () => void; kind?: DiscoveryKind }) {
  return <section className={styles.status} role={loading ? "status" : "alert"} aria-live="polite">
    <h2>{loading ? "Loading published listings…" : notFound ? "Listing no longer available" : invalid ? "Check your search link" : "Listings temporarily unavailable"}</h2>
    <p>{loading ? "Fetching current public information." : notFound ? "This listing may have been removed or is no longer public." : invalid ? "Some filters in this link are invalid. Clear the filters and try again." : "We couldn’t load current information. Please try again."}</p>
    {!loading && !notFound && !invalid && retry && <button type="button" onClick={retry}>Try again</button>}
    {(invalid || notFound) && <Link href={kind === "shop" ? "/shops/" : "/listings/"}>{kind === "shop" ? "Browse published shops" : "Browse published stays"}</Link>}
  </section>;
}
export function PublicCards({ listings }: { listings: PublicListing[] }) {
  return <div className={styles.grid}>{listings.map(listing => <article className={styles.card} key={listing.id}>
    <Link className={styles.photo} href={listingHref(listing.slug, listing.kind)} aria-label={"View " + listing.title} prefetch={false}><ListingImage mediaId={listing.approved_photo_ids[0]} variant="thumbnail" alt={listing.title + " property photograph"} width={640} height={400}/></Link>
    <div className={styles.body}><p className={styles.meta}>{listing.kind === "shop" ? listing.shop_category : listing.category === "pg" ? "Paying guest" : listing.category === "private_room" ? "Private room" : "Whole apartment"} · {listing.locality}, {listing.city}</p>
      <h2><Link href={listingHref(listing.slug, listing.kind)} prefetch={false}>{listing.title}</Link></h2><p className={styles.rent}>{money(listing.rent)} <small>/ month</small></p>
      <p className={styles.meta}>{listing.kind === "shop" ? listing.business_hours : listing.meals || listing.furnishing || "Property details available"}</p><Link className={styles.view} href={listingHref(listing.slug, listing.kind)} prefetch={false}>View details →</Link>
    </div></article>)}</div>;
}
